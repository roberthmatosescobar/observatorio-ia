# Consolidación de Pulso IA

## Diagnóstico

| Antes | Diseño integrado |
| --- | --- |
| `app.js` elegía entre su tabla, un conjunto de rutas de tablero y un objeto de otro módulo. | `app.js` registra las páginas y sus títulos. `router.js` interpreta los enlaces antiguos y preserva la consulta. |
| `pulso.js` sustituía Lecturas y añadía Semana a `window.ObservatorioEtapa`. | Los módulos exportan vistas y datos. La biblioteca incorpora las referencias desde su propia función. |
| Dos entradas para Noticias, Semana e Ideas. | Noticias reúne la selección y los filtros, Semana mantiene el borrador y la presentación, y Mis ideas reúne los guardados y los apuntes sin alterar las claves históricas. |
| Dos hojas de estilos, cargadas en un orden fijo. | `assets/styles.css` contiene los estilos de la interfaz y los dos modos. El service worker actualiza en conjunto los recursos. |
| Persistencia y zona de Lima repetidas entre procesos. | `scripts/comunes.py` concentra la lectura, la escritura atómica y la configuración compartida. Los cuatro procesos conservan su propósito. |

## Código retirado

- `assets/dashboard.css` como recurso independiente. Sus estilos se incorporaron a la hoja principal.
- La portada del tablero que quedaba desplazada por la portada ejecutiva, el índice interno alternativo de Explorar y los registros de rutas mutables.
- Las rutas antiguas dejaron de definir vistas propias y se preservan como alias. La edición completa y las herramientas para preparar el comentario semanal siguen accesibles por consulta.

## Verificación

`tools/probar-pulso.mjs` simula la transición al lunes 7 de diciembre de 2026 con y sin aprobación. `tools/auditar-web.mjs` recorre las vistas canónicas, variantes principales y alias con Chromium en escritorio y con emulación de iPhone, en claro y oscuro. Registra errores de JavaScript, desbordes y reglas WCAG detectables por axe, y guarda las capturas. La emulación no equivale a una prueba del iPhone físico.

