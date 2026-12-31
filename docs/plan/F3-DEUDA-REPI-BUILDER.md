# F3 Repi te la arma: deuda declarada (2026-12-30)

Fuera de esta ola, con su causa y el siguiente paso:

1. **A02 (parcial): el onboarding no recoge los campos nuevos.** El backend ya acepta `sessionMinutes`, `limitations`
   (con consentimiento de salud), `focusMuscles`, `sport` y `daysAvailable` (0 = lunes, 6 = domingo; el motor usa 1-7).
   Ninguna pantalla de onboarding los envía todavía, por eso Repi los pregunta en cada rutina («No se guarda en tu perfil»).
   Siguiente paso: pasos opcionales con «Saltar» en onboarding móvil y web, y «Guardar en mi perfil» tras responder.
   Guardar el equipo del gimnasio en `onboarding.tsx:193` va con ese trabajo.
2. **A01 (parcial): «Elegir plantilla» solo enlaza al catálogo** (`/routines` en web, `/routines/explore` en móvil). Falta
   un selector de plantillas o pintar las 3 recomendaciones de `GET /routines/recommended`.
3. **Pool de producción.** `GET /exercises/engine-pool` devuelve vacío si el catálogo aún no tiene rasgos enlazados
   (el enlace se hace por nombre en cada arranque, idempotente). El cliente ya muestra el estado «Aún no podemos armarla»;
   falta un job que re-enlace cuando el catálogo llega después del arranque.
4. **Dos fuentes del pool** (`engine-pool.json` en backend y `packages/routine-engine/data`): sin comprobación cruzada
   entre repos. El de la app solo se usa en pruebas (`@gymsheet/routine-engine/test-pool`).
5. Citas científicas de las reglas: siguen marcadas «verificar» y no se muestran al usuario.
