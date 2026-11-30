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

import feedparser
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
LIMA = timezone(timedelta(hours=-5))
NOW = datetime.now(timezone.utc)
UA = {"User-Agent": "Mozilla/5.0 (compatible; ObservatorioRoberthMatos/1.0; +https://github.com/roberthmatosescobar)"}
LATEST_DAYS = 14
GN_DAYS = 7
MAX_LATEST = 400


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def save(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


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
    items = []
    for e in feed.entries[: src.get("max", 60)]:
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
        items.append({
            "t": title,
            "u": e.get("link", ""),
            "d": parse_date(e),
            "s": summary,
            "f": outlet,
        })
    return items


def fetch_elperuano(src, tax):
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
        if not title or not is_ai(norm(title), tax):
            continue
        try:
            d = datetime.fromisoformat(date.replace("Z", "+00:00"))
            if d.tzinfo is None:
                d = d.replace(tzinfo=LIMA)
        except ValueError:
            d = None
        items.append({"t": clean(title, 300), "u": loc, "d": d, "s": "", "f": "El Peruano · Normas legales"})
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
                for key in ("t", "u", "s", "f", "trust", "lang"):
                    if key in it:
                        it_val, dup[key] = dup.get(key), it[key]
                        it[key] = it_val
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


def apply_verified_link(item, verified):
    match = verified.get(item["id"])
    if (match and not direct(item) and item.get("f") == match["source"]
            and norm(item["t"]) == norm(match["title"])):
        item["u"] = match["url"]


def current_edition(candidates, threshold):
    """Prioriza fichas documentadas. El resto permanece en el archivo y en el conjunto de reintentos."""
    def essential(item):
        return (item["type"] == "norma" and item["region"] == "PE") or (
            item["d"] and timedelta() <= NOW - item["d"] <= timedelta(hours=36)
            and item["score"] >= threshold
        )

    chosen = [item for item in candidates if essential(item)]
    used = {item["id"] for item in chosen}
    candidates = [item for item in candidates if item["id"] not in used]
    chosen.extend(item for item in candidates if direct(item) and item["s"])
    chosen = chosen[:MAX_LATEST]
    direct_count = sum(direct(item) for item in chosen)
    extract_count = sum(bool(item["s"]) for item in chosen)
    represented = {item.get("src") for item in chosen}
    remaining = [item for item in candidates if not (direct(item) and item["s"])]
    remaining.sort(key=lambda item: (item.get("src") in represented, not direct(item), -item["score"]))
    for item in remaining:
        total = len(chosen) + 1
        if total > MAX_LATEST:
            break
        links = direct_count + direct(item)
        extracts = extract_count + bool(item["s"])
        if 5 * min(links, extracts) >= 3 * total:
            chosen.append(item)
            direct_count, extract_count = links, extracts
    return sorted(chosen, key=lambda item: item["score"], reverse=True)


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


def main():
    cfg = load(os.path.join(ROOT, "config", "sources.json"))
    tax = load(os.path.join(ROOT, "config", "taxonomy.json"))
    reading = load(os.path.join(ROOT, "config", "lectura.json"), {})
    verified = load(os.path.join(ROOT, "config", "enlaces-verificados.json"), {})
    originals = {row["abierto"]["url"]: row["original"] for row in reading.get("articulos", {}).values() if row.get("original") and row.get("abierto")}
    status = []
    collected = []
    for src in cfg["sources"]:
        t0 = time.time()
        try:
            raw = fetch_elperuano(src, tax) if src["kind"] == "sitemap_elperuano" else fetch_feed(src)
            n_in = 0
            for it in raw:
                if not it["t"] or not it["u"]:
                    continue
                if it["d"] and NOW - it["d"] > timedelta(days=LATEST_DAYS):
                    continue
                c = classify(it, src, tax)
                if not c:
                    continue
                it.update(c)
                it["id"] = hashlib.sha1((it["u"] or it["t"]).encode()).hexdigest()[:12]
                apply_verified_link(it, verified)
                it["src"] = src["id"]
                it["tier"] = src.get("tier", 1)
                it["trust"] = src.get("trust") or outlet_trust(it["f"], "", tax)
                it["score"] = score(it, src)
                collected.append(it)
                n_in += 1
            status.append({"id": src["id"], "name": src["name"], "ok": True, "items": n_in,
                           "secs": round(time.time() - t0, 1)})
            print(f"OK  {src['id']:<24} {n_in:>3}")
        except Exception as exc:  # noqa: BLE001
            status.append({"id": src["id"], "name": src["name"], "ok": False, "error": str(exc)[:160]})
            print(f"ERR {src['id']:<24} {exc}")
        time.sleep(2.0 if src["kind"] == "gn" else 0.5)

    # Mezclar con lo ya publicado (para no perder notas de fuentes que fallaron hoy)
    prev = load(os.path.join(DATA, "candidatas.json"), None) or load(os.path.join(DATA, "latest.json"), {"items": []})
    seen = {it["id"] for it in collected}
    by_id = {s["id"]: s for s in cfg["sources"]}
    for old in prev.get("items", []):
        apply_verified_link(old, verified)
        original = originals.get(old.get("u")) if old.get("lectura") else None
        if original:
            old.update(u=original["url"], f=original["fuente"])
            old.pop("lectura", None)
        d = datetime.fromisoformat(old["d"]) if old.get("d") else None
        if old["id"] in seen or (d and NOW - d > timedelta(days=LATEST_DAYS)):
            continue
        src_old = by_id.get(old.get("src"))
        via_gn = "news.google.com" in old.get("u", "")
        if src_old and via_gn and (src_old["kind"] != "gn" or (d and NOW - d > timedelta(days=GN_DAYS))):
            continue  # las notas sin enlace directo se guardan menos tiempo
        c_old = classify(old, src_old, tax) if src_old else None
        if not c_old:
            continue
        old.update(c_old)
        old["d"] = d
        old["trust"] = src_old.get("trust") or outlet_trust(old["f"], "", tax)
        old["score"] = score(old, src_old)
        old.pop("also", None)
        old.pop("_tk", None)
        collected.append(old)
        seen.add(old["id"])

    # Tope por fuente también para lo heredado de corridas anteriores
    per_src = {}
    capped = []
    for it in sorted(collected, key=lambda x: x["d"] or NOW, reverse=True):
        cap = by_id.get(it.get("src"), {}).get("max")
        per_src[it.get("src")] = per_src.get(it.get("src"), 0) + 1
        if cap and per_src[it.get("src")] > cap * 1.5:
            continue
        capped.append(it)
    collected = capped

    meta_cache = load(os.path.join(DATA, "meta_cache.json"), {})
    collected.sort(key=lambda x: x["score"], reverse=True)
    n_meta = enrich_extracts(collected, meta_cache)
    save(os.path.join(DATA, "meta_cache.json"), dict(list(meta_cache.items())[-4000:]))
    items = cluster(collected)
    items.sort(key=lambda x: x["score"], reverse=True)
    candidates = items[:MAX_LATEST]
    for item in candidates:
        item["ai_relevant"] = has_ai_context(item, tax)
    alert_cfg = load(os.path.join(ROOT, "config", "alertas.json"), {})
    items = current_edition(candidates, float(alert_cfg.get("umbral", 9.5)))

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
            apply_verified_link(old_entry, verified)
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
    }
    save(os.path.join(DATA, "status.json"), {
        "updated": updated.isoformat(),
        "sources_ok": ok,
        "sources_total": len(status),
        "calidad": quality,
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


