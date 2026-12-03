<script setup>
import { computed, ref } from "vue";
import Tag from "primevue/tag";
import Button from "primevue/button";
import Message from "primevue/message";

const props = defineProps({
  resumen: { type: Object, default: () => ({}) },
});

const abierto = ref(false);

const porCasa = computed(() => props.resumen?.porCasa || []);
const sinDuenio = computed(() => props.resumen?.sinDuenio || []);
const delCondominio = computed(() => props.resumen?.delCondominio || []);
const conflictos = computed(() => props.resumen?.conflictos || []);

const totalBienes = computed(
  () =>
    (props.resumen?.totalEstacionamientos || 0) +
    (props.resumen?.totalBodegas || 0),
);

const nombresSinDuenio = computed(() =>
  sinDuenio.value.slice(0, 8).map((b) => b.nombre).join(", "),
);
const restantesSinDuenio = computed(() =>
  Math.max(0, sinDuenio.value.length - 8),
);
const nombresCondominio = computed(() =>
  delCondominio.value.slice(0, 8).map((b) => b.nombre).join(", "),
);
const restantesCondominio = computed(() =>
  Math.max(0, delCondominio.value.length - 8),
);

function bienesDeCasa(c) {
  const est = (c.estacionamientos || []).length
    ? `${c.estacionamientos.join(", ")}`
    : "";
  const bod = (c.bodegas || []).length ? `${c.bodegas.join(", ")}` : "";
  return [est, bod].filter(Boolean).join(" · ");
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <Tag
        :value="`${resumen?.totalEstacionamientos || 0} estacionamiento(s)`"
        severity="secondary"
        size="small"
      />
      <Tag
        :value="`${resumen?.totalBodegas || 0} bodega(s)`"
        severity="secondary"
        size="small"
      />
      <Tag
        v-if="sinDuenio.length"
        :value="`${sinDuenio.length} sin dueño`"
        severity="warn"
        size="small"
      />
      <Tag
        v-if="delCondominio.length"
        :value="`${delCondominio.length} del condominio`"
        severity="info"
        size="small"
      />
      <Button
        v-if="porCasa.length"
        :label="abierto ? 'Ocultar detalle' : 'Ver detalle por casa'"
        :icon="abierto ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
        severity="secondary"
        variant="text"
        size="small"
        :aria-expanded="abierto"
        @click="abierto = !abierto"
      />
    </div>

    <p v-if="!totalBienes" class="text-xs text-text-muted m-0">
      Ninguna fila declara estacionamientos ni bodegas. Los bienes creados en el
      wizard de Estacionamientos/Bodegas se asignan a una casa aquí o, después,
      en Configuración → Bienes.
    </p>

    <div v-if="abierto && porCasa.length" class="flex flex-col gap-1">
      <div
        v-for="c in porCasa"
        :key="c.casa"
        class="flex items-start justify-between gap-3 px-2 py-1 rounded border border-border text-sm"
      >
        <span class="font-medium whitespace-nowrap">Casa {{ c.casa }}</span>
        <span class="text-right text-text-muted">{{ bienesDeCasa(c) }}</span>
      </div>
    </div>

    <Message v-if="conflictos.length" severity="warn" :closable="false" class="m-0">
      {{ conflictos.length }} bien(es) declarado(s) en más de una casa. Confirma
      la casa dueña antes de guardar.
    </Message>

    <Message v-if="sinDuenio.length" severity="info" :closable="false" class="m-0">
      <span class="text-sm">
        <strong>{{ sinDuenio.length }} bien(es) sin dueño:</strong>
        {{ nombresSinDuenio }}<template v-if="restantesSinDuenio">
          y {{ restantesSinDuenio }} más</template
        >. Asígnalos en <strong>Configuración → Bienes</strong>.
      </span>
    </Message>

    <p v-if="delCondominio.length" class="text-xs text-text-muted m-0">
      Del condominio (no arrendables): {{ nombresCondominio
      }}<template v-if="restantesCondominio">
        y {{ restantesCondominio }} más</template
      >.
    </p>

    <p class="text-xs text-text-muted m-0">
      Los arriendos entre casas se registran en
      <router-link :to="{ name: 'Arriendos' }" class="underline font-medium">Arriendos</router-link>,
      no en la planilla.
    </p>
  </div>
</template>
