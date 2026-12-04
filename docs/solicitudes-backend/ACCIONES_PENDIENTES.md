# Acciones pendientes — Backend / Frontend

Archivo maestro consolidado de acciones pendientes. Es la fuente única de verdad del estado
de cada ítem; los archivos de solicitud individuales pueden quedar desactualizados (el
estado real vive acá).

Actualizado contra el backend `develop` (head `3efab9e`/`6bc7061`, V57-V74).
Cambios recientes: **SSE dashboard/residente eliminados → polling** (`3efab9e`/`f6aa312`/`3b2a52d`),
**Email por condominio 8B-8D** (V71-V74: `AdminEmailConfigController`, `EmailProviderRouter`, routing por condominio),
**Anuncio async fan-out** (`AnuncioEntregasHandler`, `anuncioAsyncExecutor`), **polling metrics** con `Cache-Control: no-cache`.
Frontend `feature/cambios-sse` (`d7f0f0b`) ya migrado a `useDashboardMetrics`/`useResidenteMetrics`.
Histórico V57-V61 conservado abajo.

## Frontend — Suscripción SaaS (✅ implementado, QA pendiente)
- **Backend:** BE #89 / PR #90 (`4ca9235`) — `GET /condominios/{id}/suscripcion/estado`,
  avisos `POR_VENCER`/`EN_GRACIA`/`SUSPENDIDO`, `accesoOperativo`/`statusPago` en
  `/me/condominios`, gracia con escritura (`permitir-escritura-en-gracia=true`) y
  suspensión con allowlist solo para contactos de facturación.
- **Frontend:** `suscripcionService` + `useEstadoSuscripcion` (solo contactos de
  facturación: rol ADMINISTRADOR o cargo ADMINISTRADOR/PRESIDENTE/TESORERO; 403
  silencioso), `AvisoSuscripcion` (banner con CTA "Contactar soporte" y
  `VITE_SUPPORT_EMAIL` opcional) en `MainLayout`, shell `SuscripcionSuspendida`
  (bloquea vistas operativas; `Perfil` y logout accesibles), `authStore` expone
  `statusPago`/`accesoOperativo`/`esContactoFacturacion`, retirado el banner temporal
  de gracia y sus helpers, catálogo de reglas con `SUSCRIPCION_*` y
  `CONTACTOS_FACTURACION`.
- **QA pendiente:** probar en vivo `ATRASADO` (banner warn + escritura OK),
  `SUSPENDIDO` (shell + `GET estado` solo contacto + `Perfil` accesible) y `PAGADO`
  (sin banner); configurar `VITE_SUPPORT_EMAIL` para el CTA.

## Pendientes de implementación (backend)

### [ ] P1. Auditoría de "desactivar plan" (NUEVO)
- **Solicitud:** ninguna (identificado durante auditoría de vistas superadmin, 2026-08-15)
- **Dónde:** `AdminPlanesController.desactivar` (`PATCH /admin/planes/{id}/desactivar`)
- **Qué falta:** el método no registra auditoría. Falta `auditoriaService.planDesactivado(...)`
  en `AuditoriaService` (no existe el método ni el código `PLAN_DESACTIVAR`) y la llamada en el
  controller (que además no recibe `@AuthenticationPrincipal` ni `HttpServletRequest`).
- **Impacto frontend:** agregar la acción `PLAN_DESACTIVAR` al filtro de `SaasAuditoriaView.vue`
  (hoy solo existe `PLAN_REACTIVAR` en el backend).

### [x] P2. Importación masiva de la planilla de integrantes (contrato v3.0) — ✅ Implementado
- **Solicitud:** `SOLICITUD_IMPORTACION_PLANILLA_V3.md` (reemplaza la v2.0, desactualizada al
  modelo V58/V59: estacionamientos/bodegas como entidades propias, sin vínculo vehículo→est)
- **Backend (implementado, V67):** `POST /importaciones/preview` (multipart `archivo` o JSON
  `{filas}`), `POST /importaciones/{importacionId}/ejecutar` (transacción, borrador consumido →
  404 en segunda llamada), `GET /importaciones/plantilla` (CSV). Permiso `IMPORTACION_DATOS` en
  rol ADMINISTRADOR + cargos ADMINISTRADOR/PRESIDENTE/SECRETARIO. Columna `esResponsable` en
  `vinculos_persona_unidad` (máx 1 por unidad → 409 en `POST /vinculos`). Dedupe por
  unidad/email/patente/nombre; estados por fila OK/ERROR/OMITIDA; límite 1000 filas; borrador
  30 min. Informe de handoff: `docs/informes/INFORME_FRONTEND_IMPORTACION_PLANILLA.md`.
- **Frontend (integrado):** `importacionService.js` (preview archivo/JSON, ejecutar, plantilla);
  `usePlanillaDatos` con `preview()`/`ejecutar()`/`enviar()` reales (preview→ejecutar) +
  `previewData` + `descargarPlantilla()` + refs `estacionamientos`/`bodegas` para AutoComplete;
  `PlanillaDatos.vue` con AutoComplete de casas/est/bodegas declarados y resumen del preview;
  `ImportacionMasivaView.vue` con flujo Previsualizar → "Importar N filas" → resultado real;
  `SetupPlanillaView.vue` label "Paso 6 · Planilla de integrantes". Tests 211/211 OK, build OK.

### [ ] P3. Reenvío de email de configuración de contraseña
- **Solicitud:** `SOLICITUD_REENVIO_EMAIL_CONFIGURAR_CONTRASENA.md`
- **Qué falta:** (1) fix de `PasswordResetService.configurarPassword` sin `@Transactional`
  → **500 LazyInitializationException** en `setup-password` (el token válido se marca usado
  antes del 500, por eso queda quemado); (2) endpoint
  `POST /condominios/{cid}/personas/{personaId}/usuario/reconfigurar` (permiso `USUARIO_GESTIONAR`)
  que genera un token `SETUP_PASSWORD` nuevo y reenvía el email.

### [ ] P4. Administración de permisos por cargo/rol — BFF V2 en iteración
- **Solicitud:** `SOLICITUD_ADMIN_PERMISOS_POR_CARGO.md` (v1) + `SOLICITUD_P4_PERMISOS_CARGO_V2.md` (2026-09-08, BFF validado en `feature/p4-permisos-bff`)
- **Qué falta (V2 BFF):** `GET /admin/permisos/catalogo` + `GET/PUT /admin/cargos/{cargo}/permisos` (`ROL_GESTIONAR`, reemplazo total, `400 fields`, `cargoPermisoEditado`). Hoy solo `GET /me/permisos`. `GET/PUT /admin/roles/{rol}/permisos` queda para V3 (matriz).
- **Frontend BFF:** `src/modules/permisos/` (lista por cargo validada, `localStorage bff:cargo-permisos`, colapsables + Ir arriba, `SUPER_ADMIN` en `superadmin/permisos/cargos`) — ver `SOLICITUD_P4_PERMISOS_CARGO_V2.md` §2. `PermisosMatrixView` en `EnConstruccionView` hasta V3.

### [ ] P5. Cerrar encomiendas con cargo ADMINISTRADOR
- **Solicitud:** `SOLICITUD_CARGO_ADMINISTRADOR_CIERRE_ENCOMIENDAS.md` (pendiente de análisis)
- **Qué falta:** definir si `CARGOS_PUEDE_CERRAR` debe incluir el cargo ADMINISTRADOR
  (residente con ese cargo hoy no puede cerrar encomiendas).

### [ ] P6. Notificaciones por contexto (conteos por contexto)
- **Solicitud:** `SOLICITUD_NOTIFICACIONES_POR_CONTEXTO.md` (pendiente de análisis)
- **Qué falta:** columna `audiencia` en notificaciones + `noLeidasPorAudiencia` en snapshot
  SSE + `GET /me/cargos` + push con prefijo. Fase 1 (cargo ADMINISTRADOR) ya está hecha;
  los conteos por contexto llegan en Fase 2.

### [ ] P7. Controller de Solicitudes
- **Qué falta:** `SolicitudesController` para `/condominios/{cid}/solicitudes-registro`.
  Hoy `SolicitudesView.vue` renderiza `EnConstruccionView` (el endpoint devuelve 404).

### [ ] P8. Consulta rápida de vehículos (mejora)
- **Qué falta:** endpoint `GET /condominios/{cid}/vehiculos/consulta-rapida?patente=X`
  (hoy la búsqueda por patente usa `/busqueda/por-patente`).

### [ ] P10. Batch de estacionamientos y bodegas (para wizard paso "Estacionamientos y bodegas")
- **Solicitud:** `SOLICITUD_BATCH_ESTACIONAMIENTOS_BODEGAS.md` (2026-08-15)
- **Estado backend: ✅ implementado** en `feature/batch-estacionamientos-bodegas` — `POST
  /condominios/{id}/estacionamientos/batch` y `POST /condominios/{id}/bodegas/batch`
  (permiso `UNIDAD_CREAR`, 201 con `{creados:[{id,nombre,piso,sectorId,sectorNombre,activo}]}`,
  409 atómico con `ErrorResponse.fields` fila a fila, dedupe nombre lote+BD, `sectorId` por
  `findByIdAndCondominioId` y envelope acumulado). **Fix G2** aplicado: crear/actualizar
  unitarios de estacionamiento/bodega resuelven el sector con `findByIdAndCondominioId`
  (sector de otro condominio → 409). Tests: 12+12 nuevos, regresión verde (Estacionamiento 14,
  Bodega 14, UnidadesBatch 14, SectoresBatch 6, CapacidadUnidades 9).
- **Estado frontend: ✅ implementado** — dos pasos **separados** `estacionamientos` y `bodegas`
  en `SETUP_PASOS` (rutas `setup/estacionamientos` y `setup/bodegas`, cada uno **condicional**:
  oculto si no hay capacidad declarada ni creados; `SetupLayout` usa `:key="route.name"` para
  remontar `SetupEntidadesView` al navegar entre ambos); `useSetupEntidades.js` +
  `SetupEntidadesView.vue` (generalización de las 5 fases de unidades sin tipo; **estacionamientos
  con MÚLTIPLES GRUPOS en una sola ventana** — propietarios `E-` + visitas `EV-` fusionados en un
  único batch, columna "Grupo" en revisión; bodegas un solo bloque; piso como columna con
  subterráneos negativos; sectores nuevos vía `POST /sectores/batch`);
  `estacionamientosService.js`/`bodegasService.js` con `crearBatch`; `useSetupConfiguracion`
  carga `getCapacidad` y oculta cada paso si su entidad no aplica. **Fase 5 con modo edición +
  re-entrada CRUD completo**: toggle global "Editar" (celdas editables, "+ Agregar fila", papelera con
  "Eliminado", Cancelar con snapshot); `cargar()` consulta existentes vía `cfg.listar` y entra
  en `modoReedicion` (oculta stepper/nav, solo "Guardar"); `enviar()` en reedición = batch solo
  de filas nuevas + PUT individual de editadas + PATCH desactivar de eliminadas, con mensaje
  "X creados, Y actualizados, Z eliminados"; `itemsValidos` bloquea Guardar; `envelopeExcedido`
  cuenta solo filas nuevas en reedición. **Columna "Tipo" + prefijo fijo**: en fase 5 el nombre
  se edita como prefijo no editable + sufijo (`prefijoDe`/`sufijoDe`), el Select de tipo
  (Propietarios/Visitas) reclasifica todas las filas; fase 1 con prefijo disabled; re-entrada
  asegura el grupo `EV-` e infiere `grupoUid` por prefijo más largo (`grupoPorNombre`). Tests
  167/167 OK, build OK.

### [ ] P11. Reutilizar nombres de estacionamientos/bodegas desactivadas (dedupe ignora `activo=false`)
- **Solicitud:** `SOLICITUD_REUTILIZAR_NOMBRES_TRAS_DESACTIVAR.md` (2026-08-16)
- **Estado backend: ✅ implementado** (rama `feature/batch-estacionamientos-bodegas`) — migración
  `V63__reutilizar_nombres_tras_desactivar.sql` (reemplaza los constraints UNIQUE
  `(condominio_id, nombre)` por índices únicos parciales `WHERE activo` en `estacionamientos` y
  `bodegas`) + dedupe cambiado a `existsByCondominioIdAndNombreAndActivoTrue` en las 6 llamadas
  (`crear`, `crearBatch`, `actualizar` de ambos servicios). Tests actualizados (recrea nombres
  desactivados → 201).
- **Estado frontend: ✅ implementado** — `itemsValidos` permite "eliminar todo" en reedición;
  `guardar()` sale del modo edición al guardar bien; `enviar()` vuelve a modo creación (fase 1) si
  tras guardar no quedan entidades activas ni filas nuevas (reset de `estado` + `resultado=null`).
   Tests 170/170 OK, build OK.

### [ ] P12. Reutilizar números de unidades desactivadas + protección de integridad al renombrar/cambiar tipo con vínculos activos (unidades, estacionamientos y bodegas)
- **Solicitud:** `SOLICITUD_REUTILIZAR_NUMEROS_UNIDADES_Y_PROTECCION_VINCULOS.md` (2026-08-17)
- **Estado backend: ✅ implementado** (informe de handoff recibido). Parte A: migración V64
  (constraint `uq_unidad_numero` → índice único parcial `WHERE activo`, patrón V63) + dedupe
  `existsByCondominioIdAndNumeroAndActivoTrue` en las 3 llamadas (`crear:137`, `crearBatch:202`,
  `actualizar:253`). Parte B: si la entidad tiene **vínculos activos** → ❌ renombrar
  (`numero`/`nombre`), ❌ cambiar `tipo` (unidades), ❌ desactivar (ampliado a **personas +
  vehículos**); ✅ `sector`/`piso` siempre editables (tags). Aplica a `UnidadService.actualizar`,
  `EstacionamientoService.actualizar` y `BodegaService.actualizar` (409 con mensaje legible).
- **Estado frontend: ✅ implementado** — reedición del wizard paso 1 (unidades): `cargar()`
  consulta existentes (excluye CONDOMINIO e inactivas), fase 5 en modo lectura + edición
  (Editar/Listo/Cancelar, celdas, "+ Agregar fila", papelera), `itemsValidos` (números únicos,
  permite "eliminar todo"), `enviar()` batch nuevas + PUT editadas + desactivar eliminadas +
  vuelta a fase 1 si no quedan, navegación inferior oculta durante edición, patrón "Sin sector"
  en fase 4 (fix `clearable` roto), fix typo "Lista"→"Listo". En estacionamientos/bodegas:
  indicador de inmutabilidad (`tieneVinculos` derivado de `propietario`/`arrendatarioEfectivo`/
  `arrendatariosFuturos`) deshabilita nombre/tipo en edición. Tests 176/176 OK, build OK.
- **Gap anotado:** `UnidadResumenResponse` NO expone el conteo de vínculos activos (solo
  `sectorNombre`, sin `sectorId`), por lo que en unidades el indicador de inmutabilidad no se
  puede prender de forma preventiva — se depende del 409 mapeado a la fila. Si se quiere el
  candado preventivo en unidades, pedir al backend un campo `vinculosActivos` (o `sectorId`) en
  `UnidadResumenResponse`.

### [ ] P13. Orden natural de unidades en el backend (NUEVO — revisión futura)
- **Causa raíz:** `UnidadRepository` ordena `ORDER BY u.numero ASC` y `numero` es VARCHAR →
  orden **lexicográfico** (`1, 10, 11, 12, 2, 20, 21...`).
- **Workaround frontend (✅ implementado):** `src/utils/ordenamientoNatural.js`
  (`compararUnidades`/`ordenarUnidades`) + `unidadesService.getUnidades` reordena `res.data`
  in-place con orden natural (`1, 2, 3, ..., 10, 11, ..., 20, 21`; números antes que texto →
  unidad CONDOMINIO al final; maneja mixtos `A-1`/`Casa 10`). Tests 6/6, suite 182/182 OK.
- **Propuesta para futuro (backend):** orden natural en la query, p.ej.
  `ORDER BY (numero ~ '^\d+$') DESC, LENGTH(numero), numero` (o campo de orden numérico
  explícito), para que también clientes externos (móvil/API) queden ordenados. Revisar al
  tocar el repo de unidades.

### [x] P14. Reutilizar nombres de sectores desactivados (dedupe ignora `activo=false`)
- **Solicitud:** `SOLICITUD_SECTORES_NOMBRES_REUTILIZABLES.md` (2026-08-17)
- **Estado backend: ✅ implementado (V65).** `SectorRepository.existsByCondominioIdAndNombreAndActivoTrue`
  en las 3 llamadas (`SectorService.crear:53`, `crearBatch:88`, `actualizar:117-120`). Migración
  `V65__sectores_nombres_reutilizables.sql`: sanitiza duplicados activos y crea el índice parcial
  `uq_sector_cond_nombre_activo ON sectores (condominio_id, nombre) WHERE activo`. Reglas nuevas:
  recrear un nombre desactivado → 201; renombrar a un nombre desactivado → 200; dedupe solo entre
  activos; **reactivación protegida** (`actualizar` valida solo si el resultado es activo Y cambia el
  nombre o el sector estaba inactivo → 409 si el nombre lo ocupa otro activo). `desactivar` intacto
  (204 / 409 con conteos). `GET /sectores` sigue devolviendo solo activos.
- **Estado frontend: ✅ implementado** — vista de gestión de sectores (etapa 2 del wizard):
  `SetupSectoresView.vue` + `useSetupSectores.js` (listar activos con orden natural, crear/editar
  nombre+descripción, desactivar con 409 mapeado a la fila "sector en uso", "eliminar todo" válido,
  degradación con aviso si el cargo no tiene `SECTOR_*` — el cargo ADMINISTRADOR residente no los
  tiene; rol ADMINISTRADOR sí, V62). `unidadesService` += `actualizarSector`/`desactivarSector`.
  `SETUP_PASOS` += paso `sectores` (etapa 2, siempre visible, completado con `unidades > 0`).
  Tests 8/8 nuevos, suite 193/193 OK, build OK.

### [x] P15. Entidad `Piso` — catálogo de pisos del condominio
- **Solicitud:** `SOLICITUD_ENTIDAD_PISOS.md` (2026-08-17)
- **Estado backend: ✅ implementado (V66).** Tabla `pisos` (numero Integer con negativos,
  nombre/descripcion opcionales, `activo`), índice único parcial
  `uq_piso_cond_numero_activo (condominio_id, numero) WHERE activo` (desactivar libera el
  número, patrón V65), permisos `PISO_VER/CREAR/EDITAR/ELIMINAR` — **cargo ADMINISTRADOR con
  los 4** (a diferencia de V62), PRESIDENTE 4, SECRETARIO VER/CREAR/EDITAR, CONSERJE/GUARDIA
  VER. `PisoController` espejo de sectores (`GET/POST/POST batch/PUT/PATCH desactivar` bajo
  `/api/v1/condominios/{cid}/pisos`); `PisoService.actualizar` valida el dedupe solo si el
  resultado queda activo Y cambió el número o estaba inactivo (reactivación protegida);
  `desactivar` → 409 con conteos (unidades/bodegas/estacionamientos/espacios comunes activos
  con ese `piso`). Tests 27 nuevos (PisoIntegrationTest 22 + PisosBatchIntegrationTest 5),
  suite backend 805 OK.
- **Estado frontend: ✅ implementado** — vista de gestión de pisos (etapa 3 del wizard):
  `SetupPisosView.vue` + `useSetupPisos.js` (espejo de sectores: listar activos ordenados por
  número con subterráneos primero, crear/editar número+nombre+descripción, desactivar con 409
  mapeado a la fila "piso en uso" que revierte `marcadoEliminar=false`, banner de resumen,
  Tag compacto "No eliminado" y ConfirmDialog — patrón A+B+C+D); `unidadesService` +=
  `getPisos`/`crearPiso`/`crearPisosBatch`/`actualizarPiso`/`desactivarPiso`. `SETUP_PASOS` +=
  paso `pisos` (etapa 3, entre sectores y estacionamientos, siempre visible, completado con
  `unidades > 0`). Tests 8/8 nuevos (`useSetupPisos.test.js`), suite 203/203 OK, build OK.
- **Acople al wizard de unidades/estacionamientos/bodegas: ✅ implementado** — `useSetupUnidades`
  y `useSetupEntidades` cargan el catálogo (`cargarPisos()` → `GET /pisos`, degradación 403 →
  `pisosHabilitados=false` y piso libre) y exponen `pisosDisponibles`/`pisosOpciones`/`pisosLista`;
  en la numeración "por-piso" de estacionamientos/bodegas se muestra "Pisos declarados: X" con
  botón "Usar declarados" (prefill de la lista `"1,2,-1"`); en fase 5/reedición la columna Piso
  pasa a `Select` de los pisos declarados (opción sentinela "Sin piso", patrón `SIN_SECTOR`) con
  fallback a `InputNumber` si no hay catálogo. Tests 4/4 nuevos, suite 207/207 OK, build OK.

### [ ] P9. Batch de unidades y sectores (para wizard paso 1)
- **Solicitud:** `SOLICITUD_BATCH_UNIDADES_SECTORES.md` (2026-08-15)
- **Estado backend: ✅ implementado** en `feature/batch-unidades-sectores` — `POST
  /condominios/{id}/unidades/batch` (atómico, 409 con `ErrorResponse.fields` fila a fila,
  valida dedupe, `tipo != CONDOMINIO`, `sectorId` por `findByIdAndCondominioId` y envelope
  acumulado) y `POST /sectores/batch` (`{creados:[...]}`). Tests: UnidadesBatch 14/14,
  SectoresBatch 6/6, regresión OK.
- **Estado frontend: ✅ implementado** — `SetupUnidadesView.vue` (5 fases: tipo/cantidad →
  numeración → sectores → asignación → revisar/guardar) vía `useSetupUnidades.js` +
  `numeracionUnidades.js`; borrador sessionStorage; sectores batch primero, unidades batch
  después; errores 409 mapeados a fila; degradación si el cargo no tiene `SECTOR_*` (403).
  `SETUP_PASOS` reordenado: unidades paso 1, planilla paso 2.

## Novedades backend pendientes de frontend (V68-V74)

### [x] P16. Email por condominio — 8B/8C/8D (V71-V74) — ✅ Frontend F3 completo
- **Backend (✅ `6bc7061`):** `V71__condominio_email_config.sql` + `V72-V74` permisos/routing; `CondominioEmailConfig`/`CondominioEmailRouting`,
  `EmailProviderRouter` (resuelve Brevo vs SMTP por condominio), `AdminEmailConfigController` (`GET/PUT/DELETE /admin/condominios/{id}/email/config`,
  `POST /config/test`, `GET/PUT /routing`), `SmtpEmailProvider`/`BrevoEmailProvider`, permisos `EMAIL_CONFIG_VER/EDITAR` (`SUPER_ADMIN`/`SOPORTE`).
- **Frontend (✅ `chore/f1-higiene-sse-removal` F3):** `adminService` +6 métodos (`getEmailConfig`/`putEmailConfig`/`deleteEmailConfig`/`testEmailConfig`/`getEmailRouting`/`putEmailRouting`);
  `SaasEmailConfigView.vue` (ruta `superadmin/condominios/:id/email`, `SUPER_ADMIN|SOPORTE`, Card Config SMTP con host/port/user/pass/remitente/activo/TLS + Guardar/Eliminar/Probar + Card Routing por `tipoNotificacion` → `BREVO|SMTP_PROPIO` con tabla `.planilla` + Dialog); acceso desde `SaasCondominioDetailView` card "Email".
  Ver `docs/arquitectura/PLAN_OPTIMIZACION_ANUNCIO.md` y migraciones V71-V74.

### [x] P17. Anuncio async fan-out (Plan A) — ✅ F4a user-friendly
- **Backend (✅ `b1b0538`):** `AnuncioService.publicar` → `AnuncioPublicadoEvent` → `AnuncioEntregasHandler` `@Async("anuncioAsyncExecutor") AFTER_COMMIT`
  fan-out vía `NotificacionService.procesarEvento` (reusa idempotencia + `EntregaImmediateHandler`/`RetryEntregasJob`). Mismo contrato `POST /condominios/{id}/anuncios` (201 inmediato).
- **Frontend (✅ F4a):** `AnunciosView.vue` muestra tras 201 `Message success` “Anuncio publicado. Se está notificando a la audiencia seleccionada.” (5s, sin exponer async/infra), luego `cargar()`. Mensaje a nivel usuario.

### [x] P18. Polling metrics — hardening `@RequiresModule` — ✅ F2 + F4b/F4c
- **F4b (timeout):** `api.js:11` mantiene `timeout 10000` global; batch `POST .../batch` (unidades/sectores/pisos/estacionamientos/bodegas) ahora con `{ timeout: 15000 }`. `utils/errores.js` + `esErrorTimeout`/`mensajeError` devuelve mensaje a nivel usuario sin exponer infra (Render/home-server failover se depura en otra épica). `useSetupUnidades.js`/`useSetupEntidades.js` usan `mensajeError` para mostrar amigable.
- **F4c (SaaS):** Decisión **mantener polling 60s solo con vista activa** (no SSE SaaS). `SuperAdminDashboardView.vue` hace `GET /admin/metrics` al montar; al cambiar de vista y volver se remonta y refetchea (reset del conteo). No se deja intervalo en background. Documentado el 2026-09-08.
- **Backend:** `DashboardController.java:81` (`GET /dashboard/metrics`, `@RequiresModule(CONTROL_ACCESO)`) y `ResidenteDashboardController.java:57` (`/residente/metrics`, `@RequiresModule(ENCOMIENDAS)`) con `Cache-Control: no-cache`.
- **Frontend (gap):** `useDashboardMetrics.js`/`useResidenteMetrics.js` hacen polling incondicional. Si módulo no contratado → 403 en loop cada 30s/60s. Pendiente F2: guard por `listarModulos` o catch 403 → pausar query + mensaje "Módulo no contratado".
- **SSE conservados:** `NotificacionController.java:103` (`/notificaciones/stream`, `NOTIFICACION_VER`, scoped persona) y `AdminMetricsStreamController.java:37` (`/admin/metrics/stream`, `SUPER_ADMIN|SOPORTE`) siguen vigentes.

### [x] P19. Habilitación temporal de corrección de RUT (issue #99) — backend implementado, frontend completo, QA pendiente
- **Solicitud:** `SOLICITUD_HABILITACION_TEMPORAL_CORRECCION_RUT.md` — backend JhonayoDev/briku#99 (merge `21549da`).
- **Backend (✅):** `V84__rut_correccion_habilitaciones.sql` + `RutCorreccionHabilitacionService`;
  `POST/PATCH .../personas/{id}/correccion-rut/habilitar|revocar` (permiso `PERSONA_RUT_CORREGIR`);
  `rutCorreccionHabilitadaHasta` en `/me`; `correccionRut` en `PersonaDetalleResponse`;
  enforcement en `SolicitudService.crear` (`403` sin habilitación, `409` con solicitud abierta,
  consumo único al crear); notificación `RUT_CORRECCION_HABILITADA`; auditoría
  `PERSONA_RUT_CORRECCION_HABILITAR/REVOCAR`.
- **Frontend (✅):** `PerfilView` solo muestra la acción si `rutCorreccionHabilitadaHasta` está
  vigente (sin texto permanente); `TIPOS_SOLICITUD_ALTA` excluye `CORRECCION_RUT`;
  `MisSolicitudesView` ignora el deep link sin habilitación y refresca `/me` al crear;
  `PersonasView` (Vínculos) muestra el estado (`Vigente`/`Usada`/`Revocada`/`Expirada`), permite
  **Habilitar** (24 h/72 h/7 días + motivo obligatorio) y **Revocar** con `ConfirmDialog`;
  catálogo de notificaciones, iconos, preferencias, routing de email y acciones de auditoría
  actualizados.
- **Ajustes tras QA en vivo (frontend, ✅):**
  - `PerfilView`: el RUT es solo-lectura y no seleccionable (`select-none` + candado), sin input.
    El teléfono se formatea al perder foco (`+56 9 XXXX XXXX`), se valida/normaliza antes de
    guardar y se precarga desde `GET /me` cuando el backend lo exponga.
  - `PersonasView`: **Habilitar/Revocar** corrección de RUT se movió del bloque "Vínculos" al
    diálogo **Editar persona** (carga `GET /personas/{id}` para el estado); el mensaje de éxito
    ya no se pierde al cerrar el diálogo.
  - `NotificacionesView`: al expandir la notificación `RUT_CORRECCION_HABILITADA` muestra el paso
    a paso "Perfil → Mis datos → Solicitar corrección de RUT" + botón directo.
  - `MisSolicitudesView`: estado `RECIBIDA` se muestra como **"Enviada"** para el residente
    (`ESTADOS_SOLICITUD_RESIDENTE`); no se muestra `casoNumero` (dato interno); la evidencia se
    adjunta como archivo (`evidenciaArchivoId`, PDF/imagen) en lugar de una URL.
  - `SolicitudesAdminView`: el responsable asignado muestra **Nombre · Cargo** (cruce
    `personalService` → `personasService`) en vez del rol "RESIDENTE"; la evidencia se abre con
    "Ver evidencia" vía `archivosService.listar(cid, "DOCUMENTO")` → `urlDescarga`.
- **Qué falta (QA en vivo):** residente no ve nada hasta que administración habilite → aparece
  banner/acción; crear la solicitud consume la ventana; aprobar actualiza el RUT y rechazar
  permite rehabilitar; revocar oculta la acción; `409` por solicitud abierta/duplicada; subida
  de evidencia (con un perfil que tenga `ARCHIVO_SUBIR`); guardado del teléfono en perfil.

### [ ] P20. Gaps del backend detectados en QA de corrección de RUT / solicitudes
- **`MeResponse` sin `telefono`:** `MeService.actualizarMe` guarda el teléfono, pero `GET /me`
  no lo devuelve, por lo que el residente siempre ve el campo vacío al recargar. Agregar
  `telefono` a `MeResponse` (y al mapper de `MeService`).
- **Residente sin `ARCHIVO_SUBIR`:** el rol `RESIDENTE` solo tiene `ARCHIVO_VER` (V22) y
  `POST /archivos/solicitar-url` exige `ARCHIVO_SUBIR`; además no existe categoría de archivo
  ligada a solicitudes. Hoy la UI esconde la carga de evidencia para el residente y explica el
  motivo. Definir permiso/categoría `SOLICITUD` para evidencia del residente (o un endpoint
  dedicado acotado a su propia solicitud).
- **DTO de residente con datos internos:** `SolicitudResumenResponse`/`SolicitudDetalleResponse`
  exponen `casoId`/`casoNumero` (y el nombre del asignado). El frontend los oculta en
  `MisSolicitudesView`, pero lo correcto es un DTO de residente sin campos de caso/asignación.
- **Cargo del responsable en solicitudes:** los DTOs solo traen `asignadoANombre`, sin cargo ni
  personaId. El frontend lo cruza con `/personal` + `/personas`; conviene incluir
  `asignadoACargo` (o `asignadoAPersonaId`) para evitar el cruce y el fallback.
- **Plantilla global `RUT_CORRECCION_HABILITADA`:** el texto seed (V84) dice "abre la solicitud
  de corrección de RUT"; la UI ahora guía por Perfil. Cambiar el seed requiere backend; mientras
  tanto se puede sobrescribir por condominio en `PlantillasNotificacionView`.
- **Sin notificación de caso:** no existe tipo/handler `CASO_*`; abrir o vincular un caso no
  publica una notificación dedicada al residente.

### [x] P21. Alta de persona: 409 con `personaId` y búsqueda por RUT (issue #42)
- **Solicitud:** `SOLICITUD_409_PERSONA_ID.md`
- **Estado:** ✅ absorbido por P22 e implementado (backend PR #104, issue #101 cerrado).
- **Backend:** `409` devuelve `PersonaConflictoResponse` (`personaId`, `conflicto: EMAIL|RUT`) y
  `GET /personas/buscar` acepta `email` **o** `rut`.
- **Frontend:** `useBusquedaPersona` busca por email y RUT; el alta reintenta reutilizando
  `personaId` desde el `409` (`datosConflicto` en `src/utils/altaPersona.js`).

### [x] P22. Membresía persona-condominio y alta atómica (issue #42 / épica #44)
- **Solicitud:** `SOLICITUD_MEMBRESIA_PERSONA_CONDOMINIO.md`
- **Backend:** ✅ https://github.com/JhonayoDev/briku/issues/101 (cerrado, PR #104 fusionado)
  — `V85__personas_condominios.sql`, `PersonaCondominioService`/`MembresiaService`, `POST
  /personas` atómico, `GET /personas?estado&tipoParticipacion&q`, `PATCH .../membresia`,
  `POST .../asociaciones`.
- **Frontend (épica):** ✅ https://github.com/JhonayoDev/comunidad-frontend/issues/44 —
  `PersonasView` con alta unificada (identidad + asociación `UNIDAD`/`CARGO`/`PROVEEDOR`),
  reutilización por email/RUT, `409` recuperable, filtros por `estado`/`tipoParticipacion`,
  badges `tiposParticipacion` y baja/reactivación local. Helpers `src/data/membresia.js` y
  `src/utils/altaPersona.js`.
- **QA pendiente (en vivo):** alta atómica de residente/trabajador/proveedor, reutilización por
  email y por RUT, `409` con reintento, `PENDIENTE` visible en el filtro, alta desde
  `MiembrosView` con `?nueva=CARGO`.

### [x] P23. Baja de persona por condominio (bug multi-condominio)
- **Solicitud:** `SOLICITUD_BAJA_PERSONA_POR_CONDOMINIO.md`
- **Backend:** ✅ https://github.com/JhonayoDev/briku/issues/102 (cerrado, PR #104 fusionado)
  — `desactivar` local (membresía, vínculos, cargos y `usuario_condominios` del condominio) sin
  tocar `persona.activo`/`usuario.activo`, `PATCH .../reactivar` local y auditoría.
- **Frontend:** ✅ `personasService.desactivar` envía `{motivo}` y `reactivar` está disponible en
  el detalle y en la búsqueda global (`PersonasView`).
- **QA pendiente (en vivo):** baja en A no rompe el acceso en B; reactivación recupera vínculos y
  cargo; el motivo queda en auditoría.

### [x] P24. Rol contextual por condominio y portal trabajador
- **Solicitud:** `SOLICITUD_ROL_CONTEXTUAL_POR_CONDOMINIO.md`
- **Backend:** ✅ https://github.com/JhonayoDev/briku/issues/103 (cerrado, PR #104 fusionado)
  — `V86__rol_contextual_por_condominio.sql` (roles `TRABAJADOR`/`PROVEEDOR`, permisos
  `MI_PERFIL_*`/`COMUNICADO_VER`, backfill de `usuario_condominios.rol_id`),
  `resolverRolContextual` sin fallback al rol global salvo `SUPER_ADMIN`/`SOPORTE`,
  `tiposParticipacion`/`rolContextual` en `/me/condominios`.
- **Frontend:** ✅ `authStore` (`condominioActualRolContextual`, `condominioActualTiposParticipacion`,
  `esParticipacionResidencial`, contextos `trabajador`/`proveedor`), `useNavigation` (nav por
  portal y `puedeAcceder` contextual), guard del router, `AppHeader`/`LoginView` y los dashboards
  `TrabajadorDashboardView`/`ProveedorDashboardView`.
- **QA pendiente (en vivo):** jardinero/mantención solo ven su portal (sin datos de unidades);
  administrador de A que es residente en B no hereda permisos de administrador en B; un residente
  con cargo operativo conserva ambos contextos.

### [x] P25. Búsqueda de personas en el frontend (barra única + identidad inline)
- **Frontend:** ✅ (rama `fix/personas-busqueda`, issue
  https://github.com/JhonayoDev/comunidad-frontend/issues/47) — barra única con `IconField`,
  ayuda contextual en un (i), filtros en una fila desplegable (con contador y chips) y búsqueda
  de identidad inline por email completo/RUT válido con debounce 400 ms (sin modal), normalización
  de acentos/RUT/teléfono y multi-token, filtro "Solo sin vínculo", estado en URL, estados vacíos
  accionables y `:draggable="false"` en los diálogos de la vista.
- **Barrido de diálogos (issue #48):** ✅ todas las instancias de la app llevan
  `:draggable="false"` — **83 etiquetas** (59 `<Dialog>` en 36 archivos + 24 `<ConfirmDialog>`),
  porque en PrimeVue 4.5.5 ambos traen `draggable: true` por defecto y `initDrag` falla si el
  diálogo ya se desmontó. Verificación: `grep -rho 'draggable="false"' src --include='*.vue' | wc -l`
  → 83, sin ocurrencias con arrastre activo.
- **Utilidades nuevas:** `src/utils/busqueda.js` y `src/composables/useDebouncedRef.js` (+ tests).
- **Gap backend (búsqueda global parcial por nombre):** ❌
  https://github.com/JhonayoDev/briku/issues/105 — `GET /personas/buscar` exige exactamente uno de
  `email` o `rut`; `GET /personas?q=` solo recorre membresías del condominio. Mientras no exista
  el endpoint, la UI exige email completo o RUT y lo explica en la barra.
- **QA pendiente (en vivo):** ronda **R2** de `docs/qa/QA_PERMANENTE.md` (caso guía
  `cintya@gmail.com` sin membresía en el condominio → tarjeta de identidad + "Asociar").

### [ ] P26. Participación "Trabajador" fantasma (`tipo_alta` del backfill + `derivarTipos`)
- **Issue:** https://github.com/JhonayoDev/briku/issues/106 (bug, Project 3)
- **Dónde:** `V85__personas_condominios.sql:73-78` y `MembresiaService.derivarTipos`
  (`MembresiaService.java:154-159`).
- **Qué pasa:** el backfill guarda `tipo_alta='TRABAJADOR'` para **cualquier** cargo activo
  (PRESIDENTE/TESORERO/SECRETARIO/ADMINISTRADOR incluidos: 6 de 7 filas en dev) y `derivarTipos`
  vuelve a sumar `TRABAJADOR`/`ADMINISTRACION` desde ese `tipoAlta` histórico, que
  `asegurarMembresia` no actualiza si la membresía ya estaba `ACTIVO`.
- **Efecto:** `Personas` muestra el badge "Trabajador" sin cargo de trabajo (caso `juan ramirez`
  en *vista horizonte*: Propietario + Administración + **Trabajador**, cargo `ADMINISTRADOR`), el
  filtro `tipoParticipacion=TRABAJADOR` devuelve a quien no lo es y `rolContextual` no ofrece ese
  portal.
- **Propuesta:** derivar el `tipo_alta` del cargo real en el backfill (+ migración de datos) y en
  `derivarTipos` usar `tipoAlta` solo como fallback cuando no haya cargos activos.
- **Frontend:** sin cambios; pinta `tiposParticipacion` tal como llega.

### [x] P27. Contexto de cargo `GUARDIA`/`CONSERJE` (frontend) — ✅ Implementado
- **Issue:** https://github.com/JhonayoDev/comunidad-frontend/issues/50 (bug, Project 3)
- **Dónde:** `src/stores/authStore.js` (`CARGO_LABELS` local con 5 cargos, `contextos`,
  `seleccionarCondominio`) y `portalResidente()` en `useNavigation.js`.
- **Qué pasaba:** `GUARDIA`/`CONSERJE` tienen `rolContextual='GUARDIA'`, pero no había etiqueta ni
  contexto → la píldora caía en "Residente" y el usuario veía el portal de residente.
- **Implementado:** la lógica se movió a `src/utils/contextoParticipacion.js`
  (`CONTEXTO_POR_CARGO`, `CONTEXT_DASHBOARDS`, `construirContextos`, `contextoInicial`): `GUARDIA` y
  `CONSERJE` comparten el contexto `guardia` (dashboard `GuardiaDashboard`), `JARDINERO` y
  `MANTENCION` el de `trabajador`, y el comité conserva el suyo; las etiquetas salen de
  `src/data/cargos.js` (sin catálogo duplicado). `portalResidente()` mapea `guardia` → `"GUARDIA"`,
  `navItems`/`groupedNavItems` usan `NAV_ITEMS_BY_ROLE.GUARDIA`, `contextosDeRuta` incluye las rutas
  de guardia y `useBottomNav` respeta ese portal. Un `watch` sobre `contextos` mantiene
  `activeContext` válido al cambiar o restaurar condominio. Tests nuevos:
  `contextoParticipacion.test.js` y `authStore.contextos.test.js` (9 cargos, residencial+cargo y
  corrección de `activeContext`) + casos del guard en `navigationGuard.test.js` y `useNavigation.test.js`.
  Suite **470/470**.
- **QA pendiente (en vivo):** ronda **R3** de `docs/qa/QA_PERMANENTE.md` (caso guía
  `Jorge Andrés Silva Núñez`, cargo `GUARDIA` en *Condominio Los Robles*).

### [x] P28. `/me/condominios` entrega un solo cargo — ✅ Implementado (backend #108/#109 + frontend)
- **Issues:** https://github.com/JhonayoDev/briku/issues/108 y PR https://github.com/JhonayoDev/briku/pull/109 (fusionado)
- **Dónde estaba:** `CondominioAccessService.cargoEnCondominio()`/`contexto()` (`cargos.stream().findFirst()`),
  `CondominioResumen` (`cargo`/`rolContextual` únicos) y `CargoService.resolverRolContextual`
  (priorizaba `ADMINISTRADOR`).
- **Qué pasaba:** una persona con **dos cargos activos** solo recibía uno. Caso real en dev:
  `juan ramirez` (*Vista Horizonte*) tiene `ADMINISTRADOR` (2026-09-10) y `CONSERJE` (2026-11-20)
  activos; el header mostraba "Residente" y "Administrador", sin píldora de conserje ni menú de
  guardia.
- **Backend (decisión):** `GET /me/condominios` ahora expone `cargos` (todos los cargos activos, en
  orden estable del enum `CargoCondominio`) y `rolesContextuales` (portales derivados
  `ADMINISTRADOR`/`GUARDIA`/`TRABAJADOR`, deduplicados). `cargo` pasa a ser el primero de `cargos`
  y `rolContextual` se conserva. Sin cargos → `cargos: []` y `rolesContextuales: []`.
- **Frontend alineado:** `src/utils/contextoParticipacion.js` acepta `cargos` y `rolesContextuales`
  (`cargosActivos`/`rolesPortal`, una píldora por espacio con dedupe); la píldora usa la etiqueta
  real del cargo (`CONSERJE` → **Conserje**, `JARDINERO` → **Jardinero**, `MANTENCION` →
  **Mantención**) aunque el portal compartido siga siendo `guardia`/`trabajador`. `authStore` expone
  `condominioActualCargos`/`condominioActualRolesContextuales`; `useNavigation` valida
  `meta.cargos`/roles contra las listas y, para roles base distintos de `RESIDENTE`, el **menú y la
  bottom nav siguen el espacio operativo activo** (p. ej. un administrador externo con cargo
  `CONSERJE` ve el menú de guardia al elegir esa píldora). `residente`/`administrador` conservan el
  menú del rol base para no cambiar el comportamiento de los administradores externos.
- **QA pendiente (en vivo):** ronda **R3** de `docs/qa/QA_PERMANENTE.md` con Juan Ramírez
  (*Vista Horizonte*): píldoras **Residente · Administrador · Conserje**, y al elegir Conserje el
  menú/bottom nav y Home de guardia.

### [ ] P29. `/personas` expone un solo cargo (el resto se pierde en la vista Personas)
- **Issue:** https://github.com/JhonayoDev/briku/issues/110 (bug, Project 3)
- **Dónde:** `PersonaCondominioService` (listado ~165 y detalle ~213) usa `cargos.stream().findFirst()`
  para `PersonaResumenResponse.cargo` y `PersonaDetalleResponse.cargo`; sin `ORDER BY`, el cargo
  mostrado depende de Postgres.
- **Qué pasa:** tras asignarle a `juan ramirez` (*Vista Horizonte*) `TESORERO` y `SECRETARIO`, la
  vista **Personas** mostraba un solo Tag de cargo (**Secretario**) mientras el header ya mostraba
  todas las píldoras (briku#108/#109): `tiposParticipacion` sí traía `PROPIETARIO`,
  `ADMINISTRACION` y `TRABAJADOR`, pero no distingue qué cargos los generan.
- **Frontend (workaround ya aplicado):** `PersonasView` cruza el listado con
  `GET /condominios/{cid}/miembros` (`miembrosService.listar`, mismo permiso `PERSONA_VER`, una fila
  por cargo activo) y muestra **un Tag por cargo** en tabla, cards y detalle. Helpers en
  `src/utils/personaCargos.js` con fallback al `cargo` único si el cruce falla (catch +
  `console.error`), y la búsqueda local indexa los nombres de cargo.
- **Backend propuesto:** `List<String> cargos` en `PersonaResumenResponse`/`PersonaDetalleResponse`
  (orden estable del enum, `cargo` = primero), reutilizando la derivación de
  `CondominioAccessService`. Cuando exista, se puede retirar la petición extra del frontend.
- **QA pendiente (en vivo):** ronda **R2** de `docs/qa/QA_PERMANENTE.md` con la persona de 4 cargos.

### [ ] P30. Unidades: contadores por casa y datos de vínculo en el detalle (opcional, mejora)
- **Contexto:** la nueva vista `Unidades` es una consulta operativa (no CRUD). Hoy funciona **sin
  cambios de backend** con 5 listados paralelos al entrar (`unidades`, `estacionamientos`,
  `bodegas`, `espacios-comunes`, `vehiculos`) y **1 request por casa al expandirla**
  (`GET /unidades/{id}/vinculos`, cacheado en memoria). El panel de la unidad `CONDOMINIO` se arma
  con esos mismos índices y no hace peticiones.
- **Qué falta (opcional, no bloquea):**
  1. `UnidadResumenResponse` no trae contadores (`personas`, `vehiculos`, `estacionamientos`,
     `bodegas`) ni `sectorId`; la vista los deriva de los índices y deja "Ver personas" hasta
     expandir. Con contadores se podría mostrar el resumen sin abrir la casa.
  2. `UnidadDetalleResponse.PersonaEnUnidad` no trae `vinculoId`, `esResponsable` ni
     `recibeNotificaciones`; por eso la vista usa `/vinculos` en vez del detalle. Si se agregan,
     el detalle de la unidad bastaría para editar/quitar personas.
- **Impacto:** solo rendimiento/UX; no hay datos mock ni N+1 al cargar la lista. Si se implementa,
  retirar el request de expansión y la caché local.
- **Relación con Arriendos (fase 2):** la vista `/arriendos` arma los tratos con
  `propietario`/`arrendatarioEfectivo`/`arrendatariosFuturos` de cada bien (3 listados, sin N+1) y
  pide el historial completo por bien con `GET /{id}/vinculos`. No hay un listado global de
  vínculos cerrados; si se quiere una bandeja histórica o métricas de arriendos se necesita un
  endpoint propio. Ver **F6**.
- **Permisos (decisión vigente, sin cambio de backend):** `PRESIDENTE`/`SECRETARIO` tienen
  `UNIDAD_VER`, `VINCULO_VER`, `VEHICULO_VER` y `PERSONA_EDITAR`, pero **no**
  `VINCULO_ELIMINAR`, `PERSONA_ELIMINAR` ni `VEHICULO_CREAR/EDITAR/ELIMINAR`. La vista oculta esas
  acciones según `auth.permisos`; el `ADMINISTRADOR` las ve. No se amplían cargos: si se necesita
  que el comité quite vehículos, se otorga el permiso en vivo.

## Pendientes de verificación (QA)

### [x] Q1. Polling metrics reemplaza SSE (verificado dev) — pendiente staging/prod
- **Backend:** `3b2a52d`/`f6aa312`/`3efab9e` deprecó y eliminó `DashboardStreamController`/`ResidenteDashboardStreamController` y 5 tests asociados.
- **Frontend:** `d7f0f0b` migró a polling 30s/60s (`useDashboardMetrics`/`useResidenteMetrics`).
- **Checklist staging/prod (actualizado):** verificar `GET /dashboard/metrics` y `GET /residente/metrics` con `Cache-Control: no-cache` (conteos frescos), 403 sin módulo, `GET /notificaciones/stream` intacto, y que `MainLayout` no abre streams operativos.
- **Histórico SSE:** `verificacion-sse-staging-prod.md` archivado para dashboard/residente; vigente solo para notificaciones.

### [ ] Q2. Reproducir pantalla blanca PWA iOS
- **Instrumentado:** `frontendErrorReporter` + beacons `__frontend-error`/`__frontend-boot`.
- **Qué falta:** reproducir en el iPhone PWA con el build instrumentado y leer
  `comunidad:html-loaded`, `comunidad:frontend-hitos` y `comunidad:frontend-errors`.

### [ ] Q3. Verificar todas las vistas contra la API real
- **Qué falta:** pase de verificación de las vistas contra la API real.

## Pendientes del frontend (sin backend)

### [ ] F1. Pasos 2-5 del wizard de configuración del administrador
- `useSetupConfiguracion` define `accesos`/`areas-comunes`/`cargos`/`personal` como
  `EnConstruccionView`. El CRM de datos (soft delete `PATCH .../desactivar`) es el paso
  natural para conectar una vista `GestionDatosView` con `PlanillaDatos.vue`.

### [ ] F2. Migrar vistas legacy daisyUI a PrimeVue
- `GestionesView`, `EncomiendasView`, `SolicitudesView`.

### [ ] F3. Reconectar `SolicitudesView.vue`, `PermisosMatrixView.vue`, `CargosPermisosView.vue`
- Los archivos `.vue` se conservan; reconectarlos cuando existan los endpoints de P7 y P4.

### [ ] F4. Vistas CRUD de Estacionamientos y Bodegas (NUEVO — gap tras V57-V59)
- Estacionamientos (`/estacionamientos`) y bodegas (`/bodegas`) son entidades independientes
  (V57-V59) con CRUD + vínculos: `GET/POST`, `GET/PUT/{id}`, `PATCH/{id}/desactivar`,
  `GET/POST /{id}/vinculos` (`tipo` `TipoVinculoEstacionamiento`, `unidadId`, `fechaInicio/Fin`)
  y `PATCH /{id}/vinculos/{vinculoId}/desactivar`. Permisos `UNIDAD_VER/CREAR/EDITAR/ELIMINAR`.
- **Frontend (parcial):** ya existen `estacionamientosService.js`/`bodegasService.js` (CRUD,
  `vinculos`, `vincular`, `desvincular`) y se consumen en la vista **Arriendos** y en el detalle de
  `/unidades`. **Falta** la vista CRUD dedicada (hoy se crean en el wizard y se consultan en
  Unidades/Arriendos). Al implementarla, reemplazar la nota informativa de `UnidadesView.vue`
  ("entidades independientes, no se registran aquí") por enlaces a las nuevas vistas.
- La vinculación vehículo→estacionamiento (obsoleta) se eliminó de `VehiculosView.vue` y
  `vehiculosService.js` (los endpoints no existen en `VehiculoController`).

### [ ] F6. Arriendos fase 2 (fuera del alcance actual, requiere contrato)
- **Issue #52 (frontend, ya implementado):** un bien **sin dueño no se arrienda**; el aviso y
  los botones "Declarar dueño" enlazan a `/bienes?pendientes=1`, y los tratos legacy sin dueño
  se muestran separados como "Datos pendientes" (no cuentan como contratos). No requiere cambios
  de backend: el guard es de UI + composable y el backend ya rechaza el alta sin propietario.
- La vista `/arriendos` registra el trato (bien, casas, vigencia) usando los endpoints de
  vínculos existentes. Para la siguiente fase faltan:
  1. **Monto y cobro**: `montoMensual`/moneda en `VinculoEstacionamiento`/`VinculoBodega` y su
     cargo financiero (gasto/cargo adicional recurrente). Hoy el trato es solo constancia.
  2. **Uso del bien**: distinguir “residente” vs “visita” como atributo del estacionamiento (hoy
     se infiere por el prefijo `EV-`; un flag en el DTO evitaría depender del nombre).
  3. **Autoservicio del propietario**: que el residente declare su propio trato y quede
     `PENDIENTE` de aprobación administrativa.
  4. **Bienes en el portal residente**: exponer en `/dashboard/residente` los estacionamientos y
     bodegas de sus unidades con rol y vigencia (hoy solo se ven en Unidades/Arriendos).
  5. **Cambio de propiedad** del bien entre casas: hoy se hace desactivando/recreando el vínculo
     `PROPIETARIO` (el backend no tiene endpoint de traspaso).

### [ ] F5. Manejo global de demoras de respuesta (timeout) — revisar cómo tratarlo (NUEVO)
- **Caso ejemplo (2026-08-16):** al guardar estacionamientos en el wizard (fase 5, reedición),
  `enviar()` de `useSetupEntidades.js` lanzó `AxiosError: timeout of 10000ms exceeded`
  (`console.error` en línea 487). Al reintentar, guardó bien.
- **Diagnóstico:** la instancia axios global (`src/services/api.js:11`) tiene `timeout: 10000`.
  `enviar()` hace una cadena de requests secuenciales (batch + PUTs + PATCHes), cada uno con ese
  tope. Causa más probable: **cold start del backend remoto** (`apicomunidad.ideaspace.dpdns.org`)
  — el primer request tras inactividad superó los 10s; al reintentar el servidor ya estaba tibio.
  El batch es atómico (todo-o-nada), por lo que el intento con timeout no creó nada y el reintento
  con los mismos nombres funcionó. En reedición los PUT/PATCH son idempotentes → reintentar es seguro.
- **Pendiente de decidir (global, no solo este caso):**
  - ¿Extender el timeout por request a los endpoints batch (`crearEstacionamientosBatch`,
    `crearBodegasBatch`, `crearSectoresBatch`, `crearUnidadesBatch`) con `{ timeout: 30000 }`?
  - ¿Mensaje distinto ante timeout en `enviar()` (detectar `e.code === 'ECONNABORTED'` +
    `/timeout/` en `e.message`) en vez del genérico "No se pudieron guardar..."?
  - ¿Política global de timeouts/retry en `api.js`? (NO auto-reintento del batch: no es
    idempotente y un reintento automático podría duplicar si el primer intento commiteó).
- **Impacto:** wizard de estacionamientos/bodegas (fase 5) y wizard paso 1 de unidades (batch).

### [ ] F5. Comunicados vs notificaciones y gating de navegación (decisión pendiente)
- `COMUNICADO_VER` ya existe en el catálogo backend (V86) y en `permisosCatalogo.js`, pero
  **ningún endpoint lo consume**: `AnuncioController.listarActivos` exige `NOTIFICACION_VER`, que
  los roles `TRABAJADOR`/`PROVEEDOR` no tienen. En el portal staff el card de comunicados muestra
  "No hay comunicados vigentes" aunque existan, y el ítem de nav "Notificaciones" se ve pero la API
  responde `403`.
- **Decisión pendiente:** (a) ocultar el card/ítem sin `NOTIFICACION_VER`, (b) mostrar un aviso
  "canal en construcción", o (c) pedir al backend que `listarActivos` acepte `COMUNICADO_VER` y
  separar el envío de comunicados (feature futura con filtros por audiencia). No crear una vista
  nueva hasta que exista el contrato.
- **Relacionado (Ley 21.719):** al listar `estado=TODOS` aparecen membresías `INACTIVO` sin
  vínculo; hoy se marcan con Tag **"Sin vínculo"**. Falta definir la anonimización/expurgo de
  personas que dejan el condominio (no hay endpoint de anonimización).

## Implementadas (referencia)

| Ítem | Estado |
| --- | --- |
| Capacidad de unidades por tipo (V51) — `SOLICITUD_CAPACIDAD_UNIDADES_POR_TIPO.md` | ✅ Implementado |
| Endpoint `GET /condominios/{id}/capacidad-unidades` (V60) — `SOLICITUD_ENDPOINT_CAPACIDAD_UNIDADES.md` | ✅ Implementado |
| Motor de Notificaciones V2 — `SOLICITUD_MOTOR_NOTIFICACIONES_V2.md` | ✅ Implementado |
| Stream SSE de encomiendas del residente — `SOLICITUD_STREAM_ENCOMIENDAS_RESIDENTE.md` | ✅ Implementado |
| Snapshot inicial SSE — `SOLICITUD_SNAPSHOT_INICIAL_SSE.md` | ✅ Implementado |
| Detección de cuenta activada (V52) — `SOLICITUD_DETECCION_CUENTA_ACTIVADA.md` | ✅ Implementado |
| Ordenamiento de auditoría — `SOLICITUD_ORDENAMIENTO_AUDITORIA.md` | ✅ Implementado |
| Planes inactivos + reactivación — `SOLICITUD_PLANES_INACTIVOS_REACTIVAR.md` | ✅ Implementado |
| Plantillas globales superadmin — `SOLICITUD_PLANTILLAS_GLOBALES_SUPERADMIN.md` | ✅ Implementado |
| Batch de unidades y sectores — `SOLICITUD_BATCH_UNIDADES_SECTORES.md` (P9) | ✅ Implementado |
| Entidad `Piso` (catálogo de pisos) — `SOLICITUD_ENTIDAD_PISOS.md` (P15, V66) | ✅ Implementado |
| Importación de la planilla de integrantes — `SOLICITUD_IMPORTACION_PLANILLA_V3.md` (P2, V67) | ✅ Implementado |
| Polling operativo/residente reemplaza SSE — `3b2a52d`/`f6aa312`/`3efab9e` + `d7f0f0b` | ✅ Implementado |
| Email por condominio modelo/routing — V71-V74 (`AdminEmailConfigController`) | ✅ Implementado (F3) |
| Anuncio async fan-out — `b1b0538` Plan A | ✅ Backend / ✅ Frontend compatible |
