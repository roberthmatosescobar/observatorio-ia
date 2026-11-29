# Observatorio de IA

La inteligencia artificial que importa a quien dirige una organización: regulación, gobierno y riesgo, casos en empresas y estudios, del Perú, Latinoamérica y el mundo.

Creado por **Roberth Matos Escobar**, cofundador y vicepresidente de Gestión Corporativa en CAENE. [LinkedIn](https://www.linkedin.com/in/roberthmatosescobar/)

## Cómo funciona

- `scripts/collect.py` lee las fuentes de `config/sources.json` seis veces al día (GitHub Actions), clasifica cada nota con `config/taxonomy.json`, calcula su relevancia ejecutiva, agrupa duplicados y guarda los datos en `data/`.
- `data/regulacion.json` contiene los hitos de la regulación peruana de IA, verificados a mano y con su fuente.
- La página (`index.html`, `assets/`) es estática, funciona en el celular y se puede instalar como app.
- Las síntesis "Por qué importa" son opcionales: se activan agregando el secreto `ANTHROPIC_API_KEY` al repositorio, usan solo el titular y el extracto, y se marcan como automáticas.

## Contenido de terceros

El observatorio muestra titulares y extractos breves con enlace a la fuente original. El contenido pertenece a cada medio.
