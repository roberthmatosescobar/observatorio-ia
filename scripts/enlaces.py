"""Resolución de enlaces mediante índices públicos de los propios medios."""
import json
import re
import urllib.parse
import urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from html.parser import HTMLParser

import requests


def publisher(url):
    parts = urllib.parse.urlsplit(url or "")
    if parts.scheme not in {"http", "https"}:
        return ""
    return (parts.hostname or "").removeprefix("www.")


def title_key(title):
    # Conserva palabras y números completos. No aplica coincidencias aproximadas.
    return tuple(re.findall(r"[^\W_]+", (title or "").casefold()))


def resolve_links(items, originals):
    index = {}
    for row in originals:
        host = publisher(row["u"])
        key = title_key(row["t"])
        if host and host != "news.google.com" and len(key) >= 4 and row["d"]:
            index.setdefault((host, key), []).append(row)
    resolved = []
    for item in items:
        if publisher(item["u"]) != "news.google.com" or not item["d"]:
            continue
        key = (item.get("publisher_host", ""), title_key(item["t"]))
        matches = [r for r in index.get(key, []) if abs(r["d"] - item["d"]) <= timedelta(hours=36)]
        urls = {urllib.parse.urlunsplit(urllib.parse.urlsplit(r["u"])._replace(fragment="")) for r in matches}
        if len(urls) == 1:
            original = item["u"]
            item["u"] = urls.pop()
            item["s"] = item["s"] or next((r["s"] for r in matches if r["s"]), "")
            item["enlace_origen"] = "indice_publico"
            resolved.append({"id": item.get("id"), "medio": item["f"], "titular": item["t"],
                             "agregador": original, "directo": item["u"]})
    return resolved


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.meta = {}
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
