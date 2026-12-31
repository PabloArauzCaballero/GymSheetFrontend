# ADR-0004: bandeja de chat paginada con "Ver más" y deuda de F6

Estado: aceptada (2026-12-30). Frente F6, hallazgos M01, M04, M05.

## Decisión

- La bandeja principal móvil usa `useInfiniteQuery` sobre `GET /me/conversations?limit=` con botón "Ver más",
  en lugar de virtualizar con `FlatList`. La página es de 30 filas y el servidor corta antes de los lookups por fila,
  así que el coste es el tamaño de página; una bandeja típica no pasa de unas pocas páginas.
- El botón evita saltos de scroll al parchear filas en caché (mensajes entrantes) y no exige recalcular alturas
  variables (fila con vista previa, insignias, estados).
- Se revisará la virtualización si una bandeja real supera ~300 filas cargadas.

## Deuda declarada (no hecha en F6)

1. Miniaturas de vídeo/imagen de chat al subir (patrón de historias): el vídeo del chat se muestra como ficha sin póster.
2. `GET /me/conversations/:id`: la cabecera de un hilo abierto sin caché (notificación) pide la lista completa.
3. Aplanar presencia y `touchLastSeen` en el gateway; mover `ensureSystemConversations` al login/registro.
4. Medición antes/después con `EXPLAIN (ANALYZE)`: requiere Postgres local.
