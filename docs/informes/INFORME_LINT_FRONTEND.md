# Informe: adición de ESLint (`pnpm lint`) al frontend — 2026-12-24

## Resumen

El alcance anterior pedía validar con `pnpm lint`, pero el repo no tenía script `lint`, ni ESLint instalado, ni configuración. Se añadió ESLint con `eslint-plugin-vue` (flat config), se ejecutó por primera vez sobre `src/` y se corrigieron todos los hallazgos hasta dejar **0 errores y 0 warnings**.

- Rama: `feature/F0-14-toast-errores-idempotencia` (PR #65)
- Comando nuevo: `pnpm lint` → `eslint src`
- Resultado final: `pnpm lint` sale con código 0 y sin salida de problemas
- Tests: `pnpm test --run` → **52 archivos / 645 tests OK**

## Cambios realizados

### Dependencias (devDependencies) y script

- `eslint` `^10.17.0`
- `eslint-plugin-vue` `^10.14.0`
- `globals` `^17.15.1`
- `package.json`: `"lint": "eslint src"`
- `pnpm-lock.yaml` actualizado con `pnpm add -D`.

### Configuración: `eslint.config.js` (nuevo)

Base: `pluginVue.configs["flat/recommended"]` + `globals.browser`, `ecmaVersion: "latest"`, `sourceType: "module"`. Ignora `dist/`, `dev-dist/`, `node_modules/`, `.agents/`, `public/`, `nueva-implementacion/`, `audit/`.

Reglas desactivadas/ajustadas y motivo:

| Regla | Estado | Motivo |
|---|---|---|
| `vue/attribute-hyphenation` | off | El código usa props camelCase de PrimeVue en plantillas (`optionLabel`, `optionValue`, `totalRecords`, `modelValue`, etc.). |
| `vue/v-on-event-hyphenation` | off | Mismo caso para eventos (`@update:modelValue`). |
| `vue/html-quotes` | `["error", "double", { avoidEscape: true }]` | Permite comillas simples en atributos cuyo valor contiene comillas dobles: `placeholder='{ "type": "service_account", ... }'` en las 3 vistas de almacenamiento. |
| `vue/multi-word-component-names` | off | Hay vistas con nombre de una palabra (`InicioView` etc. se mantienen por convención del repo). |
| `vue/max-attributes-per-line`, `vue/singleline-html-element-content-newline`, `vue/multiline-html-element-content-newline`, `vue/html-self-closing`, `vue/html-indent`, `vue/attributes-order`, `vue/first-attribute-linebreak`, `vue/html-closing-bracket-newline` | off | Reglas de formato/estilo; el repo no tiene Prettier y el código existente no sigue esos defaults. |

No se habilitó `no-console` (el proyecto usa `console.error` en catches como regla de depuración).

### Primera pasada de lint (diagnóstico)

`pnpm lint` reportó **550 problemas: 19 errores, 531 warnings**.

- 474 warnings `vue/attribute-hyphenation` + 49 `vue/v-on-event-hyphenation` (523): ruido de camelCase PrimeVue → silenciado en config.
- 17 errores `vue/no-useless-template-attributes`: `class="..."` sobre `<template #content>` (Vue ignora atributos en `<template>` de slot; esas clases nunca se aplicaron).
- 2 errores `vue/no-ref-as-operand`: bug real en `SetupEntidadesView.vue`.
- 3 warnings `vue/require-default-prop` en `TurnoCard.vue`.
- 3 warnings `vue/html-quotes` (comillas simples del placeholder JSON).
- 1 warning `vue/no-template-shadow` en `GuardiaDashboardView.vue` (`v-for="auth in ..."` sombreaba el `auth` del setup).
- 1 warning por directiva `eslint-disable` sobrante en `frontendErrorReporter.js` (`no-console` no está activo).

### Correcciones aplicadas

1. **Bug real — `src/views/setup/SetupEntidadesView.vue`**: `etiquetas` es un `computed` y se usaba sin `.value` dentro del script (`header: \`Desactivar ${etiquetas.singular}\`` y `partes.push(\`${r.creadas} ${etiquetas.plural} creados\`)`). Producía `[object Object]` en el header del `ConfirmDialog` de desactivación y en el mensaje de resultado. Corregido a `etiquetas.value.singular` / `etiquetas.value.plural`. Las plantillas ya usaban el `.value` automático y no cambian.
2. **`class` inútil en `<template #content>`** (17 ocurrencias, eliminadas; sin cambio visual porque Vue no aplicaba esas clases):
   - `src/views/dashboard/AdminDashboardView.vue` (4)
   - `src/views/superadmin/SaasCondominioDetailView.vue` (5)
   - `src/views/superadmin/SuperAdminDashboardView.vue` (8)
3. **`src/components/bitacora/TurnoCard.vue`**: props `turno`, `accionesLabels` y `confirmMessages` pasaron a `{ type: Object, default: () => ({}) }`. El componente ya usaba optional chaining para las tres, así que los defaults son seguros y eliminan el warning `vue/require-default-prop`.
4. **`src/views/dashboard/GuardiaDashboardView.vue`**: en la lista de autorizaciones pendientes se renombró la variable del `v-for` de `auth` a `autorizacion` (y sus usos en `:key`, `nombre`, `unidadNumero`, `tipo`, `fechaInicio`). Sin cambio de render.
5. **`src/utils/frontendErrorReporter.js`**: eliminado el comentario `// eslint-disable-next-line no-console`, que era una directiva sin efecto porque `no-console` no está habilitado.

## Verificación

- `pnpm lint` → **EXIT 0**, sin errores ni warnings.
- `pnpm test --run` → 52 test files, **645/645 tests OK**.
- `pnpm build` → **no ejecutado** en este cambio (solo se tocaron plantillas/estilos muertos y defaults de props; los tests pasan).
- `pnpm verificar:estandar` → no ejecutado en este cambio; es un chequeo separado (firmas de `<Button>` contra catálogo) y no se modificó.

## Notas para futuros alcances

- Usar `pnpm lint` (ahora existe) como paso previo a `pnpm test --run` / `pnpm build` / `pnpm verificar:estandar`.
- Las reglas de formato que quedaron en `off` son solo cosméticas; si el repo adopta Prettier habría que revisar ese bloque de `eslint.config.js`.
- `vue/html-quotes` quedó en severidad `error` con `avoidEscape`; el resto de reglas de `flat/recommended` trae su severidad por defecto del plugin.
- `pnpm lint` analiza solo `src/` (no `scripts/` ni configs), coherente con el script definido.
