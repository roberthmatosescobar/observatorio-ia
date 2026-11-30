
"""Ubicaciones y persistencia compartidas por los procesos de publicación."""
import json
import os
from datetime import timedelta, timezone
from pathlib import Path

ROOT = str(Path(__file__).resolve().parents[1])
DATA = os.path.join(ROOT, "data")
LIMA = timezone(timedelta(hours=-5))
SITE = "https://roberthmatosescobar.github.io/observatorio-ia/"


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as file:
            return json.load(file)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def save(path, value, *, indent=1):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    with temporary.open("w", encoding="utf-8") as file:
        json.dump(value, file, ensure_ascii=False, indent=indent)
    temporary.replace(path)

