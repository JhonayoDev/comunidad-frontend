# Estado del módulo Finanzas

Última actualización: 2026-12-27 · Último issue cerrado: — (F0-15c PR #71 en revisión)

## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|
| F0-14 | frontend | #65 | Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` en mutaciones; ESLint en #67. |
| F0-15a | frontend | #69 | `utils/moneda.js`, `MoneyText`/`MoneyInput` y `config` opcional en escrituras de `finanzasService`. |
| F0-15b | frontend | #70 | Gastos/Cuentas/Categorías/Plantillas con `MoneyText`/`MoneyInput`, `useErrorApi`, estados `REGISTRADO`/`ANULADO`, idempotencia solo en crear/anular gasto y tests de vista. |
| F0-15c | frontend | #71 | Dashboard/Ledger/Gastos Comunes/Cargos Adicionales/Pagos con `MoneyText`/`MoneyInput`/`formatearPorcentaje`, `useErrorApi` e `Idempotency-Key` solo en las 4 acciones; tests de vista. |

## En curso
- F0-15c (frontend, rama `feature/F0-15c-vistas-finanzas-restantes`, PR #71) en revisión.

## Siguiente
- — (serie F0-15 cerrada en frontend; pendientes de Fase 1 según ESTADO del backend).

## Decisiones menores tomadas (no son DA)
- `mutations.retry = 0` global; `queries.retry` sigue en `2`.
- `useIdempotencia.ejecutar`: misma promesa en concurrencia, libera `enCurso` en `finally`, regenera la clave tras éxito, al cambiar huella, con `reiniciar()` y solo ante `code === "CLAVE_IDEMPOTENCIA_REUTILIZADA"`.
- `useErrorApi.mostrarError` agrega `Ref: <requestId>` si status >= 500 o `code` es `null`; respaldo UUID con `crypto.getRandomValues`.
- Decisión 7 acotada: en F0-15a `src/components/finanzas/` no usa `toLocaleString`/`Intl.NumberFormat`; toda la lógica `Intl` vive en `src/utils/moneda.js`.
- Deuda preexistente cerrada en F0-15c: `rg -n "toLocaleString|Intl\.NumberFormat" src/views/finanzas` queda vacío; las 5 vistas tampoco usan `<InputNumber>`, `console.error` ni `toFixed`.
- `MoneyInput` no expone prop `inputmode`: se delega al `InputNumber` de PrimeVue (renderiza teclado numérico por defecto); sí expone `min`, `max`, `disabled`, `placeholder`, `inputId`, `ariaLabel` e `invalid`.
- Tamaño F0-15a: ~569 líneas netas (~128 de producción; el resto son tests). El tope de ~400 líneas se mide sobre código de producción, misma regla que F0-14 (ver `REGLAS_FRONTEND.md`).
- F0-15b: rama feature creada desde `origin/develop` porque `develop` local tenía 1 commit sin publicar (`ea4d34c`, `docs/finanzas/REGLAS_FRONTEND.md`) fuera de la allowlist; no se incluyó en el PR.
- F0-15c: tests de Cargos Adicionales y Pagos mockean `@/composables/useUnidades` (usa `useQuery` y `_helpers.js` no monta `VueQueryPlugin`) además de `finanzasService`; `useIdempotencia` usa huella del formulario/selección y `comprobanteUrl` quedó intacto.
- Baseline F0-15a: 52 archivos / 645 tests → tras F0-15a: 56 archivos / 691 tests → tras F0-15b: 60 archivos / 720 tests → tras F0-15c: 65 archivos / 739 tests.

## Deuda o hallazgos para otro issue
- `develop` no debe desplegarse a entornos con cobros reales antes de las imputaciones de la Fase 1 (ver ESTADO.md del backend).

## Comandos útiles verificados
- `pnpm exec vitest run <rutas>` · `pnpm test --run` · `pnpm build` · `pnpm lint` · `pnpm verificar:estandar`
- `scripts/verificar-finanzas.sh --issue F0-15a --tests src/utils/__tests__/moneda.test.js,src/components/finanzas/__tests__,src/services/__tests__/finanzasService.test.js`

## Notas de handoff (máx. 10 líneas)
- F0-15c en revisión (PR contra `develop`); `scripts/verificar-finanzas.sh --issue F0-15c --tests ...` en PASS, 19 tests nuevos, `pnpm build` OK.
- Tests de vista: `FinanzasDashboardView`, `LedgerView`, `GastosComunesView`, `CargosAdicionalesView`, `PagosView` en `src/views/finanzas/__tests__/`.
