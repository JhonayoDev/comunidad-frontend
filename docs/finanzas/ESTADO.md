# Estado del módulo Finanzas

Última actualización: 2026-12-27 · Último issue cerrado: — (F0-15c PR #71 mergeado; F0-15d en revisión)

## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|
| F0-14 | frontend | #65 | Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` en mutaciones; ESLint en #67. |
| F0-15a | frontend | #69 | `utils/moneda.js`, `MoneyText`/`MoneyInput` y `config` opcional en escrituras de `finanzasService`. |
| F0-15b | frontend | #70 | Gastos/Cuentas/Categorías/Plantillas con `MoneyText`/`MoneyInput`, `useErrorApi`, estados `REGISTRADO`/`ANULADO`, idempotencia solo en crear/anular gasto y tests de vista. |
| F0-15c | frontend | #71 | Dashboard/Ledger/Gastos Comunes/Cargos Adicionales/Pagos con `MoneyText`/`MoneyInput`/`formatearPorcentaje`, `useErrorApi` e `Idempotency-Key` solo en las 4 acciones; tests de vista. |
| F0-15d | frontend | #73 | 7 vistas bloquean cierre/Cancelar y reenvío en vuelo; `reiniciar()` no-op en vuelo; toasts de error `life: 8000`; tests (a)-(d). |

## En curso
- F0-15d (frontend, rama `feature/F0-15d-envio-en-vuelo`, PR #73) en revisión.

## Siguiente
- F0-16c (#78) primero; luego F0-16b (#63, **depende de F0-16c**: `seleccionarCondominio` devuelve la promesa de `auth.asegurarPermisos(id)`, no una espera propia) y F0-16d (#77, depende de F0-16c; 9 rutas con `meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso }`).

## Decisiones menores tomadas (no son DA)
- `mutations.retry = 0` global; `queries.retry` sigue en `2`.
- `useIdempotencia`: `reiniciar()` no-op mientras `enCurso`; `ejecutar` conserva misma promesa en concurrencia, libera en `finally` y regenera clave tras éxito/cambio de huella/`CLAVE_IDEMPOTENCIA_REUTILIZADA`.
- `useErrorApi.mostrarError`: toast de error con `life: 8000`; agrega `Ref: <requestId>` si status >= 500 o `code` es `null`; respaldo UUID con `crypto.getRandomValues`.
- Decisión 7 acotada: en F0-15a `src/components/finanzas/` no usa `toLocaleString`/`Intl.NumberFormat`; toda la lógica `Intl` vive en `src/utils/moneda.js`.
- Deuda preexistente cerrada en F0-15c: `rg -n "toLocaleString|Intl\.NumberFormat" src/views/finanzas` vacío; las 5 vistas tampoco usan `<InputNumber>`, `console.error` ni `toFixed`.
- `MoneyInput` no expone prop `inputmode`: se delega al `InputNumber` de PrimeVue; sí expone `min`, `max`, `disabled`, `placeholder`, `inputId`, `ariaLabel` e `invalid`.
- Tamaño F0-15a: ~569 líneas netas (~128 producción); tope ~400 sobre producción (ver `REGLAS_FRONTEND.md`). Baseline: 52/645 → F0-15a: 56/691 → F0-15b: 60/720 → F0-15c: 65/739 → F0-15d: 65/760 tests.
- F0-15b: rama feature creada desde `origin/develop` porque `develop` local tenía 1 commit sin publicar fuera de allowlist.
- F0-15d: las 4 vistas con idempotencia conservan el formulario fallido al reabrir; huellas de fecha normalizadas a `YYYY-MM-DD` para no regenerar clave por milisegundos.

## Deuda o hallazgos para otro issue
- Guard del router (`src/router/index.js:649-683`) debe reutilizar `cumplePermisoRuta` (`src/utils/permisosRuta.js`) en un issue posterior (F0-16a no lo modifica).
- Despliegue: solo frontend; `develop` no debe desplegarse a entornos con cobros reales antes de las imputaciones de la Fase 1 (ver ESTADO.md del backend).

## Comandos útiles verificados
- `pnpm exec vitest run <rutas>` · `pnpm test --run` · `pnpm build` · `pnpm lint` · `pnpm verificar:estandar`
- `scripts/verificar-finanzas.sh --issue F0-15d --tests src/composables/__tests__/useIdempotencia.test.js,src/composables/__tests__/useErrorApi.test.js,src/views/finanzas/__tests__`

## Notas de handoff (máx. 10 líneas)
- F0-16a: `cumplePermisoRuta` en `src/utils/permisosRuta.js` usado por `puedeAcceder`; guard del router sin tocar (deuda arriba); `verificar-finanzas.sh` PASS, `pnpm build` OK; tests de vista en `src/views/finanzas/__tests__/`.
- Issues F0-16 subidos al Project: #63 (F0-16b, cuerpo actualizado), #78 (F0-16c), #77 (F0-16d). Orden: F0-16c → F0-16b / F0-16d. Cambio de F0-16b documentado en el issue y en «Siguiente».
