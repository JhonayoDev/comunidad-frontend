# Estado del módulo Finanzas
Última actualización: 2026-12-29 · Último issue cerrado: F0-16c (PR #79) · En revisión: F0-17 (PR #83), F0-16d (PR #81), F0-16b (PR #82)
## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|
| F0-14 | frontend | #65 | Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` en mutaciones; ESLint en #67. |
| F0-15a | frontend | #69 | `utils/moneda.js`, `MoneyText`/`MoneyInput` y `config` opcional en escrituras de `finanzasService`. |
| F0-15b | frontend | #70 | Gastos/Cuentas/Categorías/Plantillas con `MoneyText`/`MoneyInput`, `useErrorApi`, estados `REGISTRADO`/`ANULADO`, idempotencia solo en crear/anular gasto y tests de vista. |
| F0-15c | frontend | #71 | Dashboard/Ledger/Gastos Comunes/Cargos Adicionales/Pagos con `MoneyText`/`MoneyInput`/`formatearPorcentaje`, `useErrorApi` e `Idempotency-Key` solo en las 4 acciones; tests de vista. |
| F0-15d | frontend | #73 | 7 vistas bloquean cierre/Cancelar y reenvío en vuelo; `reiniciar()` no-op en vuelo; toasts de error `life: 8000`; tests (a)-(d). |
| F0-16c | frontend | #79 | `auth.asegurarPermisos` single-flight/caché por `cid` y descarte de respuestas obsoletas; guard espera solo con `meta.permiso(s)`; tests store y guard. |
| F0-16d | frontend | #81 | 9 rutas de finanzas con `meta` roles/cargos/permiso (AND permiso); menú financiero en ADMINISTRADOR rol/cargo; TESORERO gana `Cuentas`; tests de guard/menú. |
| F0-16b | frontend | #82 | Lista blanca de 5 rutas + `useNavegacionNotificacion` (permiso, cambio de condominio, fallback `/notificaciones`), `seleccionarCondominio` `Promise<boolean>`, bandeja/popover/push/SW con `ruta`; tests. |
## En curso
- F0-17 (PR #83), F0-16d (PR #81) y F0-16b (PR #82) en revisión.
## Siguiente
- QA manual de F0-16b (push real PWA, cambio de condominio, sesión expirada).
## Decisiones menores tomadas (no son DA)
- `mutations.retry = 0` global; `queries.retry` sigue en `2`.
- `useIdempotencia`: `reiniciar()` no-op en `enCurso`; `ejecutar` conserva promesa en concurrencia, libera en `finally` y regenera clave tras éxito/cambio de huella/`CLAVE_IDEMPOTENCIA_REUTILIZADA`.
- `useErrorApi.mostrarError`: toast de error `life: 8000`; agrega `Ref: <requestId>` si status >= 500 o `code` es `null`; respaldo UUID con `crypto.getRandomValues`.
- Decisión 7 acotada: en F0-15a `src/components/finanzas/` no usa `toLocaleString`/`Intl.NumberFormat`; toda la lógica `Intl` vive en `src/utils/moneda.js`.
- F0-15c cerró deuda preexistente: sin `toLocaleString`/`Intl.NumberFormat`/`<InputNumber>`/`console.error`/`toFixed` en `src/views/finanzas`; `MoneyInput` expone `min`, `max`, `disabled`, `placeholder`, `inputId`, `ariaLabel`, `invalid`.
- F0-15b: rama desde `origin/develop` (local tenía 1 commit fuera de allowlist); F0-15d conserva formulario fallido al reabrir y fechas `YYYY-MM-DD`.
- F0-16c: `fetchPermisos` devuelve `Promise<boolean>`, descarta respuestas obsoletas por `cid`/época (`clearSession`); `asegurarPermisos` cachea por `cid`; guard solo espera si `necesitaPermiso`.
- F0-16d: decisión de Juan (opción b): no se toca el guard; SECRETARIO mantiene `CargosAdicionales` por `rolContextual` + permiso; matriz de 9 rutas antes/después sin cambios.
- F0-16b: SW no valida rutas (reenvía `ruta`/`condominioId`; payload viejo cae a `/notificaciones`); la navegación pendiente se captura en `main.js` y sobrevive a la redirección inicial y al inicio de sesión hasta 5 minutos; `marcar como leída` solo registra `console.error` si falla.
## Deuda o hallazgos para otro issue
- Un PUT correcto seguido de un confirmar fallido deja un objeto PENDIENTE huérfano (no hay Idempotency-Key en /archivos/**); la Fase 1 lo resuelve con endpoints de comprobante.
- Guard del router (`src/router/index.js:649-683`) debe reutilizar `cumplePermisoRuta` (`src/utils/permisosRuta.js`) en un issue posterior (F0-16a no lo modifica).
- El guard evalúa rolContextual en cumpleRol: SECRETARIO se evalúa como ADMINISTRADOR en toda ruta con roles ['ADMINISTRADOR']; revisar en un issue de seguridad.
- Despliegue: solo frontend; `develop` no debe desplegarse a entornos con cobros reales antes de las imputaciones de la Fase 1 (ver ESTADO.md del backend).
## Comandos útiles verificados
- `pnpm exec vitest run <rutas>` · `pnpm test --run` · `pnpm build` · `pnpm lint` · `pnpm verificar:estandar`
- `scripts/verificar-finanzas.sh --issue F0-16b --tests src/utils/__tests__/navegacionNotificaciones.test.js,src/composables/__tests__/useNavegacionNotificacion.test.js,src/composables/__tests__/useNavigation.test.js,src/stores/__tests__/authStore.contextos.test.js,src/views/notificaciones/__tests__,src/components/layout/__tests__/NotificacionPopover.test.js,src/layouts/__tests__/MainLayout.test.js`
## Notas de handoff (máx. 10 líneas)
- F0-17: ajustes de revisión (guardas en subida, `accept`, confirmar fallido); allowlist respetada; `verificar-finanzas.sh` PASS; `pnpm build` OK; `archivosService.js` sin modificar.
- F0-16b: allowlist respetada (incluye `src/main.js` autorizado); `verificar-finanzas.sh` PASS (83 tests dirigidos), `pnpm build` OK; sin tocar router/guard/`useNavigation`/vistas financieras.
- SW sin `RUTAS_POR_RECURSO`/`construirUrl` ni `/condominios/`; `seleccionarCondominio` usa `asegurarPermisos` y nunca rechaza.
- Issues F0-16: #63 (F0-16b, PR #82) y #77 (F0-16d, PR #81) en revisión; #78 (F0-16c) cerrado.
