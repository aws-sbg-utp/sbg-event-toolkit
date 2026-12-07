# SBG Event Toolkit

Herramientas del AWS Student Builder Group de la Universidad Tecnológica de Pereira para preparar y presentar contenido durante eventos tecnológicos. **Poner datos y ya, que se muestre.**

## Estado actual

La aplicación ofrece un catálogo y una ficha informativa para Stage Countdown. El reloj operativo será el siguiente desarrollo. Swag Roulette y Stage Display figuran como herramientas planificadas.

## Desarrollo

Requiere Node.js 24.23.0 LTS y npm 11.21.3 como versiones de referencia. Si usas nvm, ejecuta `nvm use` desde la raíz. La aplicación usa React, TypeScript, Vite, Tailwind CSS y React Router.

```bash
npm ci
npm run dev
```

Abre la URL que indica Vite. La aplicación se sirve por HTTP.

| Comando                | Uso                                                      |
| ---------------------- | -------------------------------------------------------- |
| `npm run lint`         | Corrección, React, hooks y accesibilidad JSX con Oxlint. |
| `npm run format:check` | Comprobar formato de código y documentación con Oxfmt.   |
| `npm run format`       | Aplicar el formato en los archivos incluidos.            |
| `npm run typecheck`    | Comprobar tipos sin emitir JavaScript.                   |
| `npm run build`        | Generar el sitio estático en `dist/`.                    |
| `npm run preview`      | Revisar el último build por HTTP local.                  |

Puedes servir `dist/` mediante cualquier servidor estático, también desde un subdirectorio. Para arrancar sin Internet, conserva una copia del build y sírvela localmente. Un primer acceso a un alojamiento remoto requiere conectividad.

## Guías del proyecto

- [Arquitectura](docs/architecture.md) para rutas, datos locales y vistas de operador y audiencia.
- [Sistema visual](docs/design-system.md) para identidad, accesibilidad y recursos.
- [Incorporación de herramientas](docs/module-blueprint.md) para añadir un módulo.
- [Roadmap](docs/roadmap.md) para el orden y alcance de los desarrollos.
- [Reglas de trabajo](AGENTS.md) para contribuciones asistidas.

## Licencias

El código propio se publica bajo [MIT](LICENSE). IBM Plex se distribuye con SIL OFL 1.1. Los avisos se conservan junto a [Plex Sans](public/assets/fonts/ibm-plex-sans/OFL.txt) y [Plex Mono](public/assets/fonts/ibm-plex-mono/OFL.txt). Para procedencia y uso de marcas y gráficos, consulta el [sistema visual](docs/design-system.md#recursos-y-licencias).
