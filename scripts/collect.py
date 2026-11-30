#!/usr/bin/env python3
"""Recolector del Observatorio de IA de Roberth Matos Escobar.

Lee las fuentes de config/sources.json, clasifica cada nota con
config/taxonomy.json, calcula su relevancia ejecutiva, agrupa duplicados
y escribe data/latest.json, data/week.json, data/status.json y el archivo
mensual en data/archive/.
"""
import hashlib
import html
from html.parser import HTMLParser
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from collections import Counter

import feedparser
import requests

from enlaces import MAX_LINK_ATTEMPTS, publisher, public_index, resolve_links, fetch_publisher_indexes, supplementary_indexes, title_key

from comunes import DATA, LIMA, ROOT, load, save

NOW = datetime.now(timezone.utc)
UA = {"User-Agent": "Mozilla/5.0 (compatible; ObservatorioRoberthMatos/1.0; +https://github.com/roberthmatosescobar)"}
LATEST_DAYS = 14


def norm(text):
    text = (text or "").replace("’", "'").replace("‘", "'")
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return " " + re.sub(r"\s+", " ", text.lower()) + " "


def outlet_trust(outlet, default, tax):
    """Tipo de fuente según el medio real; las búsquedas generales traen medios de todo tipo."""
    n = norm(outlet)
    for label, names in tax.get("outlet_trust", {}).items():
        if any_in(n, names):
            return label
    return default or "Prensa"


def clean(text, limit=320):
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"([?!])([A-ZÁÉÍÓÚÑ¿¡])", r"\1 \2", text)
    if len(text) > limit:
        text = text[:limit].rsplit(" ", 1)[0] + "…"
    return text


def gn_url(q, lang):
    if lang == "en":
        params = {"q": q + " when:7d", "hl": "en-US", "gl": "US", "ceid": "US:en"}
    else:
        params = {"q": q + " when:7d", "hl": "es-419", "gl": "PE", "ceid": "PE:es-419"}
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode(params)


def parse_date(entry):
    for key in ("published_parsed", "updated_parsed"):
        t = entry.get(key)
        if t:
            return datetime(*t[:6], tzinfo=timezone.utc)
    return None


def fetch_feed(src):
    url = gn_url(src["q"], src.get("lang", "es")) if src["kind"] == "gn" else src["url"]
    for attempt in range(3):
        r = requests.get(url, headers=UA, timeout=25)
        if r.status_code == 429 and attempt < 2:
            time.sleep(20 * (attempt + 1))
            continue
        break
    r.raise_for_status()
    feed = feedparser.parse(r.content)
    if not feed.version:
        raise ValueError("La respuesta no es un RSS o Atom válido")
    items = []
    for e in feed.entries:
        title = clean(e.get("title", ""), 300)
        outlet = src["name"]
        if src["kind"] == "gn":
            srcinfo = e.get("source") or {}
            outlet = srcinfo.get("title") or outlet
            suffix = " - " + outlet
            if title.endswith(suffix):
                title = title[: -len(suffix)]
        summary = clean(e.get("summary", ""))
        if src["kind"] == "gn":
            summary = ""  # el extracto de Google News repite el título
        item = {
            "t": title,
            "u": e.get("link", ""),
            "d": parse_date(e),
            "s": summary,
            "f": outlet,
        }
        if src["kind"] == "gn":
            item["publisher_host"] = publisher(srcinfo.get("href"))
        items.append(item)
    return items


def fetch_elperuano(src):
    r = requests.get(src["url"], headers=UA, timeout=30)
    r.raise_for_status()
    root = ET.fromstring(r.content)
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9",
          "news": "http://www.google.com/schemas/sitemap-news/0.9"}
    items = []
    for url in root.findall("sm:url", ns):
        loc = url.findtext("sm:loc", default="", namespaces=ns)
        title = url.findtext("news:news/news:title", default="", namespaces=ns)
        date = url.findtext("news:news/news:publication_date", default="", namespaces=ns) or \
            url.findtext("sm:lastmod", default="", namespaces=ns)
        if not title:
            continue
        try:
            d = datetime.fromisoformat(date.replace("Z", "+00:00"))
            if d.tzinfo is None:
                d = d.replace(tzinfo=LIMA)
        except ValueError:
            d = None
        items.append({"t": clean(title, 300), "u": loc, "d": d, "s": "", "f": src["name"]})
    return items


_RX = {}
EXACT_MODEL_NAMES = {"gemini", "claude", "llama", "grok", "copilot", "chatgpt", "deepseek"}
AMBIGUOUS_MODEL_NAMES = {"gemini", "claude", "llama"}
MODEL_CONTEXT = re.compile(
    r"\b(?:google gemini|gemini (?:en|in|on|for|para) android auto|anthropic(?:'s)? claude|claude (?:code|opus|sonnet|haiku)|"
    r"meta(?:'s)? llama|llama\.cpp|(?:gemini|claude|llama) (?:[0-9]+(?:\.[0-9]+)*|app|api|pro|flash|ultra|model|modelo))\b"
)


def has(n, term):
    """Admite raíces explícitas y plurales, excepto en marcas y términos cortos."""
    rx = _RX.get(term)
    if rx is None:
        t = norm(term).strip()
        if t.rstrip("*") in EXACT_MODEL_NAMES or t in {"ia", "ai", "ley"}:
            body, tail = t.rstrip("*"), r"(?![a-z0-9])"
        elif t.endswith("*"):  # raíz: coincide con cualquier terminación
            body, tail = t[:-1], ""
        else:  # palabra completa, admite plural
            body, tail = t, r"(?:s|es)?(?![a-z0-9])"
        rx = _RX[term] = re.compile(r"(?<![a-z0-9])" + re.escape(body) + tail)
    return rx.search(n) is not None


def any_in(n, terms):
    return any(has(n, t) for t in terms)


def is_ai(n, tax):
    return bool(MODEL_CONTEXT.search(n)) or any(
        has(n, term) for term in tax["ai_terms"] if term not in AMBIGUOUS_MODEL_NAMES
    )


def has_ai_context(item, tax):
    return is_ai(norm(item["t"]), tax) or is_ai(norm(item.get("s", "")), tax)


def excluded_sport(item, tax):
    title = norm(item["t"])
    sports = tax.get("exclude_sports", {})
    return any_in(title, sports.get("terms", ())) or (
        any_in(title, sports.get("ambiguous", ())) and not has_ai_context(item, tax)
    )


AXIS_PRIORITY = ["regulacion", "gobierno", "empresas", "herramientas"]
PCT = re.compile(r"\d+(?:[.,]\d+)?\s?%")


POLITICAL_COVERAGE = ("llama a votar", "campana electoral", "campanas electorales", "partido politico", "partidos politicos",
                      "propaganda electoral", "mitin electoral", "sondeo electoral", "election campaign",
                      "political party", "political parties", "campaign rally", "campanha eleitoral",
                      "propaganda eleitoral")
EDITORIAL_REFERENCES = ("cade", "guru motivacion", "jinmy espinoza")
COMPARISON_MARKERS = ("comparacion", "comparativa", "comparativo", "contraste", "benchmark",
                      "comparison", "comparative", "comparacao")


def excluded_editorial(item):
    title = norm(item["t"])
    text = norm(item["t"] + " " + item["s"])
    return (any_in(title, POLITICAL_COVERAGE)
            or (any_in(text, EDITORIAL_REFERENCES) and not any_in(title, COMPARISON_MARKERS)))


def classify(item, src, tax):
    if excluded_editorial(item) or excluded_sport(item, tax):
        return None
    n = norm(item["t"] + " " + item["s"])
    if any_in(n, tax["exclude"]) or len(item["t"].split()) < tax.get("min_title_words", 0):
        return None
    # Las búsquedas de Google News devuelven notas que solo mencionan la IA de pasada:
    # se exige que el titular (o el extracto, si existe) hable de IA.
    trust_source = src.get("ai_only") and src["kind"] == "rss"
    ai_relevant = has_ai_context(item, tax)
    if not trust_source and not ai_relevant:
        return None
    if src.get("id") == "arxiv-ai" and not any_in(n, (
        "corporate", "enterprise", "business", "finance", "financial", "banking",
        "accounting", "corporate governance", "legal", "law", "regulation", "regulatory",
        "workplace", "organizations", "organisations", "procurement", "supply chain", "labor market",
    )):
        return None
    hits = {k: sum(1 for t in v["terms"] if has(n, t)) for k, v in tax["axes"].items()}
    region = src.get("region", "INT")
    if region in ("PE", "LATAM") and any_in(n, tax["region_terms"]["INT"]) and not any_in(n, tax["region_terms"]["PE"]):
        region = "LATAM" if any_in(n, tax["region_terms"]["LATAM"]) else "INT"
    elif region == "PE" and any_in(n, tax["region_terms"]["LATAM"]) and not any_in(n, tax["region_terms"]["PE"]):
        region = "LATAM"
    if region == "INT":
        if any_in(n, tax["region_terms"]["PE"]):
            region = "PE"
        elif any_in(n, tax["region_terms"]["LATAM"]):
            region = "LATAM"
    # Tipo
    typ = src.get("type")
    if not typ:
        typ = "noticia"
        official = src.get("trust") == "Oficial" or src.get("tier") == 3
        starts_legal = re.match(r"(aprueba|decreto|resoluci|ley n|promulga|publican|modifican|disponen|executive order|council adopts|parliament adopts)", norm(item["t"]))
        title_n = norm(item["t"])
        if starts_legal or (official and hits["regulacion"] and any_in(title_n, tax["types"]["norma"])):
            typ = "norma"
        elif any_in(n, tax["types"]["estudio"]) or PCT.search(item["t"]):
            typ = "estudio"
        elif any_in(n, tax["types"]["caso"]) and (hits["empresas"] or hits["herramientas"]):
            typ = "caso"
    # Ejes: el principal es el de más coincidencias; en empate manda la prioridad de gestión.
    # "Herramientas" solo es principal si no hay señales de regulación, riesgo o negocio.
    scored = [(hits[a], -AXIS_PRIORITY.index(a), a) for a in AXIS_PRIORITY if hits[a]]
    scored.sort(reverse=True)
    axes = [a for _, _, a in scored]
    if "herramientas" in axes and len(axes) > 1 and axes[0] == "herramientas":
        axes.remove("herramientas")
        axes.append("herramientas")
    if typ == "norma" and "regulacion" in axes:
        axes.remove("regulacion")
        axes.insert(0, "regulacion")
    if region in ("PE", "LATAM"):
        axes.append("latam")
    areas = [a for a, terms in tax["areas"].items() if any_in(n, terms)]
    hint = src.get("axis")
    if hint and (not axes or axes[0] == "herramientas"):
        if hint in axes:
            axes.remove(hint)
        axes.insert(0, hint)
    if not axes:
        axes = ["empresas"] if areas else ["herramientas"]
    return {"axes": axes, "region": region, "type": typ, "areas": areas, "ai_relevant": ai_relevant}


def score(item, src):
    s = {3: 3.0, 2: 2.0, 1: 1.0}.get(src.get("tier", 1), 1.0)
    s += {"norma": 2.0, "estudio": 1.5, "caso": 1.0}.get(item["type"], 0)
    s += {"PE": 1.0, "LATAM": 0.6}.get(item["region"], 0)
    s += min(len(item["areas"]), 2) * 0.7
    axes = item["axes"]
    s += 1.0 if "regulacion" in axes else 0
    s += 0.8 if "gobierno" in axes else 0
    s += 1.0 if "empresas" in axes else 0
    if item["d"]:
        age_h = max((NOW - item["d"]).total_seconds() / 3600, 0)
        s += max(0, 2.0 - age_h / 36)
    return round(s, 2)


STOP = set("para como sobre entre desde hasta este esta estos estas pero porque cuando donde segun tras ante with from that this into about over what will have their more than after says said".split())


def tokens(title):
    words = re.findall(r"[a-z0-9]{4,}", norm(title))
    return {w[:6] for w in words if w not in STOP}


def cluster(items):
    items.sort(key=lambda x: x["score"], reverse=True)
    kept = []
    for it in items:
        tk = tokens(it["t"])
        dup = None
        for k in kept:
            inter = len(tk & k["_tk"])
            union = len(tk | k["_tk"]) or 1
            close_in_time = not (it["d"] and k["d"]) or abs((it["d"] - k["d"]).total_seconds()) < 4 * 86400
            if close_in_time and inter / union >= 0.45:
                dup = k
                break
        if dup:
            direct_it = "news.google.com" not in it["u"]
            direct_dup = "news.google.com" not in dup["u"]
            # La nota principal del grupo es la que trae enlace directo y extracto.
            if (direct_it and not direct_dup) or (it["s"] and not dup["s"] and direct_it >= direct_dup):
                for key in ("t", "u", "s", "f", "trust", "lang", "enlace_origen", "publisher_host", "intentos_enlace", "enlace_pendiente_motivo"):
                    it_val, dup[key] = dup.get(key), it.get(key)
                    it[key] = it_val
            if it.get("enlace_origen") == "indice_publico" and it["u"] == dup["u"]:
                dup["enlace_origen"] = "indice_publico"
            if it["f"] not in [dup["f"]] + [a["f"] for a in dup["also"]]:
                dup["also"].append({"f": it["f"], "u": it["u"]})
                if len(dup["also"]) <= 3:
                    dup["score"] = round(dup["score"] + 0.4, 2)
        else:
            it["_tk"] = tk
            it["also"] = []
            kept.append(it)
    for k in kept:
        k.pop("_tk", None)
    return kept


class ExtractDescription(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {}
        self.in_head = True

    def handle_starttag(self, tag, attrs):
        if tag != "meta" or not self.in_head:
            return
        values = dict(attrs)
        key = (values.get("property") or values.get("name") or "").lower()
        if key in {"og:description", "description", "twitter:description"} and values.get("content"):
            self.fields.setdefault(key, values["content"])

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False


def public_description(html_text, title):
    parser = ExtractDescription()
    parser.feed(html_text)
    for key in ("og:description", "description", "twitter:description"):
        text = clean(parser.fields.get(key, ""))
        if len(text) >= 40 and norm(text).strip()[:60] != norm(title).strip()[:60]:
            return text
    return ""


def enrich_extracts(items, cache, limit=90):
    """Para las notas sin extracto, toma la descripción pública que el propio medio publica en su página."""
    done = 0
    for it in items:
        if it["s"]:
            continue
        key = "v2:" + it["id"]
        if key in cache or cache.get(it["id"]):
            it["s"] = cache[key] if key in cache else cache[it["id"]]
            continue
        if done >= limit or "news.google.com" in it["u"]:
            continue
        done += 1
        try:
            r = requests.get(it["u"], headers=UA, timeout=8)
            if r.status_code != 200 or "html" not in r.headers.get("content-type", ""):
                cache[key] = ""
                continue
            text = public_description(r.text[:200000], it["t"])
            cache[key] = text
            it["s"] = text
        except Exception:  # noqa: BLE001
            cache[key] = ""
    return done


def direct(item):
    return urllib.parse.urlparse(item["u"]).hostname not in {None, "news.google.com"}


def expired_low_priority(item, threshold, now):
    protected = (item["region"] == "PE" or item["type"] == "norma"
                 or "regulacion" in item.get("axes", []) or item["score"] >= threshold)
    direct_alternate = any(direct(alternate) for alternate in item.get("also", []))
    return (not protected and not direct(item) and not direct_alternate and item["d"] is not None
            and now - item["d"] > timedelta(days=7))


def current_edition(candidates, threshold=9.5, now=NOW):
    """Aplica la vigencia por relevancia. El extracto no afecta la admisión."""
    return sorted((item for item in candidates if not expired_low_priority(item, threshold, now)),
                  key=lambda item: item["score"], reverse=True)


def source_items(src, tax, direct_index=None):
    index_attempt = {}
    if direct_index is not None:
        rows, result = direct_index
        direct_rows = [{**row, "f": src["name"]} for row in rows if row["t"] and row["u"]]
        relevant = [row for row in direct_rows if row["d"] and timedelta() <= NOW - row["d"] <= timedelta(days=LATEST_DAYS)
                    and classify(row, src, tax)]
        index_attempt = {"indice_preferido": {**result, "relevantes": len(relevant),
                                              "con_extracto": sum(bool(row["s"]) for row in relevant)}}
        if relevant:
            return direct_rows, {"canal": "indice_publico", **index_attempt}
    attempts = []
    for url in src.get("rss_preferido", []):
        try:
            direct_rows = [row for row in fetch_feed({**src, "kind": "rss", "url": url})
                           if publisher(row["u"]) == publisher(url)]
            recent = [row for row in direct_rows if row["d"] and timedelta() <= NOW - row["d"] <= timedelta(days=LATEST_DAYS)]
            eligible = [row for row in recent if classify(row, src, tax)]
            attempts.append({"url": url, "entradas": len(direct_rows), "relevantes": len(eligible),
                             "con_extracto": sum(bool(row["s"]) for row in eligible)})
            if eligible:
                return direct_rows, {"canal": "rss", "rss_preferido": attempts}
        except (requests.RequestException, ValueError) as error:
            attempts.append({"url": url, "error": str(error)[:160]})
    if src["kind"] == "sitemap_elperuano":
        return fetch_elperuano(src), {}
    if src["kind"] == "indice_publico":
        def description(value, title):
            extract = clean(value)
            return extract if len(extract) >= 40 and title_key(extract) != title_key(title) else ""
        return public_index(src, UA, clean, description, NOW)
    if attempts:
        index_attempt["rss_preferido"] = attempts
    return fetch_feed(src), index_attempt


def serial(it):
    out = dict(it)
    out["d"] = it["d"].isoformat() if it["d"] else None
    return out


def audit_archive(sources, tax, apply=False):
    """Aplica las reglas de relevancia vigentes sin reclasificar el archivo."""
    by_id = {src["id"]: src for src in sources}
    removed = []
    directory = os.path.join(DATA, "archive")
    for filename in sorted(os.listdir(directory)):
        if not re.fullmatch(r"[0-9]{4}-[0-9]{2}\.json", filename):
            continue
        path = os.path.join(directory, filename)
        archive = load(path)
        retained = []
        for item in archive["items"]:
            source = by_id.get(item.get("src"), {"kind": "historical"})
            trust_source = source.get("ai_only") and source["kind"] == "rss"
            rejected = (excluded_sport(item, tax)
                        or any_in(norm(item["t"]), ("horoscopo", "llama a votar"))
                        or (not trust_source and not has_ai_context(item, tax)))
            if rejected:
                removed.append({"mes": filename[:-5], "id": item["id"],
                                "fuente": item.get("f"), "titulo": item["t"]})
            else:
                retained.append(item)
        if apply and len(retained) != len(archive["items"]):
            archive["items"] = retained
            if "count" in archive:
                archive["count"] = len(retained)
            save(path, archive)
    return removed


def general_media_allowed(item, source, policy):
    """La admisión por dominio solo alcanza descubrimiento general de Google News."""
    if source["id"] not in policy.get("consultas", ()) or direct(item):
        return True
    host = item.get("publisher_host") or ""
    def matches(domain):
        return host == domain or host.endswith("." + domain)
    return (not any(matches(domain) for domain in policy["excluidos"])
            and any(matches(domain) for domain in policy["admitidos"]))


def main():
    cfg = load(os.path.join(ROOT, "config", "sources.json"))
    tax = load(os.path.join(ROOT, "config", "taxonomy.json"))
    reading = load(os.path.join(ROOT, "config", "lectura.json"), {})
    publisher_indexes = load(os.path.join(ROOT, "config", "indices-medios.json"), {})
    media_policy = load(os.path.join(ROOT, "config", "medios-generales.json"), {})
    alerts = load(os.path.join(ROOT, "config", "alertas.json"), {})
    threshold = float(alerts.get("umbral", 9.5))
    originals = {row["abierto"]["url"]: row["original"] for row in reading.get("articulos", {}).values() if row.get("original") and row.get("abierto")}
    status = []
    collected = []
    originals_index = []
    preferred_hosts = {src["indice_preferido"] for src in cfg["sources"] if src.get("indice_preferido")}
    preferred_indexes = {host: publisher_indexes[host] for host in preferred_hosts if host in publisher_indexes}
    preferred_rows, preferred_errors, preferred_stats = fetch_publisher_indexes(preferred_indexes, UA, clean, parse_date)
    indexed = {host: ([row for row in preferred_rows if publisher(row["u"]) == host], stats)
               for host, stats in preferred_stats.items()}
    originals_index.extend(preferred_rows)
    exclusions = {"sin_titular_o_enlace": 0, "fuera_de_ventana": 0, "sin_relevancia": 0, "fuente_retirada": 0}
    exclusions["medio_fuera_de_busqueda_general"] = 0
    media_excluded = {}
    prev = load(os.path.join(DATA, "candidatas.json"), None) or load(os.path.join(DATA, "latest.json"), {"items": []})
    previous_edition = load(os.path.join(DATA, "latest.json"), {"items": []})
    published_ids = {item["id"] for item in previous_edition["items"]}
    previous = {item["id"]: item for item in prev["items"]}
    for src in cfg["sources"]:
        t0 = time.time()
        try:
            raw, limits = source_items(src, tax, indexed.get(src.get("indice_preferido")))
            if limits.get("canal", src["kind"]) != "gn":
                originals_index.extend(item for item in raw if item["t"] and item["u"])
            n_in = 0
            for it in raw:
                if not it["t"] or not it["u"]:
                    exclusions["sin_titular_o_enlace"] += 1
                    continue
                if it["d"] and not timedelta() <= NOW - it["d"] <= timedelta(days=LATEST_DAYS):
                    exclusions["fuera_de_ventana"] += 1
                    continue
                if not general_media_allowed(it, src, media_policy):
                    exclusions["medio_fuera_de_busqueda_general"] += 1
                    if src.get("region") == "PE":
                        media_excluded[it["u"]] = {"titulo": it["t"], "medio": it["f"]}
                    continue
                c = classify(it, src, tax)
                if not c:
                    exclusions["sin_relevancia"] += 1
                    continue
                it.update(c)
                it["id"] = hashlib.sha1((it["u"] or it["t"]).encode()).hexdigest()[:12]
                old = previous.get(it["id"])
                if old and old.get("intentos_enlace"):
                    it["intentos_enlace"] = old["intentos_enlace"]
                if old and title_key(it["t"]) == title_key(old["t"]) and direct(old):
                    if not direct(it):
                        it["u"] = old["u"]
                        it["enlace_origen"] = old.get("enlace_origen", "historico")
                    if it["u"] == old["u"] and not it["s"]:
                        it["s"] = old.get("s", "")
                it["src"] = src["id"]
                it["tier"] = src.get("tier", 1)
                it["trust"] = src.get("trust") or outlet_trust(it["f"], "", tax)
                it["score"] = score(it, src)
                collected.append(it)
                n_in += 1
            status.append({"id": src["id"], "name": src["name"], "ok": True, "items": n_in,
                           "entradas": len(raw), "canal": src["kind"], **limits, "secs": round(time.time() - t0, 1)})
            print(f"OK  {src['id']:<24} {n_in:>3}")
        except Exception as exc:  # noqa: BLE001
            status.append({"id": src["id"], "name": src["name"], "ok": False, "error": str(exc)[:160]})
            print(f"ERR {src['id']:<24} {exc}")
        time.sleep(2.0 if src["kind"] == "gn" else 0.5)

    # Mezclar con lo ya publicado (para no perder notas de fuentes que fallaron hoy)

    seen = {it["id"] for it in collected}
    by_id = {s["id"]: s for s in cfg["sources"]}
    for old in prev.get("items", []):
        original = originals.get(old.get("u")) if old.get("lectura") else None
        if original:
            old.update(u=original["url"], f=original["fuente"])
            old.pop("lectura", None)
        d = datetime.fromisoformat(old["d"]) if old.get("d") else None
        if old["id"] in seen:
            continue
        if d and not timedelta() <= NOW - d <= timedelta(days=LATEST_DAYS):
            exclusions["fuera_de_ventana"] += 1
            continue
        src_old = by_id.get(old.get("src"))
        if not src_old:
            exclusions["fuente_retirada"] += 1
            continue
        if not general_media_allowed(old, src_old, media_policy):
            exclusions["medio_fuera_de_busqueda_general"] += 1
            if old.get("region") == "PE":
                media_excluded[old["u"]] = {"titulo": old["t"], "medio": old["f"]}
            continue
        c_old = classify(old, src_old, tax)
        if not c_old:
            exclusions["sin_relevancia"] += 1
            continue
        old.update(c_old)
        old["d"] = d
        old["trust"] = src_old.get("trust") or outlet_trust(old["f"], "", tax)
        old["score"] = score(old, src_old)
        old.pop("also", None)
        old.pop("_tk", None)
        collected.append(old)
        seen.add(old["id"])

    recovered = resolve_links(collected, originals_index)
    supplemental, index_errors, index_stats = supplementary_indexes(collected, {h: cfg for h, cfg in publisher_indexes.items() if h not in preferred_hosts}, UA, clean, parse_date)
    recovered.extend(resolve_links(collected, originals_index + supplemental, {**preferred_errors, **index_errors}))

    meta_cache = load(os.path.join(DATA, "meta_cache.json"), {})
    collected.sort(key=lambda x: x["score"], reverse=True)
    n_meta = enrich_extracts(collected, meta_cache)
    save(os.path.join(DATA, "meta_cache.json"), dict(list(meta_cache.items())[-4000:]))
    items = cluster(collected)
    items.sort(key=lambda x: x["score"], reverse=True)
    candidates = items
    for item in candidates:
        item["ai_relevant"] = has_ai_context(item, tax)
    items = current_edition(candidates, threshold)
    exclusions["vigencia_7_dias_agregador"] = len(candidates) - len(items)
    exclusions["vigencia_7_dias_peru"] = sum(i["region"] == "PE" and expired_low_priority(i, threshold, NOW) for i in candidates)
    newly_published = [i for i in items if i["id"] not in published_ids]
    pending_links = [i for i in items if not direct(i)]
    technology = [i for i in items if i["axes"][0] == "herramientas"]
    exclusions["no_consultadas_por_limite_de_indice"] = sum(s.get("no_consultadas_por_limite_de_indice", 0) for s in status)
    exclusions["indice_sin_metadatos_publicables"] = sum(s.get("sin_metadatos_publicables", 0) for s in status)
    exclusions["agrupadas_como_cobertura"] = len(collected) - len(candidates)
    exclusions["por_calidad_de_ficha"] = 0

    updated = NOW.astimezone(LIMA)
    save(os.path.join(DATA, "candidatas.json"), {"updated": updated.isoformat(), "items": [serial(i) for i in candidates]})
    latest = {
        "updated": updated.isoformat(),
        "count": len(items),
        "items": [serial(i) for i in items],
    }
    save(os.path.join(DATA, "latest.json"), latest)

    # Semana: las mejores de los últimos 7 días, una por tema principal cuando se pueda
    week_items = [i for i in items if i["d"] and NOW - i["d"] <= timedelta(days=7)]
    core = [i for i in week_items if set(i["axes"]) & {"regulacion", "gobierno", "empresas"}]
    week_items = core if len(core) >= 3 else week_items
    week_items.sort(key=lambda x: x["score"], reverse=True)
    picked, used_axes = [], set()
    for it in week_items:
        main_axis = next((a for a in it["axes"] if a != "latam"), it["axes"][0])
        if main_axis in used_axes and len(week_items) > 6:
            continue
        picked.append(it)
        used_axes.add(main_axis)
        if len(picked) == 3:
            break
    save(os.path.join(DATA, "week.json"), {
        "updated": updated.isoformat(),
        "from": (updated - timedelta(days=7)).date().isoformat(),
        "to": updated.date().isoformat(),
        "items": [serial(i) for i in picked],
    })

    # Revisar los registros históricos con las reglas vigentes antes de añadir nuevas notas.
    removed = audit_archive(cfg["sources"], tax, apply=True)
    print(f"Archivo: {len(removed)} notas retiradas por relevancia")
    for item in removed:
        print(json.dumps(item, ensure_ascii=False))

    # Archivo mensual completo, incluidas las notas que no entraron en la edición actual.
    for it in candidates:
        if not it["d"]:
            continue
        month = it["d"].astimezone(LIMA).strftime("%Y-%m")
        path = os.path.join(DATA, "archive", f"{month}.json")
        arch = load(path, {"month": month, "items": []})
        old_entry = next((entry for entry in arch["items"] if entry["id"] == it["id"]), None)
        if old_entry is not None:
            before = (old_entry.get("u"), old_entry.get("s"))
            if direct(it) and not direct(old_entry) and title_key(it["t"]) == title_key(old_entry["t"]):
                old_entry["u"] = it["u"]
            if it["s"] and not old_entry.get("s") and it["u"] == old_entry["u"]:
                old_entry["s"] = it["s"]
            if (old_entry.get("u"), old_entry.get("s")) != before:
                save(path, arch)
        else:
            entry = serial(it)
            entry.pop("also", None)
            arch["items"].append(entry)
            arch["items"].sort(key=lambda x: x.get("d") or "", reverse=True)
            save(path, arch)
    months = sorted(f[:-5] for f in os.listdir(os.path.join(DATA, "archive")) if f.endswith(".json"))
    save(os.path.join(DATA, "months.json"), {"months": months[::-1]})

    ok = sum(1 for s in status if s["ok"])
    total = len(items) or 1
    quality = {
        "con_extracto_pct": round(100 * sum(1 for i in items if i["s"]) / total),
        "eje_principal_pct": {k: round(100 * sum(1 for i in items if i["axes"][0] == k) / total) for k in tax["axes"]},
        "con_tipo_pct": round(100 * sum(1 for i in items if i["type"] != "noticia") / total),
        "agrupadas": sum(1 for i in items if i.get("also")),
        "enlace_directo_pct": round(100 * sum(direct(i) for i in items) / total),
        "candidatas_total": len(candidates),
        "candidatas_con_extracto": sum(bool(i["s"]) for i in candidates),
        "candidatas_enlace_directo": sum(direct(i) for i in candidates),
        "extractos_consultados": n_meta,
        "enlaces_recuperados_en_corrida": len(recovered),
        "recuperadas_publicadas": sum(i.get("enlace_origen") == "indice_publico" for i in items),
        "nuevas": len(newly_published),
        "nuevas_con_enlace_directo": sum(direct(i) for i in newly_published),
        "nuevas_recuperadas_en_indice": sum(i.get("enlace_origen") == "indice_publico" for i in newly_published),
        "recuperadas_despues_del_primer_intento": sum(i["intentos_previos"] >= 2 or (i["intentos_previos"] and i["id"] in published_ids) for i in recovered),
        "nuevas_sin_enlace_motivos": dict(Counter(i.get("enlace_pendiente_motivo") or "sin_datos_para_vincular" for i in newly_published if not direct(i))),
        "sin_enlace_motivos": dict(Counter(i.get("enlace_pendiente_motivo") or "sin_datos_para_vincular" for i in pending_links)),
        "en_reintento_suplementario": sum(i.get("publisher_host") in publisher_indexes and i.get("intentos_enlace", 0) < MAX_LINK_ATTEMPTS for i in pending_links),
        "tecnologia_y_modelos": {"total": len(technology), "por_tipo": dict(Counter(i["type"] for i in technology)),
                                 "principales_fuentes": dict(Counter(i["f"] for i in technology).most_common(10))},
        "peru": sum(i["region"] == "PE" for i in items),
    }
    day = updated.date().isoformat()
    journal_path = os.path.join(DATA, "calidad-diaria.json")
    journal = load(journal_path, {})
    edition_snapshot = {"actualizado": updated.isoformat(), "notas": len(items),
                        "con_extracto": sum(bool(i["s"]) for i in items),
                        "enlace_directo": sum(direct(i) for i in items),
                        "norma_estudio_caso": sum(i["type"] in {"norma", "estudio", "caso"} for i in items),
                        "fuentes_con_notas": len({i["src"] for i in items}),
                        "fuentes_activas": len(status), "fuentes_respondiendo": ok,
                        "notas_peru": quality["peru"], "vigencia_7_dias_agregador": exclusions["vigencia_7_dias_agregador"],
                        "tecnologia_y_modelos": len(technology), "nuevas_sin_enlace_motivos": quality["nuevas_sin_enlace_motivos"],
                        "recuperadas_despues_del_primer_intento": quality["recuperadas_despues_del_primer_intento"],
                        "notas_publicadas_ultimas_72h": sum(i["d"] is not None and NOW - i["d"] <= timedelta(hours=72) for i in items),
                        "directas_publicadas_ultimas_72h": sum(i["d"] is not None and NOW - i["d"] <= timedelta(hours=72) and direct(i) for i in items),
                        **{k: quality[k] for k in ("nuevas", "nuevas_con_enlace_directo", "nuevas_recuperadas_en_indice", "recuperadas_publicadas", "enlaces_recuperados_en_corrida")}}
    journal[day] = edition_snapshot
    save(journal_path, dict(sorted(journal.items())[-60:]))
    save(os.path.join(DATA, "status.json"), {
        "updated": updated.isoformat(),
        "sources_ok": ok,
        "sources_total": len(status),
        "calidad": quality,
        "exclusiones": exclusions,
        "exclusiones_medios_peru": list(media_excluded.values()),
        "ejemplos_enlaces_recuperados": recovered[:10],
        "indices_publicos_consultados": {**preferred_stats, **index_stats},
        "sources": status,
    })
    print(f"\n{len(items)} notas · {ok}/{len(status)} fuentes OK")
    return 0


if __name__ == "__main__":
    if sys.argv[1:] == ["--auditar-archivo"]:
        cfg = load(os.path.join(ROOT, "config", "sources.json"))
        taxonomy = load(os.path.join(ROOT, "config", "taxonomy.json"))
        print(json.dumps(audit_archive(cfg["sources"], taxonomy), ensure_ascii=False, indent=2))
    else:
        sys.exit(main())
