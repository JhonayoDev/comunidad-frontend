# Estado del módulo Finanzas
Última actualización: 2026-12-28 · Último issue cerrado: — (F0-15d PR #73 y F0-16c en revisión)
## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|
| F0-14 | frontend | #65 | Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` en mutaciones; ESLint en #67. |
| F0-15a | frontend | #69 | `utils/moneda.js`, `MoneyText`/`MoneyInput` y `config` opcional en escrituras de `finanzasService`. |
| F0-15b | frontend | #70 | Gastos/Cuentas/Categorías/Plantillas con `MoneyText`/`MoneyInput`, `useErrorApi`, estados `REGISTRADO`/`ANULADO`, idempotencia solo en crear/anular gasto y tests de vista. |
| F0-15c | frontend | #71 | Dashboard/Ledger/Gastos Comunes/Cargos Adicionales/Pagos con `MoneyText`/`MoneyInput`/`formatearPorcentaje`, `useErrorApi` e `Idempotency-Key` solo en las 4 acciones; tests de vista. |
| F0-15d | frontend | #73 | 7 vistas bloquean cierre/Cancelar y reenvío en vuelo; `reiniciar()` no-op en vuelo; toasts de error `life: 8000`; tests (a)-(d). |
| F0-16c | frontend | #— | `auth.asegurarPermisos` single-flight/caché por `cid` y descarte de respuestas obsoletas; guard espera solo con `meta.permiso(s)`; tests store y guard. |

## En curso
- F0-15d (frontend, PR #73) en revisión.
## Siguiente
- F0-16b (#63) y F0-16d (#77), ambos dependen de F0-16c; F0-16c ya expone el contrato coordinado.

## Decisiones menores tomadas (no son DA)
- `mutations.retry = 0` global; `queries.retry` sigue en `2`.
- `useIdempotencia`: `reiniciar()` no-op en `enCurso`; `ejecutar` conserva promesa en concurrencia, libera en `finally` y regenera clave tras éxito/cambio de huella/`CLAVE_IDEMPOTENCIA_REUTILIZADA`.
- `useErrorApi.mostrarError`: toast de error `life: 8000`; agrega `Ref: <requestId>` si status >= 500 o `code` es `null`; respaldo UUID con `crypto.getRandomValues`.
- Decisión 7 acotada: en F0-15a `src/components/finanzas/` no usa `toLocaleString`/`Intl.NumberFormat`; toda la lógica `Intl` vive en `src/utils/moneda.js`.
- Deuda preexistente cerrada en F0-15c: `rg -n "toLocaleString|Intl\.NumberFormat" src/views/finanzas` vacío; las 5 vistas tampoco usan `<InputNumber>`, `console.error` ni `toFixed`.
- `MoneyInput` no expone prop `inputmode`; sí expone `min`, `max`, `disabled`, `placeholder`, `inputId`, `ariaLabel` e `invalid`.
- Tamaño F0-15a: ~569 netas (~128 prod); tope ~400 sobre prod. F0-16c: +1 archivo de test, +11 tests (7 store + 4 guard).
- F0-15b: rama feature desde `origin/develop` porque `develop` local tenía 1 commit fuera de allowlist.
- F0-15d: las 4 vistas con idempotencia conservan el formulario fallido al reabrir; huellas de fecha a `YYYY-MM-DD`.
- F0-16c: `fetchPermisos` devuelve `Promise<boolean>` y descarta respuestas si cambió `condominioActualId` o hubo `clearSession` (época); `asegurarPermisos` cachea por `cid` y reutiliza la carga en curso de `seleccionarCondominio`, que sigue síncrono; guard solo espera si `necesitaPermiso`.

## Deuda o hallazgos para otro issue
- Guard del router (`src/router/index.js:649-683`) debe reutilizar `cumplePermisoRuta` (`src/utils/permisosRuta.js`) en un issue posterior (F0-16a no lo modifica).
- Despliegue: solo frontend; `develop` no debe desplegarse a entornos con cobros reales antes de las imputaciones de la Fase 1 (ver ESTADO.md del backend).

## Comandos útiles verificados
- `pnpm exec vitest run <rutas>` · `pnpm test --run` · `pnpm build` · `pnpm lint` · `pnpm verificar:estandar`
- `scripts/verificar-finanzas.sh --issue F0-16c --tests src/stores/__tests__/authStore.permisos.test.js,src/stores/__tests__/authStore.contextos.test.js,src/router/__tests__/navigationGuard.test.js`

## Notas de handoff (máx. 10 líneas)
- F0-16c: allowlist respetada; `verificar-finanzas.sh` PASS, `pnpm build` OK. Sin cambios en backend ni en `useNavigation`/`permisosRuta.js`. Era de F0-16a conservada (`cumplePermisoRuta` usado por `puedeAcceder`).
- Issues F0-16 subidos al Project: #63 (F0-16b), #78 (F0-16c), #77 (F0-16d). Orden: F0-16c → F0-16b / F0-16d.
