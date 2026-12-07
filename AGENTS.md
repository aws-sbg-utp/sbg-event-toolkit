# SBG Event Toolkit

Aplicación para preparar, operar y presentar contenido en eventos del AWS Student Builder Group de la Universidad Tecnológica de Pereira. El principio de producto es «Poner datos y ya, que se muestre».

## Desarrollo

- Una aplicación estática con React, TypeScript estricto, Vite, Tailwind CSS y npm. Usa la versión de Node de `.nvmrc`, el npm declarado en `package.json` y `npm ci`.
- La entrada, la navegación y el catálogo viven en `src/app/`. Cada herramienta tiene su carpeta en `src/tools/`. Comparte piezas conforme aparezcan consumidores y evita dependencias entre herramientas.
- Mantén operación y presentación en rutas independientes. La proyección usa una ventana propia y el layout de escenario queda fuera de la estructura del operador.
- Usa recursos existentes de `public/assets/` y carga las fuentes IBM Plex localmente. Conserva los logotipos, variantes oficiales y avisos de licencia. No añadas Amazon Ember, fuentes ni recursos gráficos de procedencia incierta.
- Usa controles semánticos, nombres accesibles, foco visible y estados expresados con texto. Respeta WCAG 2.2 AA y la preferencia de movimiento reducido. Los futuros atajos deben preservar la interacción de los controles enfocados.

## Datos y medios

- Mantén archivos y datos de eventos en el navegador. Las herramientas deben poder arrancar y operar en memoria cuando no se pueda guardar.
- Utiliza únicamente claves propias bajo `sbg-event-toolkit:` y la base IndexedDB reservada `sbg-event-toolkit`. Valida versiones y datos recuperados. No uses `localStorage.clear()` ni borres datos de otras aplicaciones.
- Usa marcas de tiempo absolutas y milisegundos en los motores temporales. Redondea al mostrar el tiempo. Cancela temporizadores, suscripciones y animaciones al salir y revoca las Object URLs de archivos reemplazados o liberados.

## Validación y trabajo en Git

- Ejecuta `npm run lint`, `npm run format:check`, `npm run typecheck` y `npm run build`. Para cambios en Countdown, ejecuta `npm test` y la cobertura pertinente de `npm run test:e2e`. Usa perfiles aislados y consulta el [manual de operación y pruebas](docs/countdown.md).
- Inspecciona la rama, el índice y el árbol de trabajo antes de editar. Preserva el trabajo humano y consulta el [roadmap](docs/roadmap.md) antes de ampliar el alcance.
- El responsable humano controla staging, commits, ramas, merges, resets, limpieza, reescrituras, pushes, releases, despliegues e infraestructura. No realices esas operaciones ni cambies de rama sin autorización.

Consulta la [arquitectura](docs/architecture.md), el [sistema visual](docs/design-system.md) y la [guía de módulos](docs/module-blueprint.md) para las convenciones específicas.
