# Reglas del módulo Finanzas — FRONTEND (obligatorias en todo issue)

> Rigen también las reglas generales de proceso del backend: **R1–R7** (disciplina), **R25–R30** (calidad, cierre y economía de contexto). Se copian aquí para que el agente no tenga que abrir el otro repositorio.

## Proceso (resumen de R1–R7 y R25–R30)
- Un issue = una sesión. Solo la allowlist (`docs/finanzas/issues/<ID>.allowlist`). Sin refactors, sin dependencias nuevas, sin tocar archivos ajenos.
- Paradas obligatorias: spec ambigua o contradictoria, el contrato del backend difiere del issue, hay que cambiar una decisión, falla un test ajeno, el cambio supera ~400 líneas netas de código de producción (sin contar tests). Registra BLOQUEO en el issue y espera.
- Modo supervisado por defecto: publica tu plan (≤ 8 líneas) y espera "OK".
- Lee solo: estas reglas, `docs/finanzas/ESTADO.md`, el cuerpo del issue (`gh issue view <N> --json title,body`) y su "Lectura obligatoria". Búsquedas con `rg`, salidas truncadas, sin pegar archivos completos.
- Al terminar: `scripts/verificar-finanzas.sh --issue <ID> --tests <rutas>`, actualiza `ESTADO.md` (≤ 40 líneas), commit `[ID] mensaje`, push, PR y DETENTE.
- Chat largo (~25 intercambios): handoff en `ESTADO.md` y pedir chat nuevo.

## Reglas del frontend
- **F1 Dinero:** solo `src/utils/moneda.js`, `MoneyInput` y `MoneyText`. Prohibido `toLocaleString`, `Intl.NumberFormat` o `$` concatenado para montos fuera de `utils/moneda.js`. Los montos son enteros CLP.
- **F2 Errores:** toda escritura muestra el error al usuario (Toast o `Message`) usando el `code` y `fields[]` del backend. Prohibido dejar solo `console.error`.
- **F3 Mutaciones financieras:** sin reintento automático (`retry: 0`) y con `Idempotency-Key` por intención del usuario (`useIdempotencia`): se genera al abrir el formulario, se reutiliza en reintentos y se regenera tras éxito o al cambiar el contenido. Botón deshabilitado mientras hay petición en curso.
- **F4 Datos:** consultas con TanStack Query, `queryKey` con `condominioActualId`, `staleTime` explícito y sin refetch innecesario al cambiar de foco en pantallas financieras. Invalidar tras cada mutación.
- **F5 Permisos:** rutas con `meta.permiso`; ítems de menú vía `puedeAcceder` (considera permiso). Botones según `auth.permisos`.
- **F6 PrimeVue:** importar explícitamente cada componente usado (el repo no registra componentes globales).
- **F7 Botones:** `AppButton` o el estándar de `src/data/estandarBotones.js`; `pnpm verificar:estandar` debe pasar.
- **F8 Listas:** `usePaginacion` + `PageResponse`; en móvil, tarjetas.
- **F9 Archivos:** `useArchivos` (devuelve `fileId`, verifica el PUT presignado y envía `tamanoBytes`). **Excepción:** los endpoints `/archivos/**` NO reciben `Idempotency-Key` (su interceptor no es reintentable: un intento fallido deja la clave inutilizable y el replay no devuelve `fileId`). Los comprobantes usan los endpoints dedicados de finanzas.
- **F10 Configuración por condominio:** copiar el patrón de `ReglasNotificacionView` o `SaasAlmacenamientoView`; **no** `ConfiguracionAlmacenamientoView` (no importa componentes).
- **F11 Contrato:** el contrato del issue manda. Si el backend responde distinto, es BLOQUEO.
- **F12 Pruebas:** utilidades y composables con Vitest; cada pantalla nueva trae al menos un test de vista con el servicio simulado (`vi.mock` del servicio, no de axios).
- **F13 Navegación:** el condominio activo vive en el store; los enlaces y rutas no llevan el condominio en la URL. Si llega una notificación de otro condominio, cambiar de condominio antes de navegar.
- **F14 Estados vacío/carga/error:** `Skeleton` en carga, mensaje en vacío y `Message` en error; nunca pantalla en blanco.
- **F15 Ramas:** la rama base de trabajo es `develop`. Crea `feature/<ID>-<slug>` desde `develop` actualizado (`git switch develop && git pull --ff-only && git switch -c feature/<ID>-<slug>`). El PR va contra `develop` (`gh pr create --base develop`). PROHIBIDO push, merge o PR hacia `main`; sin force-push.
- **Modo lote:** si el chat dice «modo lote», rige docs/finanzas/MODO_LOTE.md (ramas bloque/*) y prevalece sobre F15 en lo que contradiga.
