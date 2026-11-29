# Observatorio de IA 2.0 · Executive Intelligence

La inteligencia artificial que importa a quien dirige una organización: regulación, gobierno y riesgo, casos en empresas y estudios, del Perú, Latinoamérica y el mundo.

Creado por **Roberth Matos Escobar**, cofundador y vicepresidente de Gestión Corporativa en CAENE. [LinkedIn](https://www.linkedin.com/in/roberthmatosescobar/)

## Cómo funciona

- `scripts/collect.py` lee las fuentes de `config/sources.json` seis veces al día (GitHub Actions), clasifica cada nota con `config/taxonomy.json`, calcula su relevancia ejecutiva, agrupa duplicados y guarda los datos en `data/`.
- `data/regulacion.json` contiene los hitos de la regulación peruana de IA, verificados a mano y con su fuente.
- La página (`index.html`, `assets/`) es estática, funciona en el celular y se puede instalar como app.
- La recolección y las guías de revisión funcionan sin claves de IA ni llamadas a modelos de pago. Cada nota conserva su fuente. Si falta el extracto original, la ficha lo indica.
- La cobertura prioriza Perú y la gestión corporativa en este orden: Legal, Finanzas, Administración y Tecnología. Se filtran la cobertura partidaria o electoral y las menciones promocionales, con espacio para comparaciones editoriales.

## Dashboard y herramientas

La portada calcula sus indicadores con la última edición. El briefing selecciona hasta diez notas de la fecha en Lima, el boletín conserva hasta 30 ediciones en `boletin.xml` y el archivo permite buscar fuentes y extractos. Los planes, beneficios y tarifas muestran su fuente y fecha de revisión. Las preferencias y favoritos pueden transferirse por archivo JSON desde Personalización.

## Publicación y alertas

En GitHub, selecciona **Settings → Pages → Source → GitHub Actions**. El flujo `Actualizar observatorio` recoge las fuentes, guarda los datos, publica el sitio estático y envía alertas cuando la edición ya responde en GitHub Pages. Puedes iniciar una edición manual desde Actions, en `main`.

Las alertas priorizan normas peruanas, consideran noticias de las últimas 36 horas y hacen hasta tres intentos por ejecución. Cada aviso abre la ficha de la noticia. El registro local de la ejecución solo guarda los envíos aceptados por ntfy.

El tema actual sigue configurado en `config/alertas.json` para la suscripción pública. Para usar un tema reservado, configúralo y suscríbete en ntfy, deja el valor público en blanco y registra `NTFY_TOPIC` y `NTFY_TOKEN` como secretos de Actions. Si quieres mantener lectura pública y restringir la publicación, reserva el tema en ntfy y configura solo el token para publicar.

## Contenido de terceros

El observatorio muestra titulares y extractos breves con enlace a la fuente original. El contenido pertenece a cada medio.
