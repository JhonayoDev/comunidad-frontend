<script setup>
import { computed } from "vue";
import Dialog from "primevue/dialog";
import Button from "primevue/button";
import Tag from "primevue/tag";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import {
  estadoTrato,
  formatearRango,
  labelEstadoTrato,
  labelTipoBien,
  severityEstadoTrato,
} from "@/utils/arriendos";

const props = defineProps({
  visible: { type: Boolean, default: false },
  bien: { type: Object, default: null },
  vinculos: { type: Array, default: () => [] },
  cargando: { type: Boolean, default: false },
  error: { type: String, default: "" },
});

const emit = defineEmits(["update:visible", "reintentar"]);

function estadoDe(v) {
  if (v.activo === false) return "FINALIZADO";
  return estadoTrato(v);
}

const timeline = computed(() =>
  (props.vinculos || [])
    .slice()
    .sort((a, b) => String(b.fechaInicio || "").localeCompare(String(a.fechaInicio || ""))),
);
</script>

<template>
  <Dialog
    :draggable="false"
    :visible="visible"
    :header="`Historial · ${bien?.nombre || 'Bien'}`"
    modal
    :style="{ width: '95%', maxWidth: '560px' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="flex flex-col gap-3">
      <p class="text-sm text-text-muted m-0">
        <template v-if="bien">
          {{ labelTipoBien(bien.tipo) }} {{ bien.nombre }}. Dueños y arriendos
          registrados, del más reciente al más antiguo.
        </template>
      </p>

      <Skeleton v-if="cargando" width="100%" height="8rem" />

      <Message v-else-if="error" severity="error" :closable="false">
        <div class="flex flex-wrap items-center gap-2">
          <span>{{ error }}</span>
          <Button
            label="Reintentar"
            icon="pi pi-refresh"
            size="small"
            severity="secondary"
            variant="text"
            @click="emit('reintentar')"
          />
        </div>
      </Message>

      <div
        v-else-if="!timeline.length"
        class="text-sm text-text-subprincipal bg-inset border border-border-soft rounded-lg p-3"
      >
        Este bien todavía no tiene dueños ni arriendos registrados.
      </div>

      <ol v-else class="flex flex-col gap-2 m-0 p-0 list-none">
        <li
          v-for="v in timeline"
          :key="v.id"
          class="flex flex-col gap-1 p-3 rounded-lg bg-inset border border-border-soft"
        >
          <div class="flex flex-wrap items-center gap-2">
            <Tag
              :value="v.tipo === 'PROPIETARIO' ? 'Propietario' : 'Arrendatario'"
              :severity="v.tipo === 'PROPIETARIO' ? 'info' : 'warn'"
              size="small"
            />
            <span class="text-sm font-medium">
              {{ v.tipoUnidad === "DEPARTAMENTO" ? "Depto" : "Casa" }}
              {{ v.unidadNumero }}
            </span>
            <Tag
              :value="labelEstadoTrato(estadoDe(v))"
              :severity="severityEstadoTrato(estadoDe(v))"
              size="small"
            />
          </div>
          <span class="text-xs text-text-muted">
            {{ formatearRango(v.fechaInicio, v.fechaFin) }}
          </span>
        </li>
      </ol>
    </div>

    <template #footer>
      <Button
        label="Cerrar"
        severity="secondary"
        @click="emit('update:visible', false)"
      />
    </template>
  </Dialog>
</template>
