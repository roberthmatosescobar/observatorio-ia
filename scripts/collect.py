#!/usr/bin/env python3
"""Recolector del Observatorio de IA de Roberth Matos Escobar.

Lee las fuentes de config/sources.json, clasifica cada nota con
config/taxonomy.json, calcula su relevancia ejecutiva, agrupa duplicados
y escribe data/latest.json, data/week.json, data/status.json y el archivo
mensual en data/archive/. Opcionalmente agrega una línea "Por qué importa"
si el repositorio tiene el secreto ANTHROPIC_API_KEY.
"""
import hashlib
import html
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
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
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


def has(n, term):
    """Coincidencia por inicio de palabra; los términos cortos (ia, ai, ley) exigen palabra completa."""
    rx = _RX.get(term)
    if rx is None:
        t = norm(term).strip()
        if t.endswith("*"):  # raíz: coincide con cualquier terminación
            body, tail = t[:-1], ""
        else:  # palabra completa, admite plural
            body, tail = t, r"(?:s|es)?(?![a-z0-9])"
        rx = _RX[term] = re.compile(r"(?<![a-z0-9])" + re.escape(body) + tail)
    return rx.search(n) is not None


def any_in(n, terms):
    return any(has(n, t) for t in terms)


def is_ai(n, tax):
    return any_in(n, tax["ai_terms"])


AXIS_PRIORITY = ["regulacion", "gobierno", "empresas", "herramientas"]
PCT = re.compile(r"\d+(?:[.,]\d+)?\s?%")


def classify(item, src, tax):
    n = norm(item["t"] + " " + item["s"])
    if any_in(n, tax["exclude"]) or len(item["t"].split()) < tax.get("min_title_words", 0):
        return None
    # Las búsquedas de Google News devuelven notas que solo mencionan la IA de pasada:
    # se exige que el titular (o el extracto, si existe) hable de IA.
    trust_source = src.get("ai_only") and src["kind"] == "rss"
    if not trust_source:
        in_title = is_ai(norm(item["t"]), tax)
        in_body = sum(1 for t in tax["ai_terms"] if has(norm(item["s"]), t))
        if not (in_title or in_body >= 2):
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
    return {"axes": axes, "region": region, "type": typ, "areas": areas}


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


MODEL_LOG = []


def why_it_matters(items, cache):
    """Síntesis opcional "Por qué importa". Solo se activa si existe el secreto ANTHROPIC_API_KEY.
    Usa únicamente el titular y el extracto; nunca agrega datos."""
    key = os.environ.get("ANTHROPIC_API_KEY")
    for it in items:
        if it["id"] in cache:
            it["why"] = cache[it["id"]]
    if not key:
        MODEL_LOG.append("desactivado: no hay ANTHROPIC_API_KEY")
        return 0
    done = 0
    for it in items[:15]:
        if it["id"] in cache or done >= 12:
            continue
        prompt = (
            "Eres analista de un vicepresidente de gestión corporativa (legal, finanzas, administración y tecnología) "
            "de una institución peruana. Con SOLO la información de abajo, escribe UNA oración en español, de máximo 30 palabras, "
            "que explique por qué esta noticia importa a quien dirige una organización. No inventes cifras, nombres ni hechos. "
            "Si la información no alcanza, responde exactamente: SIN_DATOS.\n\n"
            f"Título: {it['t']}\nExtracto: {it['s'] or '(sin extracto)'}\nFuente: {it['f']}"
        )
        try:
            r = requests.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                json={"model": os.environ.get("MODELO_SINTESIS", "claude-haiku-5-5"), "max_tokens": 120,
                      "messages": [{"role": "user", "content": prompt}]},
                timeout=30,
            )
            if r.status_code != 200:
                MODEL_LOG.append(f"{r.status_code} {r.text[:200]}")
                break
            text = r.json()["content"][0]["text"].strip()
            text = "" if "SIN_DATOS" in text else text
            cache[it["id"]] = text
            it["why"] = text
            done += 1
        except Exception as exc:  # noqa: BLE001
            MODEL_LOG.append(str(exc)[:200])
            break
    return done


META_RX = re.compile(r'<meta[^>]+(?:name|property)=["\'](?:og:description|description|twitter:description)["\'][^>]*content=["\']([^"\']{40,600})', re.I)
META_RX2 = re.compile(r'<meta[^>]+content=["\']([^"\']{40,600})["\'][^>]*(?:name|property)=["\'](?:og:description|description)["\']', re.I)


def enrich_extracts(items, cache, limit=90):
    """Para las notas sin extracto, toma la descripción pública que el propio medio publica en su página."""
    done = 0
    for it in items:
        if it["s"]:
            continue
        if it["id"] in cache:
            it["s"] = cache[it["id"]]
            continue
        if done >= limit or "news.google.com" in it["u"]:
            continue
        done += 1
        try:
            r = requests.get(it["u"], headers=UA, timeout=8)
            if r.status_code != 200 or "html" not in r.headers.get("content-type", ""):
                cache[it["id"]] = ""
                continue
            head = r.text[:60000]
            m = META_RX.search(head) or META_RX2.search(head)
            text = clean(html.unescape(m.group(1))) if m else ""
            if text and norm(text).strip()[:60] == norm(it["t"]).strip()[:60]:
                text = ""  # la descripción solo repite el titular
            cache[it["id"]] = text
            it["s"] = text
        except Exception:  # noqa: BLE001
            cache[it["id"]] = ""
    return done


def serial(it):
    out = dict(it)
    out["d"] = it["d"].isoformat() if it["d"] else None
    return out


def main():
    cfg = load(os.path.join(ROOT, "config", "sources.json"))
    tax = load(os.path.join(ROOT, "config", "taxonomy.json"))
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
    prev = load(os.path.join(DATA, "latest.json"), {"items": []})
    seen = {it["id"] for it in collected}
    by_id = {s["id"]: s for s in cfg["sources"]}
    for old in prev.get("items", []):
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
    items = items[:MAX_LATEST]

    cache = load(os.path.join(DATA, "why_cache.json"), {})
    n_why = why_it_matters(items, cache)
    save(os.path.join(DATA, "why_cache.json"), {k: v for k, v in list(cache.items())[-1500:]})

    updated = NOW.astimezone(LIMA)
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

    # Archivo mensual (nada se pierde)
    for it in items:
        if not it["d"]:
            continue
        month = it["d"].astimezone(LIMA).strftime("%Y-%m")
        path = os.path.join(DATA, "archive", f"{month}.json")
        arch = load(path, {"month": month, "items": []})
        ids = {a["id"] for a in arch["items"]}
        if it["id"] not in ids:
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
        "enlace_directo_pct": round(100 * sum(1 for i in items if "news.google.com" not in i["u"]) / total),
        "extractos_consultados": n_meta,
    }
    save(os.path.join(DATA, "status.json"), {
        "updated": updated.isoformat(),
        "sources_ok": ok,
        "sources_total": len(status),
        "why_generated": n_why,
        "calidad": quality,
        "model_log": MODEL_LOG[-3:],
        "sources": status,
    })
    print(f"\n{len(items)} notas · {ok}/{len(status)} fuentes OK · {n_why} síntesis nuevas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
