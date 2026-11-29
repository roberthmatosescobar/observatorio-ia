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


def clean(text, limit=320):
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > limit:
        text = text[:limit].rsplit(" ", 1)[0] + "…"
    return text


def gn_url(q, lang):
    if lang == "en":
        params = {"q": q + " when:14d", "hl": "en-US", "gl": "US", "ceid": "US:en"}
    else:
        params = {"q": q + " when:14d", "hl": "es-419", "gl": "PE", "ceid": "PE:es-419"}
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
    for e in feed.entries[:60]:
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


def classify(item, src, tax):
    n = norm(item["t"] + " " + item["s"])
    if any_in(n, tax["exclude"]):
        return None
    # Las búsquedas de Google News devuelven notas que solo mencionan la IA de pasada:
    # se exige que el titular (o el extracto, si existe) hable de IA.
    trust_source = src.get("ai_only") and src["kind"] == "rss"
    if not trust_source and not is_ai(n, tax):
        return None
    axes = [k for k, v in tax["axes"].items() if any_in(n, v["terms"])]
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
    if region in ("PE", "LATAM") and "latam" not in axes:
        axes.append("latam")
    typ = src.get("type")
    if not typ:
        typ = "noticia"
        for k in ("norma", "estudio", "caso"):
            if any_in(n, tax["types"][k]):
                typ = k
                break
    if typ == "norma" and "regulacion" not in axes:
        axes.insert(0, "regulacion")
    areas = [a for a, terms in tax["areas"].items() if any_in(n, terms)]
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


def tokens(title):
    words = re.findall(r"[a-z0-9]{4,}", norm(title))
    return set(words)


def cluster(items):
    items.sort(key=lambda x: x["score"], reverse=True)
    kept = []
    for it in items:
        tk = tokens(it["t"])
        dup = None
        for k in kept:
            inter = len(tk & k["_tk"])
            union = len(tk | k["_tk"]) or 1
            if inter / union >= 0.55:
                dup = k
                break
        if dup:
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
        if not src_old or classify(old, src_old, tax) is None:
            continue
        old["d"] = d
        old.pop("also", None)
        collected.append(old)
        seen.add(old["id"])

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
    save(os.path.join(DATA, "status.json"), {
        "updated": updated.isoformat(),
        "sources_ok": ok,
        "sources_total": len(status),
        "why_generated": n_why,
        "model_log": MODEL_LOG[-3:],
        "sources": status,
    })
    print(f"\n{len(items)} notas · {ok}/{len(status)} fuentes OK · {n_why} síntesis nuevas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
