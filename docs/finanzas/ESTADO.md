# Estado del módulo Finanzas

Última actualización: 2026-12-25 · Último issue cerrado: — (F0-15a en curso)

## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|
| F0-14 | frontend | #65 | Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` en mutaciones; ESLint en #67. |

## En curso
- F0-15a (frontend, rama `feature/F0-15a-moneda-clp`): `src/utils/moneda.js`, `MoneyText`/`MoneyInput` y `config` opcional en las 14 escrituras de `finanzasService`; `pagarCuota` eliminada. Sin vistas (van en F0-15b/c).

## Siguiente
- F0-15b (4 vistas) / F0-15c (5 vistas): migrar vistas a `MoneyText`/`MoneyInput` y enviar `Idempotency-Key`.

## Decisiones menores tomadas (no son DA)
- `mutations.retry = 0` global; `queries.retry` sigue en `2`.
- `useIdempotencia.ejecutar`: misma promesa en concurrencia, libera `enCurso` en `finally`, regenera la clave tras éxito, al cambiar huella, con `reiniciar()` y solo ante `code === "CLAVE_IDEMPOTENCIA_REUTILIZADA"`.
- `useErrorApi.mostrarError` agrega `Ref: <requestId>` si status >= 500 o `code` es `null`; respaldo UUID con `crypto.getRandomValues`.
- Decisión 7 acotada: en F0-15a `src/components/finanzas/` no usa `toLocaleString`/`Intl.NumberFormat`; toda la lógica `Intl` vive en `src/utils/moneda.js`.
- Deuda preexistente fuera de alcance: 13 coincidencias de `toLocaleString`/`Intl.NumberFormat` en `src/views/finanzas` (8 vistas: 3 en F0-15b y 5 en F0-15c; `CategoriasView` de F0-15b no tiene coincidencias). Verificación final de la serie que debe quedar vacía al cerrar F0-15c: `rg -n "toLocaleString|Intl\.NumberFormat" src/views/finanzas`.
- `MoneyInput` no expone prop `inputmode`: se delega al `InputNumber` de PrimeVue (renderiza teclado numérico por defecto); sí expone `min`, `max`, `disabled`, `placeholder`, `inputId`, `ariaLabel` e `invalid`.
- Tamaño F0-15a: ~569 líneas netas (~128 de producción; el resto son tests). El tope de ~400 líneas se mide sobre código de producción, misma regla que F0-14 (ver `REGLAS_FRONTEND.md`).
- Baseline F0-15a: 52 archivos / 645 tests → tras F0-15a: 56 archivos / 691 tests.

## Deuda o hallazgos para otro issue
- `develop` no debe desplegarse a entornos con cobros reales antes de las imputaciones de la Fase 1 (ver ESTADO.md del backend).

## Comandos útiles verificados
- `pnpm exec vitest run <rutas>` · `pnpm test --run` · `pnpm build` · `pnpm lint` · `pnpm verificar:estandar`
- `scripts/verificar-finanzas.sh --issue F0-15a --tests src/utils/__tests__/moneda.test.js,src/components/finanzas/__tests__,src/services/__tests__/finanzasService.test.js`

## Notas de handoff (máx. 10 líneas)
- F0-15b/c: usar `MoneyText`/`MoneyInput` en las vistas, enviar `Idempotency-Key` vía `config` en las escrituras (no a `/archivos/**`) y limpiar las 13 coincidencias de `src/views/finanzas` hasta que el `rg` final quede vacío.
