<script setup>
import { computed, ref, watch } from "vue";
import Dialog from "primevue/dialog";
import Button from "primevue/button";
import Select from "primevue/select";
import Message from "primevue/message";
import Tag from "primevue/tag";
import {
  BIEN_SIN_DUENO,
  TIPO_BIEN_BODEGA,
  TIPO_BIEN_ESTACIONAMIENTO,
} from "@/utils/conflictosBienes";

const props = defineProps({
  visible: { type: Boolean, default: false },
  conflictos: { type: Array, default: () => [] },
});

const emit = defineEmits(["update:visible", "confirmar"]);

// decisiones[clave] = { casa } | { sinDueno: true }
const decisiones = ref({});

function decisionInicial(conflicto) {
  const registrado = (conflicto.candidatos || []).find((c) => c.registrado);
  // Si el bien ya está registrado en una casa, el wizard no puede traspasarlo:
  // la única acción es quitar la declaración nueva.
  if (registrado) return { casa: registrado.casa };
  return null;
}

function reiniciar() {
  const mapa = {};
  for (const c of props.conflictos || []) {
    const inicial = decisionInicial(c);
    if (inicial) mapa[c.clave] = inicial;
  }
  decisiones.value = mapa;
}

watch(
  () => props.visible,
  (v) => {
    if (v) reiniciar();
  },
  { immediate: true },
);

watch(
  () => props.conflictos,
  () => {
    if (props.visible) reiniciar();
  },
);

const opcionesDe = (conflicto) => {
  const opciones = (conflicto.candidatos || []).map((c) => ({
    label: c.condominio
      ? "Condominio (no arrendable)"
      : `Casa ${c.casa}${c.personas?.length ? ` · ${c.personas.join(", ")}` : ""}${
          c.registrado ? " (registrada)" : ""
        }`,
    value: c.casa,
  }));
  return [
    ...opciones,
    { label: "Dejar sin dueño (asignar en Bienes)", value: BIEN_SIN_DUENO },
  ];
};

function valorDe(conflicto) {
  const d = decisiones.value[conflicto.clave];
  if (!d) return null;
  return d.sinDueno === true ? BIEN_SIN_DUENO : d.casa;
}

function onCambio(conflicto, valor) {
  if (valor === null || valor === undefined) {
    delete decisiones.value[conflicto.clave];
    return;
  }
  decisiones.value = {
    ...decisiones.value,
    [conflicto.clave]:
      valor === BIEN_SIN_DUENO ? { sinDueno: true } : { casa: valor },
  };
}

const completa = computed(() =>
  (props.conflictos || []).every((c) => {
    const d = decisiones.value[c.clave];
    if (!d) return false;
    if (d.sinDueno === true) return true;
    return (c.candidatos || []).some((x) => x.casa === d.casa);
  }),
);

const etiquetaTipo = (tipo) =>
  tipo === TIPO_BIEN_BODEGA ? "Bodega" : "Estacionamiento";

const esEstacionamiento = (conflicto) =>
  conflicto.tipo === TIPO_BIEN_ESTACIONAMIENTO;

const casaRegistrada = (conflicto) =>
  (conflicto.candidatos || []).find((c) => c.registrado) || null;

const registradoEsCondominio = (conflicto) =>
  casaRegistrada(conflicto)?.condominio === true;

function confirmar() {
  if (!completa.value) return;
  emit("confirmar", { ...decisiones.value });
  emit("update:visible", false);
}
</script>

<template>
  <Dialog
    :draggable="false"
    :visible="visible"
    modal
    header="Bienes declarados en más de una casa"
    :style="{ width: 'min(44rem, 94vw)' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="flex flex-col gap-4">
      <Message severity="warn" :closable="false" class="m-0">
        La planilla declara <strong>propiedad</strong>: cada estacionamiento o
        bodega pertenece a una sola casa. Los arriendos entre casas se registran
        en <router-link :to="{ name: 'Arriendos' }" class="font-semibold underline">Arriendos</router-link>,
        no aquí.
      </Message>

      <div
        v-for="c in conflictos"
        :key="c.clave"
        class="flex flex-col gap-2 p-3 border border-border rounded-lg"
      >
        <div class="flex items-center gap-2 flex-wrap">
          <Tag
            :value="etiquetaTipo(c.tipo)"
            :severity="esEstacionamiento(c) ? 'info' : 'secondary'"
            size="small"
          />
          <strong class="text-base">{{ c.nombre }}</strong>
          <span class="text-xs text-text-muted">
            declarado en {{ c.casas.length }} casas
          </span>
        </div>

        <p v-if="registradoEsCondominio(c)" class="text-sm text-text-muted m-0">
          <strong>{{ c.nombre }}</strong> pertenece al condominio (por ejemplo,
          un estacionamiento de visitas <code>EV-*</code>). No puede asignarse a
          una casa; su declaración se quitará del borrador.
        </p>
        <p v-else-if="c.registrado" class="text-sm text-text-muted m-0">
          Ya está registrado como propiedad de la casa
          <strong>{{ casaRegistrada(c)?.casa }}</strong>. La declaración de las
          otras casas no se guardará. Para cambiar el dueño, usa
          <strong>Configuración → Bienes</strong>.
        </p>
        <p v-else class="text-sm text-text-muted m-0">
          ¿A qué casa pertenece? Las demás declaraciones se quitarán del
          borrador.
        </p>

        <Select
          :modelValue="valorDe(c)"
          :options="opcionesDe(c)"
          optionLabel="label"
          optionValue="value"
          placeholder="Elige la casa dueña"
          class="w-full"
          :disabled="c.registrado"
          @update:modelValue="onCambio(c, $event)"
        />

        <p v-if="valorDe(c) === BIEN_SIN_DUENO" class="text-xs text-text-muted m-0">
          {{ c.nombre }} quedará sin dueño. Asígnalo después en
          <strong>Configuración → Bienes</strong>.
        </p>
      </div>

      <p class="text-xs text-text-muted m-0">
        Si la otra casa usa el bien, regístralo como arriendo en
        <router-link :to="{ name: 'Arriendos' }" class="underline">Arriendos</router-link>
        una vez confirmada la casa dueña.
      </p>
    </div>

    <template #footer>
      <div class="flex justify-end gap-2">
        <Button
          label="Cancelar"
          severity="secondary"
          variant="text"
          @click="emit('update:visible', false)"
        />
        <Button
          label="Confirmar casa dueña"
          icon="pi pi-check"
          :disabled="!completa"
          @click="confirmar"
        />
      </div>
    </template>
  </Dialog>
</template>
