# Incorporar una herramienta

1. Crea `src/tools/<slug>/` al iniciar un flujo aprobado. Mantén la UI y la lógica específica juntas. Usa un nombre corto y estable.
2. Registra una entrada en el catálogo y una ruta de operador en `src/app/`. Indica con texto su disponibilidad y enlaza sólo a rutas operativas o fichas informativas identificadas como tales. Carga el módulo en diferido cuando su tamaño lo justifique.
3. Integra el layout de operación, el regreso al catálogo y los tokens existentes. Utiliza etiquetas y controles nativos. Implementa estados de error y vacío cuando existan datos o acciones en esos estados.
4. Si habrá proyección, crea una vista independiente bajo la convención `/present/<slug>/:sessionId`. Prueba el layout en Full HD y ventanas de proporciones distintas. Mantén el teclado, los formularios y los controles en su ámbito de operación.
5. Incorpora persistencia cuando el flujo la necesite. Respeta el prefijo y la base definidos en la arquitectura. Prueba denegación, cuota, datos inválidos y recuperación en memoria. Revoca archivos y limpia tareas al salir.
6. Verifica compilación, navegación por teclado, carga de recursos, recargas y fallos relevantes del dominio. Para lógica pura del reloj o del sorteo, añade Vitest cuando exista el primer comportamiento que necesite pruebas automatizadas.

El [mapa de arquitectura](architecture.md) define las rutas y la propiedad de los datos. El [sistema visual](design-system.md) define los tokens, la identidad y los criterios de accesibilidad. Actualiza el estado público y el [roadmap](roadmap.md) al habilitar la herramienta.
