# Sistema visual

La identidad procede del AWS SBG UTP. La aplicación usa el chip institucional, IBM Plex y la iconografía pixelada existente. La interfaz de trabajo favorece la lectura rápida mediante superficies planas, una jerarquía breve y estados expresados con palabras.

## Tokens

Los tokens de implementación están en [app.css](../src/styles/app.css) y se exponen a Tailwind mediante `@theme`. Los valores principales provienen del kit y del [CSS público del sitio institucional](https://awsutp.cloud/assets/index-B61EHsqx.css).

| Función                                      | Valor                                                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Fondo de operación                           | `#161D26`                                                                                                 |
| Superficie de tarjetas                       | `#202734`                                                                                                 |
| Texto principal y secundario                 | `#FFFFFF` y `#C5C7CD`                                                                                     |
| Acento y foco                                | `#AD5CFF`                                                                                                 |
| Acento sobre superficie oscura               | Mezcla del morado con blanco para etiquetas                                                               |
| Borde de control cuando identifica el límite | `#8A8C93`                                                                                                 |
| Fondo base de presentación                   | `#000000`                                                                                                 |
| Radios                                       | 8 px en controles y 14 px en tarjetas                                                                     |
| Espaciado y adaptación                       | Escala de 4 px. Catálogo de una columna, dos desde 40 rem y tres desde 64 rem. Contenido de hasta 72 rem. |

El fondo de hover deriva del morado y blanco. Los separadores sutiles son decorativos. Para estados de disponibilidad, éxito y error, la palabra y el contexto deben comunicar la información. Definir colores de feedback al incorporar un flujo que los necesite.

## Tipografía y jerarquía

Usar IBM Plex Sans Variable 400–700 en cabeceras, navegación, textos y futuros formularios. Usar IBM Plex Mono 400/500 en etiquetas técnicas y lecturas. Aplicar `font-variant-numeric: tabular-nums` a relojes y datos dinámicos. Las fuentes se cargan localmente en WOFF2 con `font-display: swap` y respaldo de sistema.

## Operación, presentación y accesibilidad

La cabecera de operación es compacta. El catálogo destaca la acción disponible. La ficha informativa incluye un regreso visible. A medida que lleguen formularios, los nombres y la validación se mostrarán junto a sus campos. La pantalla de audiencia se compone con mayor escala, márgenes seguros, ningún control del operador y tipografía que se ajuste a su ventana.

Verificar la interacción en teclado y tacto, el foco visible, la jerarquía semántica, el zoom al 200 % y el contraste con WCAG 2.2 AA como referencia. Repetir estados con texto, conservar los nombres accesibles y respetar `prefers-reduced-motion`. Limitar las transiciones a cambios de estado y evitar el movimiento permanente en las vistas de trabajo.

## Recursos y licencias

- El catálogo usa el chip morado y los iconos originales `clock-purple.svg`, `trophy-purple.svg` y `speaker-purple.svg`. Los gráficos institucionales, iconos sociales, ilustración y variantes de AWS se conservan en [public/assets](../public/assets). El artefacto estático los incluye aunque las vistas utilicen sólo una parte.
- [IBM Plex](https://github.com/IBM/plex) identifica la familia y su licencia SIL OFL 1.1. El Sans Variable local informa versión interna 3.000 y copyright IBM 2019. Mono Regular y Medium informan versión interna 2.005. Ambos avisos locales conservan el copyright 2017 y el nombre reservado Plex. La correspondencia exacta de los binarios con releases upstream queda por confirmar.
- MIT cubre el código propio. Las marcas y gráficos conservan las condiciones de sus titulares. Documentar la procedencia y confirmar los términos aplicables al material distribuido al preparar una publicación. Usar la referencia oficial para [las marcas de AWS](https://aws.amazon.com/trademark-guidelines/).
