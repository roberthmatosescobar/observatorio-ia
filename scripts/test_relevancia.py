import json
import unittest
from pathlib import Path

import collect

ROOT = Path(__file__).resolve().parents[1]
TAX = json.loads((ROOT / "config/taxonomy.json").read_text(encoding="utf-8"))
GENERAL = {"kind": "gn"}
SPECIALIZED = {"kind": "rss", "ai_only": True}


class RelevanceTest(unittest.TestCase):
    def test_model_brands_do_not_accept_plural(self):
        for name in collect.EXACT_MODEL_NAMES:
            with self.subTest(name=name):
                self.assertTrue(collect.has(collect.norm(name), name))
                self.assertFalse(collect.has(collect.norm(name + "s"), name))
                self.assertFalse(collect.has(collect.norm(name + "es"), name))

    def test_trap_titles(self):
        titles = [
            "Universitario venció 3-0 al Deportivo Géminis previo a enfrentar a Alianza Lima",
            "Deportivo Géminis rompe la racha",
            "El signo Géminis en el horóscopo",
            "Llama a votar en las próximas elecciones",
        ]
        for title in titles:
            with self.subTest(title=title):
                row = {"t": title, "s": ""}
                self.assertFalse(collect.has_ai_context(row, TAX))
                self.assertIsNone(collect.classify(row, GENERAL, TAX))
                self.assertIsNone(collect.classify(row, SPECIALIZED, TAX))

    def test_rejects_sport_even_in_specialized_feed(self):
        row = {"t": "Sporting Cristal anotó tres goles", "s": "Un marcador para el recuerdo."}
        self.assertIsNone(collect.classify(row, SPECIALIZED, TAX))

    def test_genuine_ai_and_ambiguous_sport_terms(self):
        for title in [
            "Google Gemini amplía su plataforma para empresas",
            "Esto es todo lo que puedes hacer con Gemini en Android Auto",
            "AI’s growing pains and the opportunity to close economic divides",
            "Anthropic presenta Claude Sonnet en América Latina",
            "Meta Llama llega a nuevas plataformas",
            "Cómo sacar partido a la inteligencia artificial en un entorno universitario",
            "Un equipo de investigación publica avances",
        ]:
            with self.subTest(title=title):
                extract = "El proyecto usa inteligencia artificial." if title.startswith("Un equipo") else ""
                self.assertTrue(collect.classify({"t": title, "s": extract}, GENERAL, TAX)["ai_relevant"])


if __name__ == "__main__":
    unittest.main()

