"""Inteligencia del observatorio: temas, entidades, tendencias, punto ciego,
canal RSS propio y salud de las fuentes.

Se ejecuta después de collect.py y prepara los datos para su publicación.
"""
import hashlib
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(__file__))
from collect import DATA, ROOT, classify, has, load, norm, save, score  # noqa: E402

NOW = datetime.now(timezone.utc)
LIMA = timezone(timedelta(hours=-5))
SITE = "https://roberthmatosescobar.github.io/observatorio-ia/"


def tag(items, defs):
    for it in items:
        n = norm(it["t"] + " " + (it.get("s") or ""))
        it["temas"] = [t["id"] for t in defs["temas"] if any(has(n, x) for x in t["terms"])]
        it["ent"] = [e["id"] for e in defs["entidades"] if any(has(n, x) for x in e["terms"])]


def clean_archive(items, by_id, tax):
    """Reaplica la clasificación vigente al archivo: quita ruido y duplicados por titular."""
    out, seen = [], set()
    for it in items:
        src = by_id.get(it.get("src"))
        if src:
            c = classify({"t": it["t"], "s": it.get("s") or ""}, src, tax)
            if not c:
                continue
            it.update(c)
            it["d"] = datetime.fromisoformat(it["d"]) if it.get("d") else None
            it["score"] = score(it, src)
            it["d"] = it["d"].isoformat() if it["d"] else None
        key = norm(it["t"]).strip()[:90]
        if key in seen:
            continue
        seen.add(key)
        out.append(it)
    return out


def week_start(d):
    d = d.astimezone(LIMA).date()
    return d - timedelta(days=d.weekday())



def publish_daily_brief(latest):
    edition = datetime.fromisoformat(latest["updated"]).astimezone(LIMA)
    day = edition.date()
    today_items = [item for item in latest["items"] if item.get("d")
                   and datetime.fromisoformat(item["d"]).astimezone(LIMA).date() == day]
    top = sorted(today_items, key=lambda item: (
        item.get("region") == "PE" and item.get("type") == "norma",
        item.get("score", 0), datetime.fromisoformat(item["d"])), reverse=True)[:10]
    filename = os.path.join(ROOT, "boletin.xml")
    history_path = os.path.join(DATA, "boletin.json")
    history = load(history_path, {})
    if top:
        links = "".join(
            f'<li><a href="{escape(item["u"], {chr(34): "&quot;"})}">{escape(item["t"])}</a>'
            f' · {escape(item["f"])}</li>' for item in top)
        history[day.isoformat()] = {"date": edition.isoformat(), "body": f"<ol>{links}</ol>"}
    dates = sorted(history, reverse=True)[:30]
    save(history_path, {key: history[key] for key in dates})
    rows = []
    for key in dates:
        entry = history[key]
        rows.append(
            f"<item><title>Briefing ejecutivo · {key}</title><link>{SITE}#/boletin</link>"
            f'<guid isPermaLink="false">briefing-{key}</guid>'
            f"<pubDate>{format_datetime(datetime.fromisoformat(entry['date']))}</pubDate>"
            f"<description>{escape(entry['body'])}</description></item>")
    with open(filename, "w", encoding="utf-8") as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
                 "<title>Observatorio de IA · Boletín diario</title>"
                 f"<link>{SITE}#/boletin</link><description>Las noticias prioritarias de cada día en Lima.</description>"
                 f"<language>es-pe</language><lastBuildDate>{format_datetime(edition)}</lastBuildDate>"
                 + "".join(rows) + "</channel></rss>\n")


def main():
    defs = load(os.path.join(ROOT, "config", "temas.json"))
    latest = load(os.path.join(DATA, "latest.json"))
    tag(latest["items"], defs)
    save(os.path.join(DATA, "latest.json"), latest)

    # Archivo completo, etiquetado
    months = load(os.path.join(DATA, "months.json"), {"months": []})["months"]
    by_id = {s["id"]: s for s in load(os.path.join(ROOT, "config", "sources.json"))["sources"]}
    tax = load(os.path.join(ROOT, "config", "taxonomy.json"))
    pool = {}
    for m in months:
        path = os.path.join(DATA, "archive", f"{m}.json")
        arch = load(path, {"items": []})
        arch["items"] = clean_archive(arch["items"], by_id, tax)
        tag(arch["items"], defs)
        save(path, arch)
        for it in arch["items"]:
            pool[it["id"]] = it
    for it in latest["items"]:
        pool[it["id"]] = it
    items = [i for i in pool.values() if i.get("d")]
    for i in items:
        i["_d"] = datetime.fromisoformat(i["d"])

    # ---- tendencias semanales ----
    this_week = week_start(NOW)
    weeks = [this_week - timedelta(weeks=k) for k in range(7, -1, -1)]
    axes = ["regulacion", "gobierno", "empresas", "herramientas", "latam"]
    series = {a: [0] * len(weeks) for a in axes}
    total = [0] * len(weeks)
    topic_w = {t["id"]: [0] * len(weeks) for t in defs["temas"]}
    ent_w = {e["id"]: [0] * len(weeks) for e in defs["entidades"]}
    for i in items:
        w = week_start(i["_d"])
        if w not in weeks:
            continue
        k = weeks.index(w)
        total[k] += 1
        for a in i.get("axes", []):
            if a in series:
                series[a][k] += 1
        for t in i.get("temas", []):
            topic_w[t][k] += 1
        for e in i.get("ent", []):
            ent_w[e][k] += 1
    first_data = min((i["_d"] for i in items), default=NOW)

    def movers(table, names):
        out = []
        for key, vals in table.items():
            cur, prev = vals[-1], vals[-2]
            if cur + prev < 3:
                continue
            out.append({"id": key, "nombre": names[key], "actual": cur, "anterior": prev, "serie": vals})
        out.sort(key=lambda x: (x["actual"] - x["anterior"], x["actual"]), reverse=True)
        return out

    tnames = {t["id"]: t["nombre"] for t in defs["temas"]}
    enames = {e["id"]: e["nombre"] for e in defs["entidades"]}

    # ---- punto ciego: lo que el mundo discute y el Perú casi no (30 días) ----
    recent = [i for i in items if NOW - i["_d"] < timedelta(days=30)]
    blind = []
    for t in defs["temas"]:
        world = sum(1 for i in recent if t["id"] in i.get("temas", []) and i.get("region") == "INT")
        peru = sum(1 for i in recent if t["id"] in i.get("temas", []) and i.get("region") == "PE")
        if world >= 4:
            blind.append({"id": t["id"], "nombre": t["nombre"], "mundo": world, "peru": peru})
    blind.sort(key=lambda b: (b["peru"] / max(b["mundo"], 1), -b["mundo"]))

    counts_t = {t["id"]: sum(1 for i in items if t["id"] in i.get("temas", [])) for t in defs["temas"]}
    counts_e = {e["id"]: sum(1 for i in items if e["id"] in i.get("ent", [])) for e in defs["entidades"]}

    coverage_path = os.path.join(DATA, "cobertura-diaria.json")
    checks = load(coverage_path, {})
    health_today = load(os.path.join(DATA, "status.json"), {})
    date_today = NOW.astimezone(LIMA).date()
    if health_today.get("sources_total") and health_today.get("sources_ok") == health_today["sources_total"]:
        config = b"pulso-quality-v2"
        for filename in ("sources.json", "taxonomy.json"):
            with open(os.path.join(ROOT, "config", filename), "rb") as stream:
                config += stream.read()
        checks[date_today.isoformat()] = hashlib.sha256(config).hexdigest()
    checks = {day: key for day, key in checks.items() if day >= (date_today - timedelta(days=65)).isoformat()}
    save(coverage_path, checks)
    comparable = []
    for offset in (4, 3, 2, 1):
        start = this_week - timedelta(weeks=offset)
        signatures = [checks.get((start + timedelta(days=i)).isoformat()) for i in range(7)]
        comparable.extend(signatures)
    coverage_ready = len(set(comparable)) == 1 and None not in comparable
    save(os.path.join(DATA, "trends.json"), {
        "updated": NOW.isoformat(),
        "desde": first_data.astimezone(LIMA).date().isoformat(),
        "semanas": [w.isoformat() for w in weeks],
        "total": total,
        "semanas_comparables": [w.isoformat() for w in weeks[-5:-1]] if coverage_ready else [],
        "ejes": series,
        "temas_suben": movers(topic_w, tnames)[:8],
        "entidades_suben": movers(ent_w, enames)[:8],
        "punto_ciego": blind[:6],
        "conteo_temas": counts_t,
        "conteo_entidades": counts_e,
    })

    # ---- canal RSS propio ----
    top = sorted([i for i in latest["items"] if i.get("d")], key=lambda x: x["d"], reverse=True)[:60]
    rows = []
    for i in top:
        desc = (i.get("s") or "") + f" Fuente: {i['f']}."
        rows.append(
            "<item><title>{t}</title><link>{u}</link><guid isPermaLink=\"false\">{id}</guid>"
            "<pubDate>{d}</pubDate><description>{s}</description><category>{c}</category></item>".format(
                t=escape(i["t"]), u=escape(i["u"]), id=i["id"],
                d=format_datetime(datetime.fromisoformat(i["d"])), s=escape(desc.strip()),
                c=escape(i.get("axes", ["empresas"])[0])))
    rss = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>'
           "<title>Observatorio de IA · Roberth Matos Escobar</title>"
           f"<link>{SITE}</link><description>La IA que importa a quien dirige: Perú, Latinoamérica y el mundo.</description>"
           f"<language>es-pe</language><lastBuildDate>{format_datetime(NOW)}</lastBuildDate>"
           + "".join(rows) + "</channel></rss>\n")
    with open(os.path.join(ROOT, "feed.xml"), "w", encoding="utf-8") as fh:
        fh.write(rss)
    publish_daily_brief(latest)

    # ---- salud de las fuentes ----
    status = load(os.path.join(DATA, "status.json"), {"sources": []})
    health = load(os.path.join(DATA, "salud_fuentes.json"), {})
    alert = []
    for s in status.get("sources", []):
        h = health.get(s["id"], {"fallos_seguidos": 0})
        h["fallos_seguidos"] = 0 if s["ok"] else h["fallos_seguidos"] + 1
        h["nombre"] = s["name"]
        h["ultimo_error"] = s.get("error", "")
        health[s["id"]] = h
        if h["fallos_seguidos"] == 4:  # un día entero fallando
            alert.append(f"- {s['name']} ({s['id']}): {s.get('error', 'sin detalle')}")
    save(os.path.join(DATA, "salud_fuentes.json"), health)
    alert_path = os.path.join(ROOT, "salud_alerta.txt")
    if alert:
        with open(alert_path, "w", encoding="utf-8") as fh:
            fh.write("Estas fuentes llevan un día sin responder:\n\n" + "\n".join(alert) + "\n")
    elif os.path.exists(alert_path):
        os.remove(alert_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())

