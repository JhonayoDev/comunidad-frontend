#!/usr/bin/env bash
# Puertas de calidad del módulo Finanzas (FRONTEND).
# Uso:  scripts/verificar-finanzas.sh [--issue F0-14] [--tests ruta1,ruta2] [--sin-lint]
# Variable: BASE = rama base para comparar (por defecto la rama de integración: origin/develop)
set -uo pipefail

resolver_base() {
  local r
  for r in origin/develop develop origin/main main origin/master master; do
    git rev-parse --verify --quiet "$r" >/dev/null 2>&1 && { echo "$r"; return 0; }
  done
  return 1
}
if [ -n "${BASE:-}" ]; then
  git rev-parse --verify --quiet "$BASE" >/dev/null 2>&1 || { echo "Rama base inexistente: $BASE"; exit 2; }
else
  BASE="$(resolver_base)" || { echo "No se pudo detectar la rama base (¿falta git fetch?)"; exit 2; }
fi
ISSUE=""; TESTS=""; LINT=1
while [ $# -gt 0 ]; do
  case "$1" in
    --issue) ISSUE="$2"; shift 2;;
    --tests) TESTS="$2"; shift 2;;
    --sin-lint) LINT=0; shift;;
    *) echo "Opción desconocida: $1"; exit 2;;
  esac
done

FALLAS=0
ok()    { echo "PASS  $1"; }
falla() { echo "FAIL  $1"; shift; for l in "$@"; do echo "      $l"; done; FALLAS=$((FALLAS+1)); }
aviso() { echo "WARN  $1"; shift; for l in "$@"; do echo "      $l"; done; }

cambiados() {
  { git diff --name-only "$BASE"...HEAD 2>/dev/null
    git diff --name-only 2>/dev/null
    git diff --cached --name-only 2>/dev/null
    git ls-files -o --exclude-standard 2>/dev/null; } | sort -u | grep -v '^$' || true
}
CAMBIADOS="$(cambiados)"
FIN="$(echo "$CAMBIADOS" | grep -E '^src/(views/finanzas|views/residente/(MisDeudas|EstadoCuenta)|composables/.*(finanz|cobro|pago|cargo|deuda)|services/.*(finanz|cobro|pago))' | grep -E '\.(vue|js)$' || true)"
FIN_EXISTENTES=""; for f in $FIN; do [ -f "$f" ] && FIN_EXISTENTES="$FIN_EXISTENTES $f"; done

# 1. Allowlist del issue
if [ -n "$ISSUE" ]; then
  AL="docs/finanzas/issues/$ISSUE.allowlist"
  if [ ! -f "$AL" ]; then falla "Allowlist: no existe $AL"
  else
    glob_a_regex() { printf '%s' "$1" | sed -e 's/[.[\^$+?(){}|]/\\&/g' -e 's/\*\*/\x01/g' -e 's/\*/[^\/]*/g' -e 's/\x01/.*/g'; }
    PATRONES="docs/finanzas/ESTADO.md"$'\n'"docs/finanzas/issues/**"
    while IFS= read -r l; do
      l="$(echo "$l" | sed -e 's/#.*//' -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
      [ -z "$l" ] && continue
      PATRONES="$PATRONES"$'\n'"$l"
    done < "$AL"
    REGEX="^($(echo "$PATRONES" | while IFS= read -r g; do glob_a_regex "$g"; echo; done | grep -v '^$' | paste -sd'|' -))\$"
    FUERA="$(echo "$CAMBIADOS" | grep -vE "$REGEX" || true)"
    if [ -n "$FUERA" ]; then falla "Allowlist: archivos fuera de lo permitido ($ISSUE)" $FUERA
    else ok "Allowlist respetada ($ISSUE)"; fi
  fi
else aviso "Allowlist: no se indicó --issue (no se comprobó el alcance)"; fi

# 2. Dinero: sin formateo manual fuera de utils/moneda.js (F1)
R="$( [ -n "$FIN_EXISTENTES" ] && grep -nE 'toLocaleString|Intl\.NumberFormat|style:[[:space:]]*"currency"' $FIN_EXISTENTES | head -10 || true)"
[ -n "$R" ] && falla "Dinero: usar utils/moneda.js, MoneyText y MoneyInput" "$R" || ok "Sin formato de dinero manual"

# 3. InputNumber para montos (F1)
R="$( [ -n "$FIN_EXISTENTES" ] && grep -nE '<InputNumber' $FIN_EXISTENTES | head -10 || true)"
[ -n "$R" ] && falla "Usar MoneyInput en lugar de InputNumber en pantallas financieras" "$R" || ok "Sin InputNumber para montos"

# 4. Errores invisibles (F2)
R="$( [ -n "$FIN_EXISTENTES" ] && grep -nE 'console\.error' $FIN_EXISTENTES | head -10 || true)"
[ -n "$R" ] && falla "Mostrar el error al usuario (no solo console.error)" "$R" || ok "Sin errores solo en consola"

# 5. Escrituras sin Idempotency-Key (F3)
SINIDEM=""
for f in $FIN_EXISTENTES; do
  if grep -qE 'api\.(post|put|patch|delete)\(' "$f" && ! grep -qE 'Idempotency-Key|useIdempotencia' "$f"; then SINIDEM="$SINIDEM $f"; fi
done
[ -n "$SINIDEM" ] && falla "Escrituras financieras sin Idempotency-Key" $SINIDEM || ok "Escrituras con Idempotency-Key"

# 6. Componentes PrimeVue sin importar (F6) en archivos .vue cambiados
SINIMP=""
for f in $(echo "$CAMBIADOS" | grep '\.vue$' || true); do
  [ -f "$f" ] || continue
  for c in Button Card Select InputText InputSwitch Message Skeleton Tag Dialog Checkbox MultiSelect Textarea Paginator DatePicker; do
    if grep -qE "<$c[ >/]" "$f" && ! grep -qE "import[[:space:]]+$c[[:space:]]+from[[:space:]]+[\"']primevue/" "$f"; then SINIMP="$SINIMP $f:$c"; fi
  done
done
[ -n "$SINIMP" ] && falla "Componentes PrimeVue usados sin importar" $SINIMP || ok "Imports de PrimeVue completos"

# 7. Lint, estándar de botones y pruebas
tiene_script() { node -e "process.exit(((require('./package.json').scripts||{})['$1'])?0:1)" 2>/dev/null; }
if [ "$LINT" -eq 1 ]; then
  if tiene_script lint; then
    if SALIDA="$(pnpm -s lint 2>&1)"; then ok "Lint"; else falla "Lint" "$(echo "$SALIDA" | tail -15)"; fi
  else aviso "No hay script lint"; fi
  if tiene_script "verificar:estandar"; then
    if SALIDA="$(pnpm -s verificar:estandar 2>&1)"; then ok "Estándar de botones"; else falla "Estándar de botones" "$(echo "$SALIDA" | tail -15)"; fi
  fi
fi
if [ -n "$TESTS" ]; then
  if SALIDA="$(pnpm -s exec vitest run $(echo "$TESTS" | tr ',' ' ') 2>&1)"; then ok "Tests: $TESTS"
  else falla "Tests fallan: $TESTS" "$(echo "$SALIDA" | tail -30)"; fi
else aviso "No se indicó --tests (no se ejecutaron pruebas)"; fi

echo "-----"
if [ "$FALLAS" -gt 0 ]; then echo "RESULTADO: FAIL ($FALLAS puertas)"; exit 1; fi
echo "RESULTADO: PASS"
