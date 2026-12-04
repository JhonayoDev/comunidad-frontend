<script setup>
import { computed, ref, watch } from "vue";
import Dialog from "primevue/dialog";
import Button from "primevue/button";
import Select from "primevue/select";
import DatePicker from "primevue/datepicker";
import Checkbox from "primevue/checkbox";
import Message from "primevue/message";
import Tag from "primevue/tag";
import {
  DURACIONES_RAPIDAS,
  aISOFecha,
  desdeISOFecha,
  diasEntre,
  disponibilidadBien,
  etiquetaUnidad,
  finDesdeDuracion,
  formatearFechaCorta,
  hoyISO,
  labelTipoBien,
  recursosArrendablesDeUnidad,
  tratosDeBien,
  unidadesArrendatarias,
  validarTrato,
} from "@/utils/arriendos";

const props = defineProps({
  visible: { type: Boolean, default: false },
  unidades: { type: Array, default: () => [] },
  casas: { type: Array, default: () => [] },
  estacionamientos: { type: Array, default: () => [] },
  bodegas: { type: Array, default: () => [] },
  tratos: { type: Array, default: () => [] },
  prellenado: { type: Object, default: null },
  guardando: { type: Boolean, default: false },
  error: { type: String, default: "" },
});

const emit = defineEmits(["update:visible", "guardar", "ir-bienes"]);

const duenoId = ref(null);
const recursoKey = ref(null);
const arrendatarioId = ref(null);
const fechaInicio = ref(null);
const fechaFin = ref(null);
const sinTermino = ref(false);
const duracion = ref(null);
const intentado = ref(false);

const hoy = computed(() => hoyISO());

// Bien apuntado por el prefill (desde Bienes o UnidadDetalle). Si todavía no
// tiene casa dueña, el diálogo no permite registrar el arriendo: se resuelve
// primero en Configuración → Bienes.
const bienPrellenado = computed(() => {
  const pre = props.prellenado || {};
  if (!pre.recursoId) return null;
  const lista =
    pre.tipo === "BODEGA"
      ? props.bodegas
      : pre.tipo === "ESTACIONAMIENTO"
        ? props.estacionamientos
        : [...(props.estacionamientos || []), ...(props.bodegas || [])];
  return (lista || []).find((b) => b?.id === pre.recursoId) || null;
});

const bienSinDueno = computed(
  () => Boolean(bienPrellenado.value && !bienPrellenado.value.propietario),
);

const opcionesDueno = computed(() =>
  (props.casas || props.unidades || [])
    .filter((c) => c?.id && (c.bienes == null || c.bienes > 0))
    .map((c) => ({
      label:
        c.bienes != null
          ? `${etiquetaUnidad(c.tipo)} ${c.numero} · ${c.bienes} bien(es)`
          : `${etiquetaUnidad(c.tipo)} ${c.numero}`,
      value: c.id,
    })),
);

const recursos = computed(() =>
  recursosArrendablesDeUnidad(duenoId.value, {
    estacionamientos: props.estacionamientos,
    bodegas: props.bodegas,
  }),
);

const opcionesRecurso = computed(() =>
  recursos.value.map((r) => ({
    label: `${r.nombre} · ${labelTipoBien(r.tipo)}`,
    value: r.key,
  })),
);

const recurso = computed(
  () => recursos.value.find((r) => r.key === recursoKey.value) || null,
);

const opcionesArrendatario = computed(() =>
  unidadesArrendatarias(props.unidades, duenoId.value).map((u) => ({
    label: `${etiquetaUnidad(u.tipo)} ${u.numero}`,
    value: u.id,
  })),
);

const inicioISO = computed(() => aISOFecha(fechaInicio.value));
const finISO = computed(() => (sinTermino.value ? null : aISOFecha(fechaFin.value)));
const dias = computed(() => diasEntre(inicioISO.value, finISO.value));

const disponibilidad = computed(() =>
  disponibilidadBien(recurso.value, hoy.value),
);

const tratosDelRecurso = computed(() => {
  if (!recurso.value) return [];
  return tratosDeBien(props.tratos, recurso.value.tipo, recurso.value.id);
});

const validacion = computed(() =>
  validarTrato({
    duenoId: duenoId.value,
    tipo: recurso.value?.tipo || null,
    recursoId: recurso.value?.id || null,
    arrendatarioId: arrendatarioId.value,
    fechaInicio: inicioISO.value,
    fechaFin: finISO.value,
    tratosDelBien: tratosDelRecurso.value,
    casas: props.unidades,
  }),
);

const errores = computed(() => validacion.value.errores);
const errorCampo = (campo) => (intentado.value ? errores.value[campo] : "");

const detalleInicio = computed(() => {
  if (!inicioISO.value) return "";
  const partes = [`Desde ${formatearFechaCorta(inicioISO.value)}`];
  if (sinTermino.value) partes.push("sin término (indefinido)");
  else if (finISO.value) {
    partes.push(`hasta ${formatearFechaCorta(finISO.value)}`);
    if (dias.value) partes.push(`${dias.value} día${dias.value === 1 ? "" : "s"}`);
  }
  return partes.join(" · ");
});

function aplicarDuracion(opcion) {
  duracion.value = opcion.value;
  sinTermino.value = false;
  fechaFin.value = desdeISOFecha(
    finDesdeDuracion(inicioISO.value, opcion.value),
  );
}

function marcarSinTermino(valor) {
  sinTermino.value = !!valor;
  if (sinTermino.value) {
    fechaFin.value = null;
    duracion.value = null;
  } else if (inicioISO.value && !fechaFin.value) {
    aplicarDuracion(DURACIONES_RAPIDAS[1]);
  }
}

function onInicio(valor) {
  fechaInicio.value = valor;
  if (duracion.value && !sinTermino.value) {
    // Mantiene la duración elegida al mover el inicio.
    fechaFin.value = desdeISOFecha(
      finDesdeDuracion(aISOFecha(valor), duracion.value),
    );
  }
}

function onFin(valor) {
  fechaFin.value = valor;
  duracion.value = null;
  sinTermino.value = false;
}

function onDueno(valor) {
  duenoId.value = valor;
  recursoKey.value = null;
  if (arrendatarioId.value === valor) arrendatarioId.value = null;
}

function onRecurso(valor) {
  recursoKey.value = valor;
  const elegido = recursos.value.find((r) => r.key === valor);
  const disponible = disponibilidadBien(elegido, hoy.value);
  // Recomendación: si está arrendado, el trato nuevo parte al día siguiente
  // del término (solo si el inicio actual no respeta esa fecha).
  if (
    disponible.libreDesde &&
    (!inicioISO.value || inicioISO.value < disponible.libreDesde)
  ) {
    fechaInicio.value = desdeISOFecha(disponible.libreDesde);
    if (duracion.value) {
      fechaFin.value = desdeISOFecha(
        finDesdeDuracion(disponible.libreDesde, duracion.value),
      );
    }
  }
}

function reiniciar() {
  intentado.value = false;
  duenoId.value = null;
  recursoKey.value = null;
  arrendatarioId.value = null;
  sinTermino.value = false;
  duracion.value = 60;
  fechaInicio.value = desdeISOFecha(hoyISO());
  fechaFin.value = desdeISOFecha(finDesdeDuracion(hoyISO(), 60));

  const pre = props.prellenado || {};
  if (pre.duenoId && opcionesDueno.value.some((o) => o.value === pre.duenoId)) {
    duenoId.value = pre.duenoId;
    const tipo = pre.tipo === "BODEGA" || pre.tipo === "ESTACIONAMIENTO" ? pre.tipo : null;
    const match = recursos.value.find(
      (r) =>
        r.id === pre.recursoId &&
        (!tipo || r.tipo === tipo),
    );
    if (match) {
      recursoKey.value = match.key;
      const disponible = disponibilidadBien(match, hoy.value);
      if (
        disponible.libreDesde &&
        (!inicioISO.value || inicioISO.value < disponible.libreDesde)
      ) {
        fechaInicio.value = desdeISOFecha(disponible.libreDesde);
        fechaFin.value = desdeISOFecha(
          finDesdeDuracion(disponible.libreDesde, duracion.value),
        );
      }
    }
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) reiniciar();
  },
);

function enviar() {
  intentado.value = true;
  if (bienSinDueno.value) return;
  if (!recurso.value || !validacion.value.valido) return;
  emit("guardar", {
    duenoId: duenoId.value,
    tipo: recurso.value.tipo,
    recursoId: recurso.value.id,
    recursoNombre: recurso.value.nombre,
    unidadId: arrendatarioId.value,
    fechaInicio: inicioISO.value,
    fechaFin: finISO.value,
  });
}

function irABienes() {
  const bien = bienPrellenado.value;
  if (!bien) return;
  emit("ir-bienes", {
    tipo: bienPrellenado.value.tipo || props.prellenado?.tipo || null,
    recursoId: bien.id,
    nombre: bien.nombre,
    duenoId: props.prellenado?.duenoId || null,
  });
}
</script>

<template>
  <Dialog
    :draggable="false"
    :visible="visible"
    header="Registrar arriendo"
    modal
    :style="{ width: '95%', maxWidth: '580px' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="flex flex-col gap-4">
      <p class="text-sm text-text-muted m-0">
        Registra el acuerdo que informaron las casas. El condominio solo deja
        constancia del trato: no genera cobros ni contratos.
      </p>

      <Message v-if="bienSinDueno" severity="error" :closable="false">
        Este bien no tiene dueño declarado. Declara el dueño para poder
        arrendarlo; el dueño se asigna en Configuración → Bienes.
        <Button
          label="Ir a Bienes"
          icon="pi pi-car"
          size="small"
          severity="secondary"
          variant="text"
          class="ml-2"
          @click="irABienes"
        />
      </Message>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="flex flex-col gap-1 sm:col-span-2">
          <label for="arriendo-dueno" class="text-sm font-medium">
            Casa dueña del bien
          </label>
          <Select
            id="arriendo-dueno"
            :modelValue="duenoId"
            :options="opcionesDueno"
            optionLabel="label"
            optionValue="value"
            placeholder="Selecciona la casa que arrienda"
            filter
            class="w-full"
            @update:modelValue="onDueno"
          />
          <small v-if="errorCampo('dueno')" class="text-danger">
            {{ errores.dueno }}
          </small>
          <small v-else class="text-xs text-text-subtle">
            Solo aparecen casas con estacionamientos o bodegas asignados.
          </small>
        </div>

        <div class="flex flex-col gap-1 sm:col-span-2">
          <label for="arriendo-recurso" class="text-sm font-medium">
            Estacionamiento o bodega
          </label>
          <Select
            id="arriendo-recurso"
            :modelValue="recursoKey"
            :options="opcionesRecurso"
            optionLabel="label"
            optionValue="value"
            :disabled="!duenoId"
            placeholder="Selecciona el bien que se arrienda"
            class="w-full"
            @update:modelValue="onRecurso"
          />
          <small v-if="errorCampo('recurso')" class="text-danger">
            {{ errores.recurso }}
          </small>
          <small
            v-else-if="duenoId && !opcionesRecurso.length"
            class="text-xs text-warning"
          >
            Esta casa no tiene estacionamientos ni bodegas asignados. Se asignan
            en Configuración → Bienes.
          </small>
          <div
            v-else-if="recurso"
            class="flex flex-wrap items-center gap-2 text-xs"
          >
            <Tag
              :value="disponibilidad.estado === 'ARRENDADO' ? 'Arrendado' : disponibilidad.estado === 'PROGRAMADO' ? 'Programado' : 'Disponible'"
              :severity="disponibilidad.estado === 'LIBRE' ? 'success' : disponibilidad.estado === 'ARRENDADO' ? 'warn' : 'info'"
              size="small"
            />
            <span class="text-text-muted">{{ disponibilidad.texto }}</span>
          </div>
        </div>

        <div class="flex flex-col gap-1 sm:col-span-2">
          <label for="arriendo-arrendatario" class="text-sm font-medium">
            Casa arrendataria
          </label>
          <Select
            id="arriendo-arrendatario"
            v-model="arrendatarioId"
            :options="opcionesArrendatario"
            optionLabel="label"
            optionValue="value"
            :disabled="!duenoId"
            placeholder="Selecciona la casa que arrienda el bien"
            filter
            class="w-full"
          />
          <small v-if="errorCampo('arrendatario')" class="text-danger">
            {{ errores.arrendatario }}
          </small>
        </div>

        <div class="flex flex-col gap-1">
          <label for="arriendo-inicio" class="text-sm font-medium">Desde</label>
          <DatePicker
            id="arriendo-inicio"
            :modelValue="fechaInicio"
            dateFormat="dd/mm/yy"
            showIcon
            class="w-full"
            @update:modelValue="onInicio"
          />
          <small v-if="errorCampo('fechaInicio')" class="text-danger">
            {{ errores.fechaInicio }}
          </small>
        </div>

        <div class="flex flex-col gap-1">
          <label for="arriendo-fin" class="text-sm font-medium">Hasta</label>
          <DatePicker
            id="arriendo-fin"
            :modelValue="fechaFin"
            dateFormat="dd/mm/yy"
            showIcon
            :disabled="sinTermino"
            :minDate="fechaInicio || undefined"
            class="w-full"
            @update:modelValue="onFin"
          />
          <small v-if="errorCampo('fechaFin')" class="text-danger">
            {{ errores.fechaFin }}
          </small>
        </div>
      </div>

      <div class="flex flex-wrap gap-1" role="group" aria-label="Duraciones frecuentes">
        <Button
          v-for="d in DURACIONES_RAPIDAS"
          :key="d.value"
          :label="d.label"
          size="small"
          :severity="duracion === d.value ? 'primary' : 'secondary'"
          :variant="duracion === d.value ? undefined : 'outlined'"
          @click="aplicarDuracion(d)"
        />
        <label class="flex items-center gap-2 text-xs text-text-muted ml-1">
          <Checkbox
            :modelValue="sinTermino"
            binary
            inputId="arriendo-sin-termino"
            @update:modelValue="marcarSinTermino"
          />
          <span>Sin fecha de término</span>
        </label>
      </div>

      <div
        v-if="inicioISO"
        class="rounded-lg border border-border-soft bg-inset p-3 text-sm"
      >
        <span class="font-medium">
          {{ recurso ? recurso.nombre : "Bien" }}
          <template v-if="recurso">
            · {{ labelTipoBien(recurso.tipo) }}
          </template>
        </span>
        <span class="text-text-muted">
          <template v-if="duenoId && arrendatarioId">
            · {{ opcionesDueno.find((o) => o.value === duenoId)?.label?.split(" · ")[0] }}
            →
            {{ opcionesArrendatario.find((o) => o.value === arrendatarioId)?.label }}
          </template>
        </span>
        <div class="text-xs text-text-muted mt-1">{{ detalleInicio }}</div>
      </div>

      <Message v-if="errores.solape" severity="warn" :closable="false">
        {{ errores.solape }} Elige otras fechas o registra el trato después de
        ese período.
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
        label="Registrar arriendo"
        icon="pi pi-check"
        :loading="guardando"
        :disabled="
          bienSinDueno || !recurso || (intentado && !validacion.valido)
        "
        @click="enviar"
      />
    </template>
  </Dialog>
</template>
