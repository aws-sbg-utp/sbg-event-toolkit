# Stage Countdown en un evento

## Antes de salir al aire

1. En el equipo que operará el evento, usa Node 24.23.0 y npm 11.21.3. Ejecuta `npm ci`, `npm run build` y `npm run preview -- --port 4173 --strictPort`. Abre el catálogo en el navegador. Para conservar tus datos entre eventos, mantén el mismo navegador, perfil y origen, incluido el puerto. Si necesitas arrancar sin Internet, conserva una copia de `dist/` servida por HTTP en ese equipo.
2. Abre **Stage Countdown**. Elige Inicio de evento, Descanso, Ponencia, Workshop o Cronómetro, o guarda tu configuración en **Presets**. Revisa horas, minutos, segundos, umbral de aviso y mensajes. El ticker es opcional y presenta texto estático. Completo muestra la composición institucional. Esencial amplía el reloj y simplifica el contenido.
3. Desde **Medios** carga hasta dos logos PNG, JPEG o WebP. Cada logo admite hasta 2 MiB y 2048 × 2048 px. Prueba el soporte claro u oscuro si cuesta distinguirlo. Para audio, selecciona un MP3 o WAV PCM compatible de hasta 25 MiB y comprueba reproducción, volumen y bucle. **Vincular al reloj** reproduce con inicio o reanudación, pausa con el reloj y detiene al finalizar o reiniciar.
4. Pulsa **Abrir presentación**. Espera a que el operador indique **Presentación conectada**. Comparte o proyecta esa ventana. Pulsa **F** en ella para solicitar pantalla completa. Conserva la ventana del operador para manejar el tiempo y editar el contenido.
5. Si vas a usar sonido, pide a alguien que escuche desde otro equipo y confirma que recibe una sola fuente de audio. Ensaya un aviso, una pausa y una finalización antes de poner la sesión en directo.

## Durante el evento

Usa **Iniciar**, **Pausar**, **Reanudar** y **Reiniciar** en el operador. En una cuenta regresiva activa o pausada puedes añadir o restar un minuto. En el cronómetro pausado, **Finalizar** conserva la lectura. Reiniciar una sesión iniciada pide confirmación. Aplica otro preset o cambia el modo después de reiniciar. Restaurar la configuración inicial conserva los presets que hayas guardado.

Si cierras la presentación, vuelve a abrirla desde el operador. Después de un cierre abrupto, el indicador puede tardar en actualizarse hasta vencer la presencia reciente. Si el operador se recarga, elige **Recuperar sesión** o **Empezar de cero**. La recuperación acepta checkpoints recientes y usa el último valor registrado en pausa si los relojes no concuerdan. El audio requiere una nueva acción del operador. Si la presentación sigue abierta y pierde al operador, conserva la última instantánea disponible. Si se recarga sin operador, espera una nueva instantánea.

Si aparece **Cambios sólo en esta sesión**, mantén abierta la ventana del operador y conserva los archivos originales. El reloj funciona en memoria, pero una recarga puede perder cambios y archivos sin guardar. IndexedDB y la recuperación dependen del navegador y el perfil. Un perfil privado, un cambio de origen o la limpieza de datos del navegador pueden dejar esos datos inaccesibles.

## Captura de audio

La ventana de presentación es silenciosa. Compartir sólo su pestaña o capturar sólo la imagen de su ventana transmite el reloj. El sonido de Countdown está en la ventana del operador. Si tu plataforma y sistema lo permiten, habilita la captura de audio del sistema o mezcla el audio del navegador por separado. En OBS, el flujo de referencia es **captura de ventana** para la escena y una fuente de audio ensayada en el equipo. Una fuente de navegador de OBS puede usar un perfil distinto e impedir BroadcastChannel. Las opciones cambian según plataforma y sistema operativo. [Google Meet](https://support.google.com/meet/answer/9308856) · [Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060596) · [OBS](https://obsproject.com/kb/application-audio-capture-guide)

## Validación para colaboradores

Ejecuta `npm test` para el motor y los modelos. Instala los motores una vez con `npx playwright install chromium firefox webkit` y ejecuta `npm run test:e2e`. La suite compila y abre el build bajo un subdirectorio en un servidor local. Chromium ejecuta el conjunto completo. Firefox y WebKit ejecutan navegación, sincronización básica, persistencia, teclado y validación de campos. Para aislar Chromium, ejecuta `npm run test:e2e -- --project=chromium`. La suite admite los ejecutables alternativos `SBG_E2E_CHROMIUM_EXECUTABLE`, `SBG_E2E_FIREFOX_EXECUTABLE` y `SBG_E2E_WEBKIT_EXECUTABLE`. Si se trata de una compilación de navegador con un protocolo específico de Playwright, debe ser compatible con la versión instalada.

Las pruebas usan perfiles nuevos. Los fixtures de imagen son rectángulos sintéticos y el MP3 es silencio codificado para la prueba, todos fuera de los assets institucionales. Los WAV se construyen en memoria. Las operaciones destructivas están limitadas al almacenamiento del origen de prueba. Los resultados y trazas por defecto están en `test-results/`, ignorado por Git. WebKit de Playwright cubre el motor y deja pendiente la prueba de Safari en un dispositivo real.

Las pruebas de anclas, aviso, horas y expiración de presencia usan tiempos controlados. La prueba de pérdida de red también ejecuta una cuenta breve en tiempo real. La suspensión física, el audio que recibe un asistente y el resultado del proyector requieren el ensayo en el equipo del evento.
