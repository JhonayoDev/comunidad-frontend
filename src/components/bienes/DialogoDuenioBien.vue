<script setup>
import { computed, ref, watch } from "vue";
import Dialog from "primevue/dialog";
import Button from "primevue/button";
import Select from "primevue/select";
import Message from "primevue/message";
import Tag from "primevue/tag";
import { formatearFechaCorta } from "@/utils/arriendos";
import { textoDuenoBien, textoUsoBien } from "@/utils/bienes";

const props = defineProps({
  visible: { type: Boolean, default: false },
  item: { type: Object, default: null },
  casas: { type: Array, default: () => [] },
  // asignar | traspasar | convertir
  modo: { type: String, default: "asignar" },
  // Asignación en masa de varios bienes sin vínculo.
  lote: { type: Boolean, default: false },
  cantidad: { type: Number, default: 0 },
  guardando: { type: Boolean, default: false },
  error: { type: String, default: "" },
});

const emit = defineEmits(["update:visible", "guardar"]);

const seleccion = ref(null);

const opciones = computed(() =>
  (props.casas || []).map((c) => ({ label: c.label, value: c.id })),
);

const esLote = computed(() => props.lote && !props.item);

const titulo = computed(() => {
  if (esLote.value) return "Asignar casa dueña";
  if (props.modo === "traspasar") return "Traspasar el bien";
  if (props.modo === "convertir") return "Convertir en propiedad";
  return "Asignar casa dueña";
});

const textoAccion = computed(() => {
  if (props.modo === "traspasar") return "Traspasar";
  if (props.modo === "convertir") return "Convertir en propiedad";
  return "Asignar";
});

const casaSeleccionada = computed(
  () => opciones.value.find((o) => o.value === seleccion.value) || null,
);

const resumen = computed(() => {
  if (esLote.value) {
    return `${props.cantidad} bien${props.cantidad === 1 ? "" : "es"} sin asignar quedarán como propiedad de la casa elegida desde hoy.`;
  }
  if (!props.item) return "";
  if (props.modo === "traspasar") {
    const actual = textoDuenoBien(props.item) || "sin dueño";
    const nueva = casaSeleccionada.value?.label || "la casa elegida";
    return `${props.item.nombre} · ${props.item.tipoLabel}: ${actual} → ${nueva}. El dueño anterior se cierra el día anterior a hoy y el historial se conserva.`;
  }
  if (props.modo === "convertir") {
    const casa = props.item.casaUso
      ? `${props.item.casaUso.tipo === "DEPARTAMENTO" ? "Depto" : "Casa"} ${props.item.casaUso.numero}`
      : "la casa en uso";
    return `${props.item.nombre} · ${props.item.tipoLabel}: hoy lo usa ${textoUsoBien(props.item) || casa}. Quedará como propiedad de ${casaSeleccionada.value?.label || "la casa elegida"}.`;
  }
  return `${props.item.nombre} · ${props.item.tipoLabel}: quedará como propiedad de ${casaSeleccionada.value?.label || "la casa elegida"} desde hoy.`;
});

function valorInicial() {
  if (props.modo === "convertir") return props.item?.casaUso?.unidadId || null;
  return null;
}

watch(
  () => [props.visible, props.item?.key, props.modo],
  () => {
    if (!props.visible) return;
    seleccion.value = valorInicial();
  },
  { immediate: true },
);

function enviar() {
  if (!seleccion.value) return;
  emit("guardar", seleccion.value);
}
</script>

<template>
  <Dialog
    :draggable="false"
    :visible="visible"
    :header="titulo"
    modal
    :style="{ width: '95%', maxWidth: '520px' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="flex flex-col gap-3">
      <div
        v-if="item || esLote"
        class="rounded-lg border border-border-soft bg-inset p-3 flex flex-col gap-2"
      >
        <div v-if="!esLote" class="flex flex-wrap items-center gap-2">
          <span class="font-semibold">{{ item?.nombre }}</span>
          <Tag :value="item?.tipoLabel" severity="secondary" size="small" />
          <Tag :value="item?.estadoLabel" :severity="item?.severity" size="small" />
        </div>
        <span class="text-sm text-text-muted">{{ resumen }}</span>
        <span
          v-if="modo === 'traspasar' && item?.propietario?.fechaInicio"
          class="text-xs text-text-subtle"
        >
          Dueño actual desde el
          {{ formatearFechaCorta(item.propietario.fechaInicio) }}.
        </span>
      </div>

      <div class="flex flex-col gap-1">
        <label for="bien-casa-duena" class="text-sm font-medium">
          Casa dueña
        </label>
        <Select
          id="bien-casa-duena"
          v-model="seleccion"
          :options="opciones"
          optionLabel="label"
          optionValue="value"
          placeholder="Selecciona la casa"
          filter
          class="w-full"
        />
        <span class="text-xs text-text-subtle">
          Solo casas, departamentos y la unidad del condominio (bienes comunes).
        </span>
      </div>

      <Message
        v-if="modo === 'convertir'"
        severity="warn"
        :closable="false"
      >
        El uso actual deja de figurar como arrendamiento: no se conserva como
        trato. Si era un arriendo real, vuelve a registrarlo en
        <strong>Arriendos</strong>.
      </Message>
      <Message v-else-if="modo === 'traspasar'" severity="info" :closable="false">
        El traspaso cierra al dueño anterior y deja al nuevo desde hoy. Los
        arriendos vigentes del bien no se modifican.
      </Message>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
    </div>

    <template #footer>
      <Button
        label="Cancelar"
        severity="secondary"
        :disabled="guardando"
        @click="emit('update:visible', false)"
      />
      <Button
        :label="textoAccion"
        icon="pi pi-check"
        :loading="guardando"
        :disabled="!seleccion"
        @click="enviar"
      />
    </template>
  </Dialog>
</template>
