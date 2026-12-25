# Estado del módulo Finanzas

Última actualización: 2026-12-24 · Último issue cerrado: — (F0-14 en curso)

## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|

## En curso
- F0-14 (frontend, rama `feature/F0-14-toast-errores-idempotencia`): Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` global en mutaciones.

## Siguiente
- F0-15a / F0-15b / F0-15c

## Decisiones menores tomadas (no son DA)
- `mutations.retry = 0` es global para toda la app (15 `useMutation` reales en 7 composables; el issue decía 13; ninguna fija su propio `retry`). `queries.retry` sigue en `2`.
- `useIdempotencia.ejecutar`: misma promesa en concurrencia, relanza el error, libera `enCurso` en `finally`; regenera la clave tras éxito, al cambiar huella, con `reiniciar()` y solo ante `code === "CLAVE_IDEMPOTENCIA_REUTILIZADA"`.
- `useErrorApi.mostrarError` agrega `Ref: <requestId>` si status >= 500 o `code` es `null`; mensajes siempre como texto.
- Respaldo UUID con `crypto.getRandomValues` (UUID v4), nunca `Math.random`.
- Suite completa en verde con `retry: 0`: baseline 48 archivos / 623 tests → 52 archivos / 645 tests.

## Deuda o hallazgos para otro issue
- ESLint se agrega en un PR aparte (`chore/eslint-frontend`); mientras no esté fusionado, el gate muestra WARN 'No hay script lint'.
- develop no debe desplegarse a entornos con cobros reales antes de las imputaciones de la Fase 1 (ver ESTADO.md del backend).

## Comandos útiles verificados
- `pnpm exec vitest run <rutas>` · `pnpm test --run` · `pnpm build`
- `scripts/verificar-finanzas.sh --issue F0-14 --tests <rutas>`

## Notas de handoff (máx. 10 líneas)
- F0-14 deja el mecanismo listo; F0-15a/b/c migran vistas y envían `Idempotency-Key` (no a `/archivos/**`).
