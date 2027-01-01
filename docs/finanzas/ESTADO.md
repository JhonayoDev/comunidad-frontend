# Estado del módulo Finanzas
Última actualización: 2027-01-01 · Último issue cerrado: #66 (PR por crear) · En curso: ninguno
## Hecho
| Issue | Repo | PR | Resumen (1 línea) |
|-------|------|----|-------------------|
| #66 | frontend | — | `verificar:estandar` audita en directorio temporal y no ensucia `audit/`. |
| F0-14 | frontend | #65 | Toast global, `useErrorApi`, `useIdempotencia`, `retry: 0` en mutaciones; ESLint en #67. |
| F0-15a | frontend | #69 | `utils/moneda.js`, `MoneyText`/`MoneyInput` y `config` opcional en escrituras de `finanzasService`. |
| F0-15b | frontend | #70 | Gastos/Cuentas/Categorías/Plantillas con `MoneyText`/`MoneyInput`, `useErrorApi`, estados `REGISTRADO`/`ANULADO`, idempotencia solo en crear/anular gasto y tests de vista. |
| F0-15c | frontend | #71 | Dashboard/Ledger/Gastos Comunes/Cargos Adicionales/Pagos con `MoneyText`/`MoneyInput`/`formatearPorcentaje`, `useErrorApi` e `Idempotency-Key` solo en las 4 acciones; tests de vista. |
| F0-15d | frontend | #73 | 7 vistas bloquean cierre/Cancelar y reenvío en vuelo; `reiniciar()` no-op en vuelo; toasts de error `life: 8000`; tests (a)-(d). |
| F0-16a | frontend | #76 | Permisos de ruta: función pura `cumplePermisoRuta` y uso en `puedeAcceder`; tests. |
| F0-16c | frontend | #79 | `auth.asegurarPermisos` single-flight/caché por `cid` y descarte de respuestas obsoletas; guard espera solo con `meta.permiso(s)`; tests store y guard. |
| F0-16d | frontend | #81 | 9 rutas de finanzas con `meta` roles/cargos/permiso (AND permiso); menú financiero en ADMINISTRADOR rol/cargo; TESORERO gana `Cuentas`; tests de guard/menú. |
| F0-16b | frontend | #82 | Lista blanca de 5 rutas + `useNavegacionNotificacion` (permiso, cambio de condominio, fallback `/notificaciones`), `seleccionarCondominio` `Promise<boolean>`, bandeja/popover/push/SW con `ruta`; tests. |
| F0-17 | frontend | #83 | Archivos: `fileId` en `useArchivos`, PUT presignado verificado, MIME FINANZAS y `accept`; `archivosService.js` sin modificar. |
## En curso
(vacío — sin PR abierto)
## Siguiente
- Planificación de la Fase 1 (sin issue todavía).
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
## Notas de handoff
- Fase 0 cerrada: F0-14..F0-17 fusionados en develop (PR #65–#83); allowlist respetada, `verificar-finanzas.sh` PASS y `pnpm build` OK en cada entrega.
- F0-17: ajustes de revisión (guardas en subida, `accept`, confirmar fallido); `archivosService.js` sin modificar. SW sin `RUTAS_POR_RECURSO`/`construirUrl` ni `/condominios/`; `seleccionarCondominio` usa `asegurarPermisos` y nunca rechaza.
