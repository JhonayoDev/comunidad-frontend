<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useBienes } from "@/composables/useBienes";
import { mensajeError } from "@/utils/errores";
import {
  ESTADO_BIEN,
  OPCIONES_ESTADO_BIEN,
  OPCIONES_TIPO_BIEN,
  labelEstadoBien,
  filtrarBienes,
  paginarBienes,
  textoDuenoBien,
} from "@/utils/bienes";
import {
  estadoTrato,
  etiquetaUnidad,
  formatearFechaCorta,
  labelEstadoTrato,
  severityEstadoTrato,
} from "@/utils/arriendos";

import Card from "primevue/card";
import Button from "primevue/button";
import InputText from "primevue/inputtext";
import IconField from "primevue/iconfield";
import InputIcon from "primevue/inputicon";
import Select from "primevue/select";
import Tag from "primevue/tag";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import Chip from "primevue/chip";
import Paginator from "primevue/paginator";
import Checkbox from "primevue/checkbox";
import ConfirmDialog from "primevue/confirmdialog";
import { useConfirm } from "primevue/useconfirm";

import DialogoDuenioBien from "@/components/bienes/DialogoDuenioBien.vue";
import DialogoHistorialBien from "@/components/arriendos/DialogoHistorialBien.vue";

const route = useRoute();
const router = useRouter();
const confirm = useConfirm();

const {
  cargando,
  procesando,
  errorCarga,
  advertencias,
  bienes,
  resumen,
  casas,
  opcionesCasas,
  unidadCondominio,
  puedeVer,
  puedeEditar,
  cargar,
  asignarDuenio,
  traspasarDuenio,
  marcarCondominio,
  convertirEnPropiedad,
  convertirEnPropiedadMasivo,
  asignarDuenioMasivo,
  historial,
} = useBienes();

const TAMANO_PAGINA = 25;

const busqueda = ref("");
const estadoFiltro = ref(null);
const tipoFiltro = ref(null);
const casaFiltro = ref(null);
const soloPendientes = ref(false);
const pagina = ref(1);
const mostrarFiltros = ref(false);
const inicializadoUrl = ref(false);
const exito = ref(null);
const errorAccion = ref(null);

const seleccionados = ref([]);

const showDuenio = ref(false);
const itemDuenio = ref(null);
const modoDuenio = ref("asignar");
const loteAsignar = ref(false);
const guardandoDuenio = ref(false);
const errorDuenio = ref(null);

const showHistorial = ref(false);
const bienHistorial = ref(null);
const itemHistorial = ref(null);
const vinculosHistorial = ref([]);
const cargandoHistorial = ref(false);
const errorHistorial = ref(null);

// ─── Derivados ───────────────────────────────────────────────
const filtrados = computed(() =>
  filtrarBienes(bienes.value, {
    q: busqueda.value,
    estado: estadoFiltro.value,
    tipo: tipoFiltro.value,
    casa: casaFiltro.value,
  }).filter((b) => !soloPendientes.value || b.sinDuenio),
);

const paginacion = computed(() =>
  paginarBienes(filtrados.value, pagina.value, TAMANO_PAGINA),
);
const bienesPagina = computed(() => paginacion.value.items);
const primerRegistro = computed(() => paginacion.value.first);

const hayBienes = computed(() => resumen.value.total > 0);
const pendientes = computed(() => resumen.value.pendientes);

const filtrosActivos = computed(
  () =>
    [estadoFiltro.value, tipoFiltro.value, casaFiltro.value].filter(Boolean)
      .length + (soloPendientes.value ? 1 : 0),
);

const chipsFiltros = computed(() => {
  const chips = [];
  if (soloPendientes.value) {
    chips.push({
      key: "pendientes",
      label: "Pendientes de dueño",
      quitar: () => {
        soloPendientes.value = false;
        reiniciarPagina();
      },
    });
  }
  if (estadoFiltro.value) {
    chips.push({
      key: "estado",
      label: labelEstadoBien(estadoFiltro.value),
      quitar: () => {
        estadoFiltro.value = null;
        reiniciarPagina();
      },
    });
  }
  if (tipoFiltro.value) {
    chips.push({
      key: "tipo",
      label: tipoFiltro.value === "BODEGA" ? "Bodegas" : "Estacionamientos",
      quitar: () => {
        tipoFiltro.value = null;
        reiniciarPagina();
      },
    });
  }
  if (casaFiltro.value) {
    const casa = opcionesCasas.value.find((c) => c.value === casaFiltro.value);
    chips.push({
      key: "casa",
      label: casa?.label || "Casa",
      quitar: () => {
        casaFiltro.value = null;
        reiniciarPagina();
      },
    });
  }
  return chips;
});

const seleccionadosItems = computed(() =>
  bienes.value.filter((b) => seleccionados.value.includes(b.key)),
);

const convertibles = computed(() =>
  seleccionadosItems.value.filter(
    (b) => b.estado === ESTADO_BIEN.USO_SIN_DUENO && !b.esVisita,
  ),
);

const asignables = computed(() =>
  seleccionadosItems.value.filter(
    (b) => b.estado === ESTADO_BIEN.SIN_ASIGNAR && !b.esVisita,
  ),
);

const cantidadLote = computed(
  () => convertibles.value.length + asignables.value.length,
);

const todasPagina = computed(
  () =>
    bienesPagina.value.length > 0 &&
    bienesPagina.value.every((b) => seleccionados.value.includes(b.key)),
);

const algunaPagina = computed(() =>
  bienesPagina.value.some((b) => seleccionados.value.includes(b.key)),
);

function estaSeleccionado(bien) {
  return seleccionados.value.includes(bien.key);
}

function alternarSeleccion(bien, valor) {
  if (valor) {
    if (!seleccionados.value.includes(bien.key)) {
      seleccionados.value = [...seleccionados.value, bien.key];
    }
    return;
  }
  seleccionados.value = seleccionados.value.filter((k) => k !== bien.key);
}

function alternarPagina(valor) {
  const claves = bienesPagina.value.map((b) => b.key);
  if (valor) {
    seleccionados.value = [
      ...new Set([...seleccionados.value, ...claves]),
    ];
    return;
  }
  seleccionados.value = seleccionados.value.filter((k) => !claves.includes(k));
}

function limpiarSeleccion() {
  seleccionados.value = [];
}

function nombreCasa(unidadId) {
  return (
    casas.value.find((c) => c.id === unidadId)?.label || "la casa elegida"
  );
}

function estadoArriendo(bien) {
  if (!bien?.arrendamiento) return null;
  return estadoTrato(bien.arrendamiento);
}

function labelUso(bien) {
  if (!bien?.casaUso) return "";
  return `${etiquetaUnidad(bien.casaUso.tipo)} ${bien.casaUso.numero || "—"}`;
}

// ─── Filtros y URL ───────────────────────────────────────────
function leerUrl() {
  const q = route.query.q;
  if (typeof q === "string") busqueda.value = q;

  const estado = route.query.estado;
  if (
    typeof estado === "string" &&
    OPCIONES_ESTADO_BIEN.some((o) => o.value === estado)
  ) {
    estadoFiltro.value = estado;
  }

  const tipo = route.query.tipo;
  if (
    typeof tipo === "string" &&
    OPCIONES_TIPO_BIEN.some((o) => o.value === tipo)
  ) {
    tipoFiltro.value = tipo;
  }

  const casa = route.query.casa;
  if (
    typeof casa === "string" &&
    opcionesCasas.value.some((c) => c.value === casa)
  ) {
    casaFiltro.value = casa;
  }

  const page = Number.parseInt(route.query.page, 10);
  if (Number.isFinite(page) && page > 0) pagina.value = page;

  if (route.query.pendientes === "1") soloPendientes.value = true;

  if (
    soloPendientes.value ||
    estadoFiltro.value ||
    tipoFiltro.value ||
    casaFiltro.value
  ) {
    mostrarFiltros.value = true;
  }
}

let temporizadorUrl = null;
function escribirUrl() {
  if (!inicializadoUrl.value) return;
  if (temporizadorUrl) clearTimeout(temporizadorUrl);
  temporizadorUrl = setTimeout(() => {
    const query = { ...route.query };
    delete query.q;
    delete query.estado;
    delete query.tipo;
    delete query.casa;
    delete query.pendientes;
    delete query.page;

    if (busqueda.value.trim()) query.q = busqueda.value.trim();
    if (estadoFiltro.value) query.estado = estadoFiltro.value;
    if (tipoFiltro.value) query.tipo = tipoFiltro.value;
    if (casaFiltro.value) query.casa = casaFiltro.value;
    if (soloPendientes.value) query.pendientes = "1";
    if (pagina.value > 1) query.page = String(pagina.value);

    router.replace({ query }).catch((e) => {
      console.error(
        "Error al sincronizar los filtros de bienes en la URL",
        e,
      );
    });
  }, 250);
}

watch([busqueda, estadoFiltro, tipoFiltro, casaFiltro, soloPendientes], () => {
  limpiarSeleccion();
  escribirUrl();
});
watch(pagina, escribirUrl);

function reiniciarPagina() {
  pagina.value = 1;
}

function limpiarBusqueda() {
  busqueda.value = "";
  reiniciarPagina();
}

function limpiarFiltros() {
  estadoFiltro.value = null;
  tipoFiltro.value = null;
  casaFiltro.value = null;
  soloPendientes.value = false;
  reiniciarPagina();
}

function cambiarPagina(event) {
  pagina.value = event.page + 1;
}

// ─── Asignar / convertir / traspasar ─────────────────────────
function abrirDuenio(item, modo) {
  loteAsignar.value = false;
  itemDuenio.value = item;
  modoDuenio.value = modo;
  errorDuenio.value = null;
  showDuenio.value = true;
}

function abrirLoteAsignar() {
  if (!asignables.value.length) return;
  loteAsignar.value = true;
  itemDuenio.value = null;
  modoDuenio.value = "asignar";
  errorDuenio.value = null;
  showDuenio.value = true;
}

async function guardarDuenio(unidadId) {
  guardandoDuenio.value = true;
  errorDuenio.value = null;
  const casa = nombreCasa(unidadId);
  try {
    if (loteAsignar.value) {
      const lista = [...asignables.value];
      const { ok, errores } = await asignarDuenioMasivo(lista, unidadId);
      showDuenio.value = false;
      limpiarSeleccion();
      if (ok.length) {
        exito.value = `${ok.length} bien${ok.length === 1 ? "" : "es"} quedaron como propiedad de ${casa}.`;
      }
      if (errores.length) {
        errorAccion.value = `${errores.length} bien${errores.length === 1 ? "" : "es"} no se pudieron asignar: ${errores
          .map((e) => `${e.item?.nombre}: ${e.mensaje}`)
          .join(" · ")}`;
      }
      return;
    }

    const item = itemDuenio.value;
    if (!item) return;
    if (modoDuenio.value === "traspasar") {
      await traspasarDuenio(item, unidadId);
      exito.value = `${item.nombre} se traspasó a ${casa}.`;
    } else if (modoDuenio.value === "convertir") {
      await convertirEnPropiedad(item, { unidadId });
      exito.value = `${item.nombre} quedó como propiedad de ${casa}.`;
    } else {
      await asignarDuenio(item, unidadId);
      exito.value = `${item.nombre} quedó como propiedad de ${casa}.`;
    }
    showDuenio.value = false;
    limpiarSeleccion();
  } catch (e) {
    console.error("Error al actualizar el dueño del bien", e);
    errorDuenio.value = mensajeError(e, "No se pudo actualizar el dueño del bien");
  } finally {
    guardandoDuenio.value = false;
  }
}

function confirmarConvertirMasivo() {
  const lista = [...convertibles.value];
  if (!lista.length) return;
  confirm.require({
    header: "Convertir en propiedad",
    message: `¿Convertir ${lista.length} bien${lista.length === 1 ? "" : "es"} en propiedad de la casa que los usa? El uso actual no se conserva como arriendo: si era un arriendo real, regístralo de nuevo en Arriendos.`,
    acceptLabel: "Convertir",
    rejectLabel: "Volver",
    accept: () => ejecutarConvertirMasivo(lista),
  });
}

async function ejecutarConvertirMasivo(lista) {
  errorAccion.value = null;
  const { ok, errores } = await convertirEnPropiedadMasivo(lista);
  limpiarSeleccion();
  if (ok.length) {
    exito.value = `${ok.length} bien${ok.length === 1 ? "" : "es"} quedaron como propiedad de la casa que los usa.`;
  }
  if (errores.length) {
    errorAccion.value = `${errores.length} bien${errores.length === 1 ? "" : "es"} no se pudieron convertir: ${errores
      .map((e) => `${e.item?.nombre}: ${e.mensaje}`)
      .join(" · ")}`;
  }
}

function confirmarCondominio(item) {
  confirm.require({
    header: "Marcar como del condominio",
    message: `¿Marcar ${item.nombre} como bien del condominio? Dejará de estar asignado a una casa y no podrá arrendarse.`,
    acceptLabel: "Marcar del condominio",
    rejectLabel: "Volver",
    accept: () => ejecutarCondominio(item),
  });
}

async function ejecutarCondominio(item) {
  errorAccion.value = null;
  try {
    await marcarCondominio(item);
    exito.value = `${item.nombre} quedó como bien del condominio.`;
    limpiarSeleccion();
  } catch (e) {
    console.error("Error al marcar el bien como del condominio", e);
    errorAccion.value = mensajeError(
      e,
      "No se pudo marcar el bien como del condominio",
    );
  }
}

// ─── Historial del bien ──────────────────────────────────────
function abrirHistorial(item) {
  bienHistorial.value = { tipo: item.tipo, nombre: item.nombre };
  vinculosHistorial.value = [];
  errorHistorial.value = null;
  showHistorial.value = true;
  cargarHistorial(item);
}

async function cargarHistorial(item = null) {
  const actual = item || itemHistorial.value;
  if (!actual) return;
  itemHistorial.value = actual;
  cargandoHistorial.value = true;
  errorHistorial.value = null;
  try {
    vinculosHistorial.value = await historial(actual);
  } catch (e) {
    console.error("Error al cargar el historial del bien", e);
    errorHistorial.value = mensajeError(
      e,
      "No se pudo cargar el historial del bien",
    );
  } finally {
    cargandoHistorial.value = false;
  }
}

function reintentarHistorial() {
  cargarHistorial();
}

// ─── Navegación ──────────────────────────────────────────────
function irAArriendo(item) {
  router.push({
    name: "Arriendos",
    query: {
      nuevo: "1",
      duena: item.duenoId,
      tipo: item.tipo,
      bien: item.recursoId,
    },
  });
}

function irAPlanilla() {
  router.push({ name: "SetupPlanilla" });
}

function irAArriendos() {
  router.push({ name: "Arriendos" });
}

onMounted(async () => {
  await cargar();
  leerUrl();
  inicializadoUrl.value = true;
  if (pagina.value > paginacion.value.paginas) pagina.value = 1;
});

onUnmounted(() => {
  if (temporizadorUrl) clearTimeout(temporizadorUrl);
});
</script>

<template>
  <div class="p-4 flex flex-col gap-4">
    <header
      class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3"
    >
      <div class="min-w-0">
        <h1 class="text-xl font-bold m-0">Bienes</h1>
        <p class="text-sm text-text-muted m-0">
          Completa la propiedad de estacionamientos y bodegas: asigna la casa
          dueña, corrige los que quedaron en uso sin dueño y traspasa cuando
          corresponda. Los arriendos se registran en Arriendos.
        </p>
      </div>
      <div
        class="flex flex-col sm:flex-row gap-2 sm:shrink-0"
        role="group"
        aria-label="Acciones de la vista Bienes"
      >
        <Button
          v-if="puedeEditar"
          label="Planilla"
          icon="pi pi-table"
          severity="secondary"
          class="w-full sm:w-auto"
          @click="irAPlanilla"
        />
        <Button
          label="Arriendos"
          icon="pi pi-arrow-right-arrow-left"
          severity="secondary"
          class="w-full sm:w-auto"
          @click="irAArriendos"
        />
        <Button
          label="Actualizar"
          icon="pi pi-refresh"
          severity="secondary"
          class="w-full sm:w-auto"
          :loading="cargando"
          @click="cargar"
        />
      </div>
    </header>

    <Message
      v-if="exito"
      severity="success"
      :closable="true"
      @close="exito = null"
    >
      {{ exito }}
    </Message>
    <Message
      v-if="errorAccion"
      severity="error"
      :closable="true"
      @close="errorAccion = null"
    >
      {{ errorAccion }}
    </Message>
    <Message
      v-for="(aviso, i) in advertencias"
      :key="`aviso-bienes-${i}`"
      severity="warn"
      :closable="false"
    >
      {{ aviso }} Los bienes del otro tipo siguen disponibles.
    </Message>

    <Message v-if="!puedeEditar && !cargando" severity="info" :closable="false">
      Tu perfil puede consultar los bienes, pero no asignar ni corregir la casa
      dueña.
    </Message>

    <Skeleton v-if="cargando" width="100%" height="12rem" />
    <Message v-else-if="errorCarga" severity="error" :closable="false">
      {{ errorCarga }}
      <Button
        v-if="puedeVer"
        label="Reintentar"
        size="small"
        severity="secondary"
        class="ml-2"
        @click="cargar"
      />
    </Message>

    <template v-else>
      <!-- ─── Resumen ─── -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Sin asignar</span>
          <span
            class="text-xl font-bold"
            :class="resumen.sinAsignar ? 'text-danger' : ''"
          >
            {{ resumen.sinAsignar }}
          </span>
          <span class="text-[11px] text-text-subtle">Sin dueño ni uso</span>
        </div>
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Uso sin dueño</span>
          <span
            class="text-xl font-bold"
            :class="resumen.usoSinDueno ? 'text-warning' : ''"
          >
            {{ resumen.usoSinDueno }}
          </span>
          <span class="text-[11px] text-text-subtle">Solo arrendatario</span>
        </div>
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Con dueño</span>
          <span class="text-xl font-bold">{{ resumen.conDueno }}</span>
          <span class="text-[11px] text-text-subtle">
            {{ resumen.arrendados }} arrendados hoy
          </span>
        </div>
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Del condominio</span>
          <span class="text-xl font-bold">{{ resumen.condominio }}</span>
          <span class="text-[11px] text-text-subtle">
            Visitas y bienes comunes
          </span>
        </div>
      </div>

      <Message v-if="pendientes > 0" severity="info" :closable="false">
        Hay <strong>{{ pendientes }}</strong> bien{{
          pendientes === 1 ? "" : "es"
        }}
        sin casa dueña declarada: sin asignar o solo en uso (arrendatario sin
        dueño). Asígnales una casa o márcalos del condominio.
        <template v-if="puedeEditar">
          Puedes resolverlos uno por uno o seleccionarlos para hacerlo en masa.
        </template>
      </Message>

      <!-- ─── Búsqueda y filtros ─── -->
      <Card v-if="hayBienes">
        <template #content>
          <div class="flex flex-col gap-3" role="search">
            <div class="relative">
              <IconField class="w-full">
                <InputIcon class="pi pi-search" />
                <InputText
                  id="buscar-bienes"
                  v-model="busqueda"
                  placeholder="Buscar por bien, casa dueña o casa que lo usa…"
                  aria-label="Buscar bienes"
                  autocomplete="off"
                  class="w-full pr-10"
                  @input="reiniciarPagina"
                  @keydown.esc="limpiarBusqueda"
                />
              </IconField>
              <Button
                v-if="busqueda"
                icon="pi pi-times"
                severity="secondary"
                variant="text"
                size="small"
                rounded
                class="absolute right-1 top-1/2 -translate-y-1/2"
                aria-label="Limpiar búsqueda"
                @click="limpiarBusqueda"
              />
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
              <Button
                :label="
                  filtrosActivos ? `Filtros (${filtrosActivos})` : 'Filtros'
                "
                :icon="
                  mostrarFiltros ? 'pi pi-chevron-up' : 'pi pi-chevron-down'
                "
                iconPos="right"
                severity="secondary"
                variant="text"
                :aria-expanded="mostrarFiltros"
                aria-controls="panel-filtros-bienes"
                @click="mostrarFiltros = !mostrarFiltros"
              />
              <span class="text-xs text-text-muted" aria-live="polite">
                {{ filtrados.length }} de {{ bienes.length }}
                {{ bienes.length === 1 ? "bien" : "bienes" }}
              </span>
            </div>

            <div
              v-if="mostrarFiltros"
              id="panel-filtros-bienes"
              class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-lg border border-border bg-inset p-3"
            >
              <div class="flex flex-col gap-1">
                <label
                  for="filtro-estado-bien"
                  class="text-xs font-semibold text-text-muted"
                >
                  Estado
                </label>
                <Select
                  id="filtro-estado-bien"
                  v-model="estadoFiltro"
                  :options="OPCIONES_ESTADO_BIEN"
                  optionLabel="label"
                  optionValue="value"
                  placeholder="Todos"
                  class="w-full"
                  @change="reiniciarPagina"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label
                  for="filtro-tipo-bien"
                  class="text-xs font-semibold text-text-muted"
                >
                  Bien
                </label>
                <Select
                  id="filtro-tipo-bien"
                  v-model="tipoFiltro"
                  :options="OPCIONES_TIPO_BIEN"
                  optionLabel="label"
                  optionValue="value"
                  placeholder="Todos"
                  class="w-full"
                  @change="reiniciarPagina"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label
                  for="filtro-casa-bien"
                  class="text-xs font-semibold text-text-muted"
                >
                  Casa
                </label>
                <Select
                  id="filtro-casa-bien"
                  v-model="casaFiltro"
                  :options="opcionesCasas"
                  optionLabel="label"
                  optionValue="value"
                  placeholder="Todas"
                  filter
                  class="w-full"
                  @change="reiniciarPagina"
                />
              </div>
              <div class="flex items-end">
                <label
                  for="filtro-pendientes-bien"
                  class="flex items-center gap-2 text-xs font-semibold text-text-muted pb-2"
                >
                  <Checkbox
                    v-model="soloPendientes"
                    binary
                    inputId="filtro-pendientes-bien"
                    @update:modelValue="reiniciarPagina"
                  />
                  <span>Solo pendientes de dueño</span>
                </label>
              </div>
            </div>

            <div
              v-if="chipsFiltros.length"
              class="flex flex-wrap items-center gap-1"
            >
              <Chip
                v-for="chip in chipsFiltros"
                :key="chip.key"
                :label="chip.label"
                removable
                @remove="chip.quitar()"
              />
              <Button
                label="Limpiar filtros"
                variant="text"
                severity="secondary"
                size="small"
                @click="limpiarFiltros"
              />
            </div>
          </div>
        </template>
      </Card>

      <!-- ─── Acciones en masa ─── -->
      <div
        v-if="puedeEditar && seleccionados.length"
        class="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-border bg-inset p-3"
      >
        <span
          v-if="cantidadLote"
          class="text-sm text-text-muted sm:mr-auto"
        >
          {{ cantidadLote }} bien{{ cantidadLote === 1 ? "" : "es" }}
          seleccionado{{ cantidadLote === 1 ? "" : "s" }}:
          {{ convertibles.length }} en uso sin dueño ·
          {{ asignables.length }} sin asignar
          <template v-if="seleccionadosItems.length > cantidadLote">
            ({{ seleccionadosItems.length }} en total)
          </template>
        </span>
        <span v-else class="text-sm text-text-muted sm:mr-auto">
          {{ seleccionadosItems.length }} bien{{
            seleccionadosItems.length === 1 ? "" : "es"
          }}
          seleccionado{{ seleccionadosItems.length === 1 ? "" : "s" }} con dueño.
          Los cambios en masa solo aplican a bienes sin asignar o en uso sin
          dueño; para mover uno con dueño usa <strong>Traspasar</strong>.
        </span>
        <Button
          v-if="convertibles.length"
          :label="`Convertir en propiedad (${convertibles.length})`"
          icon="pi pi-check"
          size="small"
          :loading="procesando"
          @click="confirmarConvertirMasivo"
        />
        <Button
          v-if="asignables.length"
          :label="`Asignar a una casa (${asignables.length})`"
          icon="pi pi-user-plus"
          severity="secondary"
          :disabled="procesando"
          @click="abrirLoteAsignar"
        />
        <Button
          label="Quitar selección"
          severity="secondary"
          variant="text"
          size="small"
          @click="limpiarSeleccion"
        />
      </div>

      <!-- ─── Estados vacíos ─── -->
      <div
        v-if="!hayBienes"
        class="text-center text-text-subprincipal py-10 flex flex-col items-center gap-2"
      >
        <i class="pi pi-car text-3xl" aria-hidden="true" />
        <span>
          Este condominio todavía no tiene estacionamientos ni bodegas
          registrados.
        </span>
        <Button
          v-if="puedeEditar"
          label="Ir a la planilla"
          icon="pi pi-table"
          severity="secondary"
          variant="text"
          size="small"
          @click="irAPlanilla"
        />
      </div>

      <div
        v-else-if="!filtrados.length"
        class="text-center text-text-subprincipal py-10 flex flex-col items-center gap-2"
      >
        <i class="pi pi-search text-3xl" aria-hidden="true" />
        <span>Ningún bien coincide con la búsqueda o los filtros.</span>
        <div class="flex flex-wrap justify-center gap-2">
          <Button
            v-if="busqueda"
            label="Limpiar búsqueda"
            severity="secondary"
            variant="outlined"
            size="small"
            @click="limpiarBusqueda"
          />
          <Button
            v-if="filtrosActivos"
            label="Limpiar filtros"
            severity="secondary"
            variant="outlined"
            size="small"
            @click="limpiarFiltros"
          />
        </div>
      </div>

      <template v-else>
        <!-- ─── Tabla desktop ─── -->
        <div class="planilla hidden md:block">
          <table>
            <thead>
              <tr>
                <th v-if="puedeEditar" class="w-10">
                  <Checkbox
                    :modelValue="todasPagina"
                    :indeterminate="algunaPagina && !todasPagina"
                    binary
                    inputId="bienes-todos"
                    aria-label="Seleccionar los bienes de esta página"
                    @update:modelValue="alternarPagina"
                  />
                </th>
                <th>Bien</th>
                <th>Estado</th>
                <th>Dueño</th>
                <th>Uso / arriendo</th>
                <th class="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in bienesPagina" :key="b.key">
                <td v-if="puedeEditar">
                  <Checkbox
                    :modelValue="estaSeleccionado(b)"
                    binary
                    :inputId="`bien-${b.key}`"
                    :aria-label="`Seleccionar ${b.nombre}`"
                    @update:modelValue="alternarSeleccion(b, $event)"
                  />
                </td>
                <td>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-semibold">{{ b.nombre }}</span>
                    <Tag :value="b.tipoLabel" severity="secondary" size="small" />
                    <Tag
                      v-if="b.esVisita"
                      value="Visitas · no arrendable"
                      severity="info"
                      size="small"
                    />
                  </div>
                  <span
                    v-if="b.sectorNombre || b.piso != null"
                    class="text-[11px] text-text-subtle"
                  >
                    {{
                      [b.sectorNombre, b.piso != null ? `Piso ${b.piso}` : null]
                        .filter(Boolean)
                        .join(" · ")
                    }}
                  </span>
                </td>
                <td>
                  <Tag :value="b.estadoLabel" :severity="b.severity" size="small" />
                </td>
                <td>
                  <span v-if="b.propietario" class="font-medium">
                    {{ textoDuenoBien(b) }}
                  </span>
                  <span v-else class="text-text-subtle">Sin dueño</span>
                  <div
                    v-if="b.propietario && b.propietario.fechaInicio"
                    class="text-[11px] text-text-subtle"
                  >
                    Desde {{ formatearFechaCorta(b.propietario.fechaInicio) }}
                  </div>
                </td>
                <td>
                  <template v-if="b.arrendamiento">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-sm">{{ labelUso(b) }}</span>
                      <Tag
                        :value="labelEstadoTrato(estadoArriendo(b))"
                        :severity="severityEstadoTrato(estadoArriendo(b))"
                        size="small"
                      />
                    </div>
                    <span class="text-[11px] text-text-subtle">
                      {{
                        formatearFechaCorta(b.arrendamiento.fechaInicio)
                      }}
                      →
                      {{
                        b.arrendamiento.fechaFin
                          ? formatearFechaCorta(b.arrendamiento.fechaFin)
                          : "indefinido"
                      }}
                    </span>
                  </template>
                  <span v-else class="text-text-subtle">—</span>
                </td>
                <td class="text-right">
                  <div class="flex items-center justify-end gap-1">
                    <Button
                      icon="pi pi-history"
                      severity="secondary"
                      variant="text"
                      size="small"
                      rounded
                      :title="`Ver historial de ${b.nombre}`"
                      :aria-label="`Ver historial de ${b.nombre}`"
                      @click="abrirHistorial(b)"
                    />
                    <template v-if="puedeEditar && !b.esVisita">
                      <Button
                        v-if="b.estado === ESTADO_BIEN.SIN_ASIGNAR"
                        icon="pi pi-user-plus"
                        severity="secondary"
                        variant="text"
                        size="small"
                        rounded
                        title="Asignar casa dueña"
                        :aria-label="`Asignar casa dueña a ${b.nombre}`"
                        @click="abrirDuenio(b, 'asignar')"
                      />
                      <Button
                        v-if="b.estado === ESTADO_BIEN.USO_SIN_DUENO"
                        icon="pi pi-check"
                        severity="secondary"
                        variant="text"
                        size="small"
                        rounded
                        title="Convertir en propiedad"
                        :aria-label="`Convertir ${b.nombre} en propiedad`"
                        @click="abrirDuenio(b, 'convertir')"
                      />
                      <Button
                        v-if="b.estado === ESTADO_BIEN.CON_DUENO"
                        icon="pi pi-arrow-right-arrow-left"
                        severity="secondary"
                        variant="text"
                        size="small"
                        rounded
                        title="Traspasar dueño"
                        :aria-label="`Traspasar ${b.nombre} a otra casa`"
                        @click="abrirDuenio(b, 'traspasar')"
                      />
                      <Button
                        v-if="b.arrendable"
                        icon="pi pi-calendar-plus"
                        severity="secondary"
                        variant="text"
                        size="small"
                        rounded
                        title="Registrar arriendo"
                        :aria-label="`Registrar arriendo de ${b.nombre}`"
                        @click="irAArriendo(b)"
                      />
                    </template>
                    <Button
                      v-if="puedeEditar && !b.esCondominio && unidadCondominio"
                      icon="pi pi-building"
                      severity="secondary"
                      variant="text"
                      size="small"
                      rounded
                      title="Marcar como del condominio"
                      :aria-label="`Marcar ${b.nombre} como bien del condominio`"
                      @click="confirmarCondominio(b)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- ─── Cards mobile ─── -->
        <div class="md:hidden flex flex-col gap-2">
          <div
            v-for="b in bienesPagina"
            :key="b.key"
            class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-2"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-start gap-2 min-w-0">
                <Checkbox
                  v-if="puedeEditar"
                  :modelValue="estaSeleccionado(b)"
                  binary
                  :inputId="`bien-card-${b.key}`"
                  :aria-label="`Seleccionar ${b.nombre}`"
                  @update:modelValue="alternarSeleccion(b, $event)"
                />
                <div class="flex flex-col">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-base font-bold">{{ b.nombre }}</span>
                    <Tag :value="b.tipoLabel" severity="secondary" size="small" />
                  </div>
                  <span
                    v-if="b.sectorNombre || b.piso != null"
                    class="text-[11px] text-text-subtle"
                  >
                    {{
                      [b.sectorNombre, b.piso != null ? `Piso ${b.piso}` : null]
                        .filter(Boolean)
                        .join(" · ")
                    }}
                  </span>
                </div>
              </div>
              <Tag :value="b.estadoLabel" :severity="b.severity" size="small" />
            </div>

            <div class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              <span class="text-text-muted">Dueño</span>
              <span class="font-medium">
                <template v-if="b.propietario">
                  {{ textoDuenoBien(b) }}
                  <span
                    v-if="b.propietario.fechaInicio"
                    class="text-text-subtle font-normal"
                  >
                    · desde {{ formatearFechaCorta(b.propietario.fechaInicio) }}
                  </span>
                </template>
                <span v-else class="text-text-subtle">Sin dueño</span>
              </span>
              <span class="text-text-muted">Uso</span>
              <span class="font-medium">
                <template v-if="b.arrendamiento">
                  {{ labelUso(b) }} ·
                  {{ labelEstadoTrato(estadoArriendo(b)) }}
                </template>
                <span v-else class="text-text-subtle">—</span>
              </span>
              <template v-if="b.esVisita">
                <span class="text-text-muted">Tipo</span>
                <span class="text-text-muted">Visitas · no arrendable</span>
              </template>
            </div>

            <div
              class="flex flex-wrap items-center justify-end gap-1 border-t border-border-soft pt-2"
            >
              <Button
                label="Historial"
                icon="pi pi-history"
                severity="secondary"
                variant="text"
                size="small"
                @click="abrirHistorial(b)"
              />
              <template v-if="puedeEditar && !b.esVisita">
                <Button
                  v-if="b.estado === ESTADO_BIEN.SIN_ASIGNAR"
                  label="Asignar"
                  icon="pi pi-user-plus"
                  size="small"
                  @click="abrirDuenio(b, 'asignar')"
                />
                <Button
                  v-if="b.estado === ESTADO_BIEN.USO_SIN_DUENO"
                  label="Convertir"
                  icon="pi pi-check"
                  severity="warn"
                  @click="abrirDuenio(b, 'convertir')"
                />
                <Button
                  v-if="b.estado === ESTADO_BIEN.CON_DUENO"
                  label="Traspasar"
                  icon="pi pi-arrow-right-arrow-left"
                  severity="secondary"
                  variant="outlined"
                  size="small"
                  @click="abrirDuenio(b, 'traspasar')"
                />
                <Button
                  v-if="b.arrendable"
                  label="Arriendo"
                  icon="pi pi-calendar-plus"
                  severity="secondary"
                  variant="text"
                  size="small"
                  @click="irAArriendo(b)"
                />
              </template>
              <Button
                v-if="puedeEditar && !b.esCondominio && unidadCondominio"
                label="Del condominio"
                icon="pi pi-building"
                severity="secondary"
                variant="text"
                size="small"
                @click="confirmarCondominio(b)"
              />
            </div>
          </div>
        </div>

        <Paginator
          :rows="TAMANO_PAGINA"
          :totalRecords="filtrados.length"
          :first="primerRegistro"
          @page="cambiarPagina"
        />
      </template>
    </template>

    <!-- ─── Diálogos ─── -->
    <DialogoDuenioBien
      v-model:visible="showDuenio"
      :item="itemDuenio"
      :casas="casas"
      :modo="modoDuenio"
      :lote="loteAsignar"
      :cantidad="asignables.length"
      :guardando="guardandoDuenio"
      :error="errorDuenio || ''"
      @guardar="guardarDuenio"
    />

    <DialogoHistorialBien
      v-model:visible="showHistorial"
      :bien="bienHistorial"
      :vinculos="vinculosHistorial"
      :cargando="cargandoHistorial"
      :error="errorHistorial || ''"
      @reintentar="reintentarHistorial"
    />

    <ConfirmDialog :draggable="false" />
  </div>
</template>
