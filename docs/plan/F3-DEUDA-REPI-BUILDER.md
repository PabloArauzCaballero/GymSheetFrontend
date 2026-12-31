# F3 Repi te la arma: estado y deuda restante (vuelta 3, 2026-12-30)

## Cerrado en la vuelta 3
- **A01**: «Elegir plantilla» abre un selector (web `/routines/new/plantilla`, móvil `routines/new/plantilla`) con las
  3 recomendaciones de `GET /routines/recommended` (ruta añadida a `backend-route-policy.ts` con test). «Usar como base»
  copia la rutina (`POST /routines/:id/copy`) y abre su detalle, ya editable. Es una desviación del plan, que pedía
  hidratar el borrador: copiar reutiliza un endpoint existente y conserva la atribución. Sin recomendaciones ofrece «La armo yo».
- **A02**: el onboarding (web y móvil) pregunta, opcional, minutos por sesión, músculos de foco (máx. 3) y molestias
  (estas exigen el permiso de salud). Tras las preguntas de Repi se ofrece «Guardar en mi perfil» si el perfil no lo sabía.
  Lógica compartida en `packages/hooks` (`onboarding-extras.ts`, con tests).
- Re-enlace de rasgos: `yarn db:traits:relink` (idempotente) y aviso `exercise_traits.low_coverage` por debajo del 90 %.
- Paridad del pool: ambos repos comprueban el sha256 del pool (constante idéntica en cada test).
- `daysAvailable` pasa a 1-7 (lunes = 1), igual que el motor. Ningún cliente lo enviaba aún.
- Aviso de «Deshacer» con región `aria-live` siempre montada.
- «Descartar y armarla yo» queda como enlace de texto bajo la lista, no en la barra fija: decisión de diseño (la barra
  fija solo lleva las dos acciones frecuentes, Otra opción y Aceptar).

## Deuda
1. «Otra opción» descarta sin aviso las ediciones manuales de la propuesta.
2. «Guardar en mi perfil» no guarda `sport`, `daysAvailable` ni equipo del gimnasio.
3. El móvil no tiene infraestructura de pruebas de componentes (solo `node --test` de `.ts`): las pantallas de Repi,
   el selector y el onboarding móvil se cubren con type-check, lint y la lógica compartida en `hooks`.
4. Sin capturas ni prueba en dispositivo (ver informe).
