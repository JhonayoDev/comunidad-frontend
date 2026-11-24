<script setup>
import { computed } from "vue";
import { personaPrincipal } from "@/utils/unidadesConsulta";

/**
 * Celda "Personas" de una unidad. Se comporta igual que el chevron de
 * "Detalle": expande/contrae la casa (misma petición cacheada de vínculos).
 *
 * Estados: sin permiso (—), cargando, error (reintenta al pulsar), sin
 * personas ("Ver personas" → "Sin personas") y con personas (conteo +
 * persona principal). Dos variantes para la tabla desktop y la card mobile.
 */
const props = defineProps({
  unidad: { type: Object, required: true },
  vinculos: { type: Array, default: () => [] },
  cargando: { type: Boolean, default: false },
  expandida: { type: Boolean, default: false },
  error: { type: String, default: "" },
  puedeVer: { type: Boolean, default: false },
  variante: {
    type: String,
    default: "tabla",
    validator: (v) => ["tabla", "tarjeta"].includes(v),
  },
  detalleId: { type: String, default: "" },
});

const emit = defineEmits(["toggle"]);

const esTarjeta = computed(() => props.variante === "tarjeta");

const total = computed(() => props.vinculos.length);
const principal = computed(() => personaPrincipal(props.vinculos));

const etiquetaPersonas = computed(() => {
  if (props.error) {
    return `No se pudieron cargar las personas de la unidad ${props.unidad.numero}. Reintentar`;
  }
  const accion = props.expandida ? "Ocultar" : "Ver";
  return `${accion} las personas y vehículos de la unidad ${props.unidad.numero}`;
});

const ayuda = computed(() => {
  if (props.error) return `${props.error} Pulsa para reintentar.`;
  return props.expandida
    ? "Ocultar el detalle de la unidad"
    : "Ver las personas y vehículos de la unidad";
});

function alternar() {
  emit("toggle", props.unidad);
}
</script>

<template>
  <span v-if="!puedeVer" class="text-xs text-text-muted">—</span>
  <button
    v-else
    type="button"
    class="flex cursor-pointer rounded-md text-left transition-colors hover:bg-emphasis focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    :class="
      esTarjeta
        ? '-my-0.5 w-full min-w-0 items-center justify-between gap-2 self-start py-0.5'
        : '-mx-1 w-[calc(100%+0.5rem)] flex-col gap-0.5 px-1 py-0.5'
    "
    :aria-expanded="expandida"
    :aria-controls="expandida ? detalleId : undefined"
    :aria-label="etiquetaPersonas"
    :title="ayuda"
    @click="alternar"
  >
    <!-- Cargando -->
    <span
      v-if="cargando"
      class="flex items-center gap-1 text-xs text-text-muted"
    >
      <i class="pi pi-spin pi-spinner text-[10px]" aria-hidden="true" />
      Cargando…
    </span>

    <!-- Error de carga -->
    <template v-else-if="error">
      <span
        class="flex w-full min-w-0 items-center justify-between gap-2 text-xs"
      >
        <span class="flex min-w-0 items-center gap-1 text-warning">
          <i
            class="pi pi-exclamation-triangle text-[10px]"
            aria-hidden="true"
          />
          <span class="truncate">No se pudo cargar</span>
        </span>
        <i
          class="pi text-[10px] text-text-muted"
          :class="expandida ? 'pi-chevron-up' : 'pi-chevron-down'"
          aria-hidden="true"
        ></i>
      </span>
      <span v-if="!esTarjeta" class="text-[11px] text-text-subtle">
        Pulsa para reintentar
      </span>
    </template>

    <!-- Con personas -->
    <template v-else-if="total">
      <span
        class="flex w-full min-w-0 items-center justify-between gap-2"
        :class="{ 'text-xs': esTarjeta }"
      >
        <span class="truncate">
          <template v-if="esTarjeta">
            {{ total }} · {{ principal?.personaNombre }}
          </template>
          <template v-else>
            {{ total }} {{ total === 1 ? "persona" : "personas" }}
          </template>
        </span>
        <i
          class="pi shrink-0 text-[10px] text-text-muted"
          :class="expandida ? 'pi-chevron-up' : 'pi-chevron-down'"
          aria-hidden="true"
        ></i>
      </span>
      <span
        v-if="!esTarjeta"
        class="w-full truncate text-xs text-text-muted"
        :title="principal?.personaNombre"
      >
        {{ principal?.personaNombre }}
      </span>
    </template>

    <!-- Sin personas -->
    <span
      v-else
      class="flex w-full items-center justify-between gap-2 text-xs text-text-muted"
    >
      {{ expandida ? "Sin personas" : "Ver personas" }}
      <i
        class="pi shrink-0 text-[10px]"
        :class="expandida ? 'pi-chevron-up' : 'pi-chevron-down'"
        aria-hidden="true"
      ></i>
    </span>
  </button>
</template>
