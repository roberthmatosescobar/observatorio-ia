# Pulso IA · Executive Intelligence

> **Archivado el 5 de diciembre de 2026.** Pulso IA dejó de actualizarse el 4 de diciembre de 2026 y el sitio público solo muestra una nota de cierre. La última versión activa está en la etiqueta `archivo-final`.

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

## Mantenimiento

La [guía de decisiones](docs/CRITERIOS.md) fija los criterios editoriales, las métricas y las condiciones de publicación. El [diagnóstico de consolidación](docs/CONSOLIDACION.md) describe la estructura del sitio y las compatibilidades.

| Responsable | Datos o interfaz que produce | Consumidor |
| --- | --- | --- |
| `scripts/collect.py` y `scripts/enlaces.py` | `data/latest.json`, `week.json`, `status.json` y archivo mensual | Portada, Noticias, Semana, Archivo, Búsqueda y Cómo funciona |
| `scripts/insights.py` | Temas, tendencias e indicadores en `data/`, `feed.xml` y `boletin.xml` | Temas, Tendencias, Informe, Briefing y lectores RSS |
| `scripts/traducir.py` | `data/traducciones.json` con títulos y extractos traducidos | Listas y fichas |
| `scripts/pulso-editorial.mjs` | `data/pulso-editorial.json`, borrador y registro de la aprobación | Portada, Pulso semanal y lanzamientos |
| `scripts/alertas.py` | Registro de envíos aceptados y mensajes ntfy | Alertas del celular |

Para aprobar una edición, Roberth comenta en el issue semanal con `APROBAR AAAA-MM-DD` y una fila por nota con `Área | id | Qué revisar | Acción propuesta`. La fecha es la del lunes de la edición. La Action verifica el propietario, la fecha y que el identificador se encuentre en el borrador. Hasta entonces la web presenta la selección automática vigente.

Para dar de alta o retirar una fuente, modifica su entrada en `config/sources.json`. Valida el formato y la procedencia con el flujo **Probar fuentes**. Si el medio tiene un índice permitido para recuperar enlaces, configúralo en `config/indices-medios.json`. El filtro por dominio de `config/medios-generales.json` solo se aplica a las tres consultas generales que declara ese archivo. Consulta la [auditoría de fuentes](tools/auditoria-fuentes-etapa-2.md).
