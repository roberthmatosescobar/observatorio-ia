"""Add compact Spanish titles and extracts without altering publisher records."""
from hashlib import sha256
import json
from pathlib import Path

from argostranslate import package, translate
import langid

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUTPUT = DATA / "traducciones.json"


def load(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def save(rows):
    temporary = OUTPUT.with_suffix(".tmp")
    temporary.write_text(json.dumps(dict(list(rows.items())[-3500:]), ensure_ascii=False), encoding="utf-8")
    temporary.replace(OUTPUT)


def get_models():
    installed = {(row.from_code, row.to_code) for row in package.get_installed_packages()}
    needed = {("en", "es"), ("pt", "en")} - installed
    if needed:
        package.update_package_index()
        for row in package.get_available_packages():
            pair = (row.from_code, row.to_code)
            if pair in needed:
                package.install_from_path(row.download())
                needed.remove(pair)
    return {row.from_code for row in package.get_installed_packages() if row.to_code in {"es", "en"}} & {"en", "pt"}


def to_spanish(text, language):
    if not text:
        return ""
    if language == "pt":
        text = translate.translate(text, "pt", "en")
    return translate.translate(text, "en", "es").strip()


def main():
    rows = load(OUTPUT, {})
    reviewed = load(DATA / "briefing-editorial.json", {})
    latest = load(DATA / "latest.json", {}).get("items", [])
    week = load(DATA / "week.json", {}).get("items", [])
    items = {item["id"]: item for item in [*week, *latest] if item.get("id") and item.get("t")}
    langid.set_languages(["es", "en", "pt", "fr", "de", "it"])
    supported = get_models()
    translated = 0
    failures = 0
    for key, item in items.items():
        if key in reviewed:
            continue
        title, excerpt = item["t"], (item.get("s") or "")[:320]
        version = sha256((title + "\n" + excerpt).encode()).hexdigest()
        if rows.get(key, {}).get("version") == version:
            continue
        language = langid.classify(title + " " + excerpt)[0]
        if language not in supported:
            continue
        try:
            spanish_title = to_spanish(title, language)
            spanish_excerpt = to_spanish(excerpt, language)
        except Exception as error:
            failures += 1
            print(f"Traducción pendiente {key}: {type(error).__name__}", flush=True)
            if failures >= 5:
                break
            continue
        if not spanish_title:
            continue
        rows[key] = {"t": spanish_title, "s": spanish_excerpt, "version": version}
        translated += 1
        if translated % 12 == 0:
            save(rows)
    save(rows)
    print(f"Traducciones nuevas: {translated}; acumuladas: {len(rows)}; incidencias: {failures}")


if __name__ == "__main__":
    main()
