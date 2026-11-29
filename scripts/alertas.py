"""Envía alertas de una edición que ya está disponible en GitHub Pages."""
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode

import requests

from collect import DATA, ROOT, load, save

SITE = "https://roberthmatosescobar.github.io/observatorio-ia/"
NTFY_URL = "https://ntfy.sh"
LIMA = timezone(timedelta(hours=-5))


def is_peru_rule(item):
    return item.get("type") == "norma" and item.get("region") == "PE"


def candidates(items, threshold, now):
    fresh = []
    for item in items:
        if not item.get("id") or not item.get("d"):
            continue
        published = datetime.fromisoformat(item["d"])
        if timedelta(0) <= now - published <= timedelta(hours=36):
            if is_peru_rule(item) or item.get("score", 0) >= threshold:
                fresh.append(item)
    return sorted(fresh, key=lambda item: (is_peru_rule(item), item.get("score", 0)), reverse=True)


def payload_for(item, topic):
    axes = item.get("axes") or []
    regulation = "regulacion" in axes or is_peru_rule(item)
    route = "regulacion" if regulation else "noticias"
    month = datetime.fromisoformat(item["d"]).astimezone(LIMA).strftime("%Y-%m")
    query = urlencode({"ficha": item["id"], "mes": month})
    if is_peru_rule(item):
        title = "Regulación de IA · Perú"
        importance = "Revisa a quién aplica la norma y si requiere ajustes o tiene un plazo para tu organización."
    elif regulation:
        title = "Regulación de IA"
        importance = "Revisa si el cambio alcanza a tus operaciones, proveedores o mercados."
    elif "gobierno" in axes:
        title = "Gobierno y riesgos de IA"
        importance = "Evalúa si el hallazgo cambia tus controles o la revisión de proveedores."
    else:
        title = "Clave del día · Observatorio de IA"
        importance = "Evalúa si la novedad aporta a un proceso, proyecto o decisión de tu área."
    return {
        "topic": topic,
        "title": title,
        "message": f"{item['t']}\n\nPor qué importa: {importance}",
        "click": f"{SITE}#/{route}?{query}",
        "priority": 4 if is_peru_rule(item) else 3,
    }


def send_alerts(config, items, sent_path, session, now, topic, token="", channel=None):
    sent_path = os.fspath(sent_path)
    selected = candidates(items, config.get("umbral", 9.5), now)
    state = load(sent_path, {}) or {}
    target = state if channel is None else state.setdefault("temas", {}).setdefault(channel, {})
    if "ids" not in target:
        target["ids"] = list(dict.fromkeys(item["id"] for item in selected))[-500:]
        save(sent_path, state)
        return 0
    ids = target["ids"]
    seen = set(ids)
    limit = min(3, max(0, int(config.get("max_por_corrida", 3))))
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    attempted = 0
    succeeded = 0
    for item in selected:
        if item["id"] in seen:
            continue
        if attempted >= limit:
            break
        seen.add(item["id"])
        attempted += 1
        try:
            response = session.post(NTFY_URL, json=payload_for(item, topic), headers=headers,
                                    timeout=12, allow_redirects=False)
            if not 200 <= response.status_code < 300:
                print(f"ntfy rechazó la ficha {item['id']} (HTTP {response.status_code}).", file=sys.stderr)
                continue
        except requests.RequestException as error:
            print(f"No se pudo enviar la ficha {item['id']} ({type(error).__name__}).", file=sys.stderr)
            continue
        ids.append(item["id"])
        target["ids"] = ids[-500:]
        save(sent_path, state)
        succeeded += 1
    print(f"Alertas aceptadas por ntfy: {succeeded}/{attempted}")
    return int(succeeded != attempted)


def send_edition(config, items, sent_path, session, now, topic, token=""):
    outcomes = [send_alerts(config, items, sent_path, session, now, topic, token)]
    for channel in config.get("temas_notificacion", []):
        channel_id = channel["id"]
        channel_topic = f"{topic}-{channel_id}"
        if not re.fullmatch(r"[-_a-zA-Z0-9]{1,64}", channel_topic):
            continue
        matching = [item for item in items if channel["eje"] in (item.get("axes") or [])]
        outcomes.append(send_alerts(config, matching, sent_path, session, now, channel_topic, token, channel_id))
    return int(any(outcomes))


def main():
    config = load(Path(ROOT) / "config/alertas.json")
    topic = (os.environ.get("NTFY_TOPIC") or config.get("ntfy_topic") or "").strip()
    if not topic:
        print("Alertas desactivadas: falta configurar el tema.")
        return 0
    if not re.fullmatch(r"[-_a-zA-Z0-9]{1,64}", topic):
        print("El tema ntfy no es válido.", file=sys.stderr)
        return 1
    expected = load(Path(DATA) / "latest.json")
    with requests.Session() as session:
        try:
            response = session.get(f"{SITE}data/latest.json", params={"v": expected["updated"]},
                                   headers={"Cache-Control": "no-cache"}, timeout=15)
            response.raise_for_status()
            live = response.json()
        except (requests.RequestException, ValueError) as error:
            print(f"Edición pública no disponible ({type(error).__name__}).", file=sys.stderr)
            return 1
        if live.get("updated") != expected["updated"]:
            print("La edición pública aún no coincide con la edición preparada.", file=sys.stderr)
            return 1
        return send_edition(config, live["items"], Path(DATA) / "alertas_enviadas.json", session,
                           datetime.now(timezone.utc), topic, os.environ.get("NTFY_TOKEN", ""))


if __name__ == "__main__":
    sys.exit(main())
