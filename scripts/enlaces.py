"""Resolución de enlaces mediante índices públicos de los propios medios."""
import json
import re
import urllib.parse
import urllib.robotparser
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from html.parser import HTMLParser

import feedparser
import requests


def publisher(url):
    parts = urllib.parse.urlsplit(url or "")
    if parts.scheme not in {"http", "https"}:
        return ""
    return (parts.hostname or "").removeprefix("www.")


MAX_LINK_ATTEMPTS = 4  # La edición inicial y las tres siguientes.


def title_key(title):
    # Conserva palabras y números completos. No aplica coincidencias aproximadas.
    return tuple(re.findall(r"[^\W_]+", (title or "").casefold()))


def resolve_links(items, originals, index_errors=None):
    index = {}
    for row in originals:
        host = publisher(row["u"])
        key = title_key(row["t"])
        if host and host != "news.google.com" and len(key) >= 4 and row["d"]:
            index.setdefault((host, key), []).append(row)
    indexed_hosts = {host for host, _ in index}
    index_errors = index_errors or {}
    resolved = []
    for item in items:
        if publisher(item["u"]) != "news.google.com" or not item["d"]:
            continue
        host = item.get("publisher_host", "")
        key = (host, title_key(item["t"]))
        dated = index.get(key, [])
        matches = [r for r in dated if abs(r["d"] - item["d"]) <= timedelta(hours=36)]
        urls = {urllib.parse.urlunsplit(urllib.parse.urlsplit(r["u"])._replace(fragment="")) for r in matches}
        if len(urls) == 1:
            original = item["u"]
            item["u"] = urls.pop()
            item["s"] = item["s"] or next((r["s"] for r in matches if r["s"]), "")
            item["enlace_origen"] = "indice_publico"
            item.pop("enlace_pendiente_motivo", None)
            resolved.append({"id": item.get("id"), "medio": item["f"], "titular": item["t"],
                             "agregador": original, "directo": item["u"],
                             "intentos_previos": item.get("intentos_enlace", 0)})
        else:
            item["enlace_pendiente_motivo"] = (
                "coincidencia_ambigua" if urls else "fecha_fuera_de_rango" if dated else
                "titular_ausente_del_indice" if host in indexed_hosts else
                index_errors.get(host, "sin_indice_del_medio")
            )
    return resolved


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.meta = {}
        self.feeds = []
        self.structured = []
        self.in_jsonld = False
        self.jsonld = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "script" and values.get("type") == "application/ld+json":
            self.in_jsonld = True
            self.jsonld = []
        if tag == "a" and values.get("href"):
            self.links.append(values["href"])
        if tag == "link" and values.get("rel") == "alternate" and values.get("type") in {"application/rss+xml", "application/atom+xml"}:
            if values.get("href"):
                self.feeds.append(values["href"])
        if tag == "meta" and values.get("content"):
            name = values.get("property") or values.get("name") or values.get("itemprop")
            if name:
                self.meta.setdefault(name.lower(), values["content"])


    def handle_data(self, data):
        if self.in_jsonld:
            self.jsonld.append(data)

    def handle_endtag(self, tag):
        if tag != "script" or not self.in_jsonld:
            return
        self.in_jsonld = False
        try:
            self.structured.append(json.loads("".join(self.jsonld)))
        except ValueError:
            pass

    def article_fields(self):
        pending = list(self.structured)
        while pending:
            row = pending.pop()
            if isinstance(row, list):
                pending.extend(row)
            if isinstance(row, dict):
                pending.extend(value for value in row.values() if isinstance(value, (list, dict)))
                kinds = row.get("@type", [])
                kinds = kinds if isinstance(kinds, list) else [kinds]
                if any(isinstance(kind, str) and (kind.endswith("Article") or kind == "BlogPosting") for kind in kinds):
                    if row.get("datePublished") and row.get("headline"):
                        return row
        return {}


def get_page(url, user_agent):
    response = requests.get(url, timeout=8, headers=user_agent)
    response.raise_for_status()
    if publisher(response.url) != publisher(url) or "html" not in response.headers.get("content-type", ""):
        raise ValueError("La URL no entregó HTML del mismo editor")
    page = Page()
    page.feed(response.text[:400000])
    return page


def public_index(src, user_agent, clean, summary, now):
    url = src["indice_publico"]
    robots_url = urllib.parse.urljoin(url, "/robots.txt")
    robots = urllib.robotparser.RobotFileParser(robots_url)
    rules = requests.get(robots_url, timeout=8, headers=user_agent)
    if rules.status_code != 404:
        rules.raise_for_status()
        if publisher(rules.url) != publisher(url):
            raise ValueError("robots.txt redirigió a otro editor")
        robots.parse(rules.text.splitlines())
    else:
        robots.allow_all = True
    agent = "ObservatorioRoberthMatos"
    if not robots.can_fetch(agent, url):
        raise ValueError("El índice excluye al observatorio en robots.txt")
    links = {}
    for href in get_page(url, user_agent).links:
        link = urllib.parse.urljoin(url, href)
        parts = urllib.parse.urlsplit(link)
        if publisher(link) == publisher(url) and re.fullmatch(src["patron_nota"], parts.path) and robots.can_fetch(agent, link):
            links.setdefault(urllib.parse.urlunsplit(parts._replace(fragment="")), None)

    def article(link):
        try:
            page = get_page(link, user_agent)
            fields = page.article_fields()
            date = fields.get("datePublished") or next((page.meta[k] for k in ("article:published_time", "datepublished", "date", "pubdate") if k in page.meta), "")
            parsed = datetime.fromisoformat(date.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                return None
            title = clean(fields.get("headline") or page.meta.get("og:title", ""), 300)
            extract = page.meta.get("og:description") or page.meta.get("description") or fields.get("description") or ""
            if title and now - timedelta(days=14) <= parsed <= now:
                return {"t": title, "u": link, "d": parsed, "s": summary(extract, title), "f": src["name"]}
        except (requests.RequestException, ValueError, TypeError, AttributeError):
            return None

    # Un editor por vez, con un máximo de dos solicitudes de artículo simultáneas.
    if robots.crawl_delay(agent) or robots.request_rate(agent):
        raise ValueError("El editor publica límites de rastreo; se omite este índice")
    with ThreadPoolExecutor(max_workers=2) as workers:
        rows = list(workers.map(article, list(links)[:8]))
    return [row for row in rows if row], {"no_consultadas_por_limite_de_indice": max(0, len(links) - 8),
                                          "sin_metadatos_publicables": sum(row is None for row in rows)}

def supplementary_indexes(items, publishers, user_agent, clean, parse_date):
    """Consulta índices del mismo editor. Nunca interpreta enlaces opacos del agregador."""
    by_host = {}
    attempts = {}
    for item in items:
        host = item.get("publisher_host")
        if (host not in publishers or publisher(item["u"]) != "news.google.com"
                or not item["d"] or item.get("intentos_enlace", 0) >= MAX_LINK_ATTEMPTS):
            continue
        attempts.setdefault(item["id"], item.get("intentos_enlace", 0) + 1)
        item["intentos_enlace"] = attempts[item["id"]]
        by_host[host] = publishers[host]
    return fetch_publisher_indexes(by_host, user_agent, clean, parse_date)


def fetch_publisher_indexes(by_host, user_agent, clean, parse_date):
    def fetch_host(entry):
        host, settings = entry
        home = settings["inicio"]
        if publisher(home) != host:
            return host, [], "dominio_no_confirmado"
        agent = "ObservatorioRoberthMatos"

        def download(url):
            current = url
            for _ in range(3):
                if publisher(current) != host:
                    raise ValueError("Redirección fuera del medio")
                with requests.get(current, timeout=6, headers=user_agent, allow_redirects=False, stream=True) as response:
                    if response.is_redirect:
                        current = urllib.parse.urljoin(current, response.headers["Location"])
                        continue
                    response.raise_for_status()
                    blocks = []
                    size = 0
                    for chunk in response.iter_content(16384):
                        blocks.append(chunk)
                        size += len(chunk)
                        if size > 1500000:
                            raise ValueError("Índice demasiado grande")
                    return b"".join(blocks)
            raise ValueError("Demasiadas redirecciones")

        def rows_from(url, robots, allow_child=True):
            if not robots.can_fetch(agent, url):
                return []
            data = download(url)
            feed = feedparser.parse(data)
            if feed.version:
                return [{"t": clean(e.get("title"), 300), "u": e.get("link", ""), "s": clean(e.get("summary")),
                         "d": parse_date(e)} for e in feed.entries if publisher(e.get("link")) == host]
            xml = ET.fromstring(data)
            if xml.tag.endswith("sitemapindex") and allow_child:
                children = [loc.text for loc in xml.findall("{*}sitemap/{*}loc") if loc.text and publisher(loc.text) == host]
                children = [loc for loc in children if re.search(r"news|notici", loc, re.I)]
                return [row for loc in children[:2] for row in rows_from(loc, robots, False)]
            rows = []
            for url_node in xml.findall("{*}url"):
                address = url_node.findtext("{*}loc")
                headline = url_node.findtext("{*}news/{*}title")
                date = url_node.findtext("{*}news/{*}publication_date")
                if not headline or not date or publisher(address) != host:
                    continue
                try:
                    when = datetime.fromisoformat(date.replace("Z", "+00:00"))
                    if when.tzinfo is not None:
                        rows.append({"t": clean(headline, 300), "u": address, "s": "", "d": when})
                except ValueError:
                    continue
            return rows

        try:
            robot_url = urllib.parse.urljoin(home, "/robots.txt")
            robots = urllib.robotparser.RobotFileParser(robot_url)
            try:
                robots.parse(download(robot_url).decode("utf-8", "replace").splitlines())
            except requests.HTTPError as error:
                if error.response.status_code != 404:
                    raise
                robots.allow_all = True
            if robots.crawl_delay(agent) or robots.request_rate(agent):
                return host, [], "limite_de_rastreo_del_medio"
            urls = list(settings.get("indices", []))
            if robots.can_fetch(agent, home) and not urls:
                page = Page()
                page.feed(download(home).decode("utf-8", "replace"))
                urls.extend(urllib.parse.urljoin(home, path) for path in page.feeds)
            sitemap_urls = [url for url in robots.site_maps() or [] if re.search(r"news|notici", url, re.I)]
            rows = []
            inaccessible = False
            for url in list(dict.fromkeys(urls + sitemap_urls))[:3]:
                if publisher(url) != host:
                    continue
                try:
                    rows.extend(rows_from(url, robots))
                except (requests.RequestException, ValueError, ET.ParseError):
                    inaccessible = True
            return host, rows, ("indice_no_disponible" if inaccessible else "sin_indice_del_medio")
        except (requests.RequestException, ValueError):
            return host, [], "indice_no_disponible"

    with ThreadPoolExecutor(max_workers=6) as workers:
        results = list(workers.map(fetch_host, by_host.items()))
    return ([row for _, rows, _ in results for row in rows],
            {host: reason for host, rows, reason in results if not rows},
            {host: {"entradas": len(rows), "estado": "consultado" if rows else reason}
             for host, rows, reason in results})
