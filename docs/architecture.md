# Arquitectura de la aplicación

SBG Event Toolkit es una aplicación estática de una sola página. React compone las vistas, TypeScript comprueba los tipos, Tailwind aplica el sistema visual y Vite genera el build. La ejecución se realiza en el navegador. La primera etapa carece de servicios remotos, autenticación, telemetría y sincronización entre dispositivos.

## Organización y rutas

- `src/main.tsx` inicia React y React Router.
- `src/app/` contiene el layout, el catálogo y el mapa de rutas. El catálogo describe disponibilidad y enlaza a fichas o herramientas reales.
- `src/tools/<herramienta>/` agrupa las vistas y la lógica de esa herramienta cuando se incorpora.
- `src/components/` y `src/styles/` contienen piezas compartidas que ya tienen consumidores.
- `public/assets/` conserva los recursos institucionales. Vite los copia al build. Los componentes resuelven sus URLs bajo la base de la aplicación.

Las rutas usan el fragmento mediante `HashRouter` y Vite compila con una base relativa. El servidor recibe la ruta al documento estático con independencia de la ruta interna. El catálogo vive en `/#/` y el operador de Countdown en `/#/tools/countdown`. Una URL interna desconocida ofrece un regreso a la página principal.

## Trabajo local y sin conexión

- **Aplicación local.** Se puede servir `dist/` desde el equipo del operador sin conexión a servicios externos.
- **Aplicación ya abierta.** Los recursos ya cargados y los datos que el navegador tenga accesibles pueden usarse al perder Internet. Un módulo diferido todavía requiere que sus archivos estén disponibles.
- **Inicio sin conexión.** La copia de `dist/` y un servidor local permiten arrancar aunque el equipo no tenga Internet. La URL de un sitio remoto en frío depende de la red. El build no instala un service worker.
- **Recuperación de datos.** Depende del origen, del perfil del navegador y de sus políticas de almacenamiento. En particular, cambiar el puerto de un servidor local cambia el origen.

## Propiedad de los datos

El catálogo no necesita almacenamiento. Stage Countdown usa estos recursos bajo el origen y el perfil del navegador:

| Medio                                   | Responsabilidad                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Memoria de la pestaña                   | Estado de sesión, referencias temporales, archivos nuevos y presets temporales cuando no se pueden guardar. La interfaz avisa de esta condición.                  |
| `localStorage`                          | Puntero opcional `sbg-event-toolkit:countdown:last-session`. Si falta, se intenta recuperar desde IndexedDB.                                                      |
| IndexedDB `sbg-event-toolkit` versión 1 | `countdownState` para configuraciones y checkpoints por sesión. `countdownPresets` para configuraciones nombradas. `countdownMedia` para blobs con identificador. |

La escritura del checkpoint y sus blobs nuevos es transaccional. Los presets incorporados viven en código. Un preset propio contiene configuración, sin el estado del reloj. La limpieza de medios comprueba las referencias de presets y sesiones vigentes dentro de una transacción. Si encuentra registros inválidos, conserva los medios. El módulo no reclama claves del prototipo anterior ni borra almacenamiento de otras aplicaciones.

## Motor, sesiones y recuperación

`timer.ts` calcula el estado mediante anclas absolutas sobre `performance.timeOrigin + performance.now()`. La UI muestrea la lectura y redondea sólo al mostrarla. La advertencia es una condición derivada de la cuenta activa. Un salto del hilo cruza directamente al valor actual o a la finalización. Los comandos, los cambios de configuración, los cambios de visibilidad y el muestreo cada 30 s durante una cuenta dejan checkpoints. En una ventana inactiva se renueva el checkpoint aproximadamente cada hora.

El operador incluye el identificador en su ruta de sesión. Al recuperar, se compara el avance monotónico con el avance del reloj de pared. Una diferencia mayor de cinco segundos o una referencia incoherente ofrece la última lectura en pausa. Las sesiones recientes se recuperan tras una acción explícita, con audio silenciado. La oferta de recuperar el reloj caduca a las 24 h cuando coinciden ambos relojes. Vista previa y presentación conservan el formato con horas una vez alcanzado ese rango, incluido el redondeo del último segundo hacia una hora. El navegador controla la permanencia real de los datos.

## Operación, presentación y medios

`/#/tools/countdown` abre el operador. `/#/present/countdown/:sessionId` abre la audiencia fuera del layout de la aplicación. Las dos superficies comparten `StageScene`. La escena mantiene 16:9 y agrega márgenes cuando el tamaño de la ventana lo requiere. El ticker es opcional y se muestra como texto estático. La tecla **F** solicita o sale de pantalla completa cuando el navegador lo permite.

El operador es la autoridad. Cada sesión usa un BroadcastChannel distinto, con mensajes de presencia e instantáneas completas versionadas y con revisión. El tiempo visible se deriva localmente, sin enviar un mensaje por segundo. La presencia vence después de 20 s sin pulsos en una presentación visible y de 90 s si está oculta, más el intervalo de comprobación de 5 s mientras el navegador lo ejecuta. Un cierre con despedida se refleja antes. Una presentación desconectada mantiene la última instantánea y avanza desde ella si tiene una cuenta activa. Si recarga sin operador, espera una nueva instantánea. Un Web Lock permite reclamar una sesión existente sin competir con un operador activo. Si no se puede obtener, se abre una sesión nueva con la misma configuración.

Los logos PNG, JPEG y WebP se validan y decodifican antes de reemplazar el recurso anterior. Se admiten dos puestos, 2 MiB y 2048 × 2048 px por logo. La presentación abre los blobs guardados por ID y pide los logos en memoria al operador si hace falta. El audio MP3 o WAV compatible con el navegador se reproduce sólo en el operador. Los Object URLs se revocan cuando dejan de usarse. Presets y medios permanecen en el equipo del operador.

BroadcastChannel requiere ventanas compatibles del mismo origen y perfil. Para OBS, la referencia de V1 es capturar la ventana de presentación abierta en el navegador. El audio de la ventana del operador requiere una mezcla o una opción de captura compatible. Consulta el [manual de operación y pruebas](countdown.md) para la matriz automatizada y el ensayo audiovisual pendiente.
