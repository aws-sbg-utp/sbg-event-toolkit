# Arquitectura de la aplicación

SBG Event Toolkit es una aplicación estática de una sola página. React compone las vistas, TypeScript comprueba los tipos, Tailwind aplica el sistema visual y Vite genera el build. La ejecución se realiza en el navegador. La primera etapa carece de servicios remotos, autenticación, telemetría y sincronización entre dispositivos.

## Organización y rutas

- `src/main.tsx` inicia React y React Router.
- `src/app/` contiene el layout, el catálogo y el mapa de rutas. El catálogo describe disponibilidad y enlaza a fichas o herramientas reales.
- `src/tools/<herramienta>/` agrupa las vistas y la lógica de esa herramienta cuando se incorpora.
- `src/components/` y `src/styles/` contienen piezas compartidas que ya tienen consumidores.
- `public/assets/` conserva los recursos institucionales. Vite los copia al build. Los componentes resuelven sus URLs bajo la base de la aplicación.

Las rutas usan el fragmento mediante `HashRouter` y Vite compila con una base relativa. El servidor recibe la ruta al documento estático con independencia de la ruta interna. El catálogo vive en `/#/` y la ficha informativa en `/#/tools/countdown`. Una URL interna desconocida ofrece un regreso a la página principal.

## Trabajo local y sin conexión

- **Aplicación local.** Se puede servir `dist/` desde el equipo del operador sin conexión a servicios externos.
- **Aplicación ya abierta.** Los recursos ya cargados y los datos que el navegador tenga accesibles pueden usarse al perder Internet. Un módulo diferido todavía requiere que sus archivos estén disponibles.
- **Inicio sin conexión.** La copia de `dist/` y un servidor local permiten arrancar aunque el equipo no tenga Internet. La URL de un sitio remoto en frío depende de la red. El build no instala un service worker.
- **Recuperación de datos.** Depende del origen, del perfil del navegador y de sus políticas de almacenamiento. En particular, cambiar el puerto de un servidor local cambia el origen.

## Propiedad de los datos

El catálogo y la ficha se sirven sin almacenar datos. Las convenciones para la primera herramienta son:

| Medio                 | Responsabilidad                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Memoria de la pestaña | Estado inmediato y modo temporal si falla la persistencia.                                                                                                                |
| `localStorage`        | JSON pequeño. Claves como `sbg-event-toolkit:app:preferences` o `sbg-event-toolkit:countdown:preferences`, con `version` y datos validados al leer.                       |
| IndexedDB             | Base reservada `sbg-event-toolkit` para presets personalizados y medios que deban conservarse. Usar la API nativa y abrir los stores que la primera herramienta necesite. |

Validar tipos, rangos y versión al cargar. Ante datos inválidos, usar valores predeterminados. Ante denegación, cuota agotada o transacción fallida, continuar en memoria e informar que el cambio no se guardó. Mantener los presets incorporados como datos versionados del módulo y validar cualquier JSON importado antes de aplicar sus valores.

El futuro restablecimiento puede enumerar claves propias y limpiar los stores o la base del toolkit según el alcance autorizado. Debe preservar claves ajenas, cookies, assets y presets incluidos. No usar `localStorage.clear()` ni reclamar las claves planas del prototipo. La confirmación y la coordinación con otras ventanas se definirán en la fase de restablecimiento.

## Operación y presentación

`/#/tools/<herramienta>` será la vista de operador con configuración y vista previa. `/#/present/<herramienta>/:sessionId` se reserva para una ventana de audiencia sin el layout del operador. La pantalla completa será una acción del usuario. El contenido debe caber en 16:9 y adaptarse a ventanas de otras proporciones.

Para Countdown se evaluará `BroadcastChannel` entre ventanas compatibles del mismo origen y partición. El operador posee la sesión. Una nueva proyección solicita una instantánea. Las actualizaciones llevan una revisión y se delimitan por la herramienta y el identificador de sesión con el nombre `sbg-event-toolkit:<herramienta>:<sessionId>`. Cada ventana cierra su canal al desmontar. La proyección usa un estado de espera si aún no tiene una instantánea válida, y conserva la última válida si pierde contacto. La política de recuperación del operador se validará con el reloj real. Una fuente de navegador de OBS con perfil separado podría no compartir el canal. La referencia inicial es capturar una ventana ya abierta en el navegador.

El reloj futuro almacenará el vencimiento y la pausa en milisegundos. La presentación redondeará al mostrar los segundos. Los archivos elegidos por el usuario seguirán en el dispositivo y las Object URLs se revocarán al reemplazarlos o liberarlos.
