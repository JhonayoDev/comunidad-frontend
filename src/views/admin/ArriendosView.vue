<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useArriendos } from "@/composables/useArriendos";
import { mensajeError } from "@/utils/errores";
import {
  OPCIONES_ESTADO,
  OPCIONES_TIPO_BIEN,
  etiquetaUnidad,
  filtrarTratos,
  formatearFechaCorta,
  formatearRango,
  labelEstadoTrato,
  paginarTratos,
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
import ConfirmDialog from "primevue/confirmdialog";
import { useConfirm } from "primevue/useconfirm";

import DialogoArriendo from "@/components/arriendos/DialogoArriendo.vue";
import DialogoHistorialBien from "@/components/arriendos/DialogoHistorialBien.vue";

const route = useRoute();
const router = useRouter();
const confirm = useConfirm();

const {
  cargando,
  errorCarga,
  advertencias,
  hoy,
  unidadesVivienda,
  estacionamientos,
  bodegas,
  tratos,
  tratosValidos,
  tratosSinDueno,
  bienesSinPropietario,
  resumen,
  casas,
  puedeVer,
  puedeEditar,
  cargar,
  registrar,
  terminar,
  historial,
} = useArriendos();

const TAMANO_PAGINA = 25;

const busqueda = ref("");
const estadoFiltro = ref(null);
const tipoFiltro = ref(null);
const duenaFiltro = ref(null);
const pagina = ref(1);
const mostrarFiltros = ref(false);
const inicializadoUrl = ref(false);
const exito = ref(null);
const errorAccion = ref(null);

const showNuevo = ref(false);
const prellenado = ref(null);
const guardando = ref(false);
const errorNuevo = ref(null);

const showHistorial = ref(false);
const bienHistorial = ref(null);
const tratoHistorial = ref(null);
const vinculosHistorial = ref([]);
const cargandoHistorial = ref(false);
const errorHistorial = ref(null);

// ─── Derivados ───────────────────────────────────────────────
const filtrados = computed(() =>
  filtrarTratos(tratosValidos.value, {
    q: busqueda.value,
    estado: estadoFiltro.value,
    tipo: tipoFiltro.value,
    duena: duenaFiltro.value,
  }),
);

const paginacion = computed(() =>
  paginarTratos(filtrados.value, pagina.value, TAMANO_PAGINA),
);
const tratosPagina = computed(() => paginacion.value.items);
const primerRegistro = computed(() => paginacion.value.first);

const hayTratos = computed(
  () => tratosValidos.value.length > 0 || tratosSinDueno.value.length > 0,
);
const hayPendientes = computed(() => bienesSinPropietario.value.length > 0);

const opcionesCasas = computed(() =>
  casas.value.map((c) => ({
    label: `${etiquetaUnidad(c.tipo)} ${c.numero}`,
    value: c.id,
  })),
);

const hayBienes = computed(() => resumen.value.bienes > 0);
const hayCasasDuenas = computed(() => casas.value.length > 0);

const filtrosActivos = computed(
  () =>
    [estadoFiltro.value, tipoFiltro.value, duenaFiltro.value].filter(Boolean)
      .length,
);

const chipsFiltros = computed(() => {
  const chips = [];
  if (estadoFiltro.value) {
    chips.push({
      key: "estado",
      label: labelEstadoTrato(estadoFiltro.value),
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
  if (duenaFiltro.value) {
    const casa = casas.value.find((c) => c.id === duenaFiltro.value);
    chips.push({
      key: "duena",
      label: `Dueña: casa ${casa?.numero || "—"}`,
      quitar: () => {
        duenaFiltro.value = null;
        reiniciarPagina();
      },
    });
  }
  return chips;
});

function nombreCasa(unidadId) {
  const unidad = unidadesVivienda.value.find((u) => u.id === unidadId);
  if (!unidad) return "—";
  return `${etiquetaUnidad(unidad.tipo)} ${unidad.numero}`;
}

// ─── Filtros y URL ───────────────────────────────────────────
function leerUrl() {
  const q = route.query.q;
  if (typeof q === "string") busqueda.value = q;

  const estado = route.query.estado;
  if (
    typeof estado === "string" &&
    OPCIONES_ESTADO.some((o) => o.value === estado)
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

  const duena = route.query.duena;
  if (typeof duena === "string" && casas.value.some((c) => c.id === duena)) {
    duenaFiltro.value = duena;
  }

  const page = Number.parseInt(route.query.page, 10);
  if (Number.isFinite(page) && page > 0) pagina.value = page;

  if (estadoFiltro.value || tipoFiltro.value || duenaFiltro.value) {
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
    delete query.duena;
    delete query.page;
    delete query.nuevo;
    delete query.bien;

    if (busqueda.value.trim()) query.q = busqueda.value.trim();
    if (estadoFiltro.value) query.estado = estadoFiltro.value;
    if (tipoFiltro.value) query.tipo = tipoFiltro.value;
    if (duenaFiltro.value) query.duena = duenaFiltro.value;
    if (pagina.value > 1) query.page = String(pagina.value);

    router.replace({ query }).catch((e) => {
      console.error(
        "Error al sincronizar los filtros de arriendos en la URL",
        e,
      );
    });
  }, 250);
}

watch([busqueda, estadoFiltro, tipoFiltro, duenaFiltro], escribirUrl);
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
  duenaFiltro.value = null;
  reiniciarPagina();
}

function cambiarPagina(event) {
  pagina.value = event.page + 1;
}

// ─── Alta ────────────────────────────────────────────────────
function abrirNuevo(prefill = null) {
  prellenado.value = prefill;
  errorNuevo.value = null;
  showNuevo.value = true;
}

function abrirNuevoDesdeUrl() {
  const duena =
    typeof route.query.duena === "string" ? route.query.duena : null;
  const tipo =
    route.query.tipo === "BODEGA" || route.query.tipo === "ESTACIONAMIENTO"
      ? route.query.tipo
      : null;
  const bien = typeof route.query.bien === "string" ? route.query.bien : null;
  abrirNuevo({ duenoId: duena, tipo, recursoId: bien });

  // Los parámetros de alta son de un solo uso: se retiran de la URL sin tocar
  // los filtros (el chip de la casa dueña queda útil para revisar el trato).
  const query = { ...route.query };
  delete query.nuevo;
  delete query.bien;
  router.replace({ query }).catch((e) => {
    console.error("Error al limpiar los parámetros de alta", e);
  });
}

async function guardarTrato(payload) {
  guardando.value = true;
  errorNuevo.value = null;
  try {
    await registrar(payload);
    showNuevo.value = false;
    exito.value = `El arriendo de ${payload.recursoNombre} a ${nombreCasa(payload.unidadId)} quedó registrado desde el ${formatearFechaCorta(payload.fechaInicio)}.`;
  } catch (e) {
    console.error("Error al registrar el arriendo", e);
    errorNuevo.value = mensajeError(e, "No se pudo registrar el arriendo");
  } finally {
    guardando.value = false;
  }
}

// ─── Terminar / cancelar un trato ────────────────────────────
function confirmarTerminar(trato) {
  const esProgramado = trato.estado === "PROGRAMADO";
  const destino = `${etiquetaUnidad(trato.arrendatarioTipo).toLowerCase()} ${trato.arrendatarioNumero}`;
  confirm.require({
    message: esProgramado
      ? `¿Cancelar el arriendo de ${trato.recursoNombre} a ${destino}, programado desde el ${formatearFechaCorta(trato.fechaInicio)}?`
      : `¿Terminar el arriendo de ${trato.recursoNombre} a ${destino}? Se cierra hoy (${formatearFechaCorta(hoy.value)}) y el historial se conserva.`,
    header: esProgramado ? "Cancelar arriendo" : "Terminar arriendo",
    acceptLabel: esProgramado ? "Cancelar arriendo" : "Terminar",
    rejectLabel: "Volver",
    accept: () => ejecutarTerminar(trato),
  });
}

async function ejecutarTerminar(trato) {
  errorAccion.value = null;
  try {
    await terminar(trato);
    exito.value =
      trato.estado === "PROGRAMADO"
        ? `Se canceló el arriendo programado de ${trato.recursoNombre}.`
        : `El arriendo de ${trato.recursoNombre} con ${etiquetaUnidad(trato.arrendatarioTipo).toLowerCase()} ${trato.arrendatarioNumero} quedó terminado.`;
  } catch (e) {
    console.error("Error al terminar el arriendo", e);
    errorAccion.value = mensajeError(e, "No se pudo terminar el arriendo");
  }
}

// ─── Historial del bien ──────────────────────────────────────
function abrirHistorial(trato) {
  tratoHistorial.value = trato;
  bienHistorial.value = {
    tipo: trato.tipo,
    nombre: trato.recursoNombre,
  };
  vinculosHistorial.value = [];
  errorHistorial.value = null;
  showHistorial.value = true;
  cargarHistorial();
}

async function cargarHistorial() {
  const trato = tratoHistorial.value;
  if (!trato) return;
  cargandoHistorial.value = true;
  errorHistorial.value = null;
  try {
    vinculosHistorial.value = await historial(trato);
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
function irABienes(query = {}) {
  router.push({ name: "Bienes", query });
}

function irABienesPendientes() {
  irABienes({ pendientes: "1" });
}

function irAConfigurarBienes() {
  router.push({ name: "Setup" });
}

function irABienesDeTrato(trato) {
  irABienes({
    pendientes: "1",
    ...(trato?.recursoNombre ? { q: trato.recursoNombre } : {}),
  });
}

function irABienesDesdeDialogo(bien) {
  showNuevo.value = false;
  irABienes({
    pendientes: "1",
    ...(bien?.nombre ? { q: bien.nombre } : {}),
  });
}

function irAUnidades() {
  router.push({ name: "Unidades" });
}

onMounted(async () => {
  await cargar();
  leerUrl();
  inicializadoUrl.value = true;
  if (pagina.value > paginacion.value.paginas) pagina.value = 1;
  if (route.query.nuevo === "1") abrirNuevoDesdeUrl();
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
        <h1 class="text-xl font-bold m-0">Arriendos</h1>
        <p class="text-sm text-text-muted m-0">
          Registra los acuerdos entre propietarios: una casa arrienda su
          estacionamiento o bodega a otra.
        </p>
      </div>
      <div
        class="flex flex-col sm:flex-row gap-2 sm:shrink-0"
        role="group"
        aria-label="Acciones de la vista Arriendos"
      >
        <Button
          label="Unidades"
          icon="pi pi-building"
          severity="secondary"
          class="w-full sm:w-auto"
          @click="irAUnidades"
        />
        <Button
          label="Bienes"
          icon="pi pi-car"
          severity="secondary"
          class="w-full sm:w-auto"
          @click="irABienes()"
        />
        <Button
          v-if="puedeEditar && hayCasasDuenas"
          label="Registrar arriendo"
          icon="pi pi-plus"
          class="w-full sm:w-auto"
          @click="abrirNuevo()"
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
      :key="`aviso-${i}`"
      severity="warn"
      :closable="false"
    >
      {{ aviso }} Los tratos de los bienes restantes siguen disponibles.
    </Message>

    <Message v-if="!puedeEditar && !cargando" severity="info" :closable="false">
      Tu perfil puede consultar los arriendos, pero no registrarlos ni
      terminarlos.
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
          <span class="text-xs text-text-muted">Tratos vigentes</span>
          <span class="text-xl font-bold">{{ resumen.vigentes }}</span>
        </div>
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Programados</span>
          <span class="text-xl font-bold">{{ resumen.programados }}</span>
        </div>
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Bienes</span>
          <span class="text-xl font-bold">{{ resumen.bienes }}</span>
          <span class="text-[11px] text-text-subtle">
            {{ resumen.estacionamientos }} est · {{ resumen.bodegas }} bod
          </span>
        </div>
        <div
          class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-1"
        >
          <span class="text-xs text-text-muted">Sin propietario</span>
          <span
            class="text-xl font-bold"
            :class="resumen.sinPropietario ? 'text-warning' : ''"
          >
            {{ resumen.sinPropietario }}
          </span>
          <span class="text-[11px] text-text-subtle">
            {{ resumen.arrendados }} arrendados hoy
          </span>
        </div>
      </div>

      <Message
        v-if="hayPendientes"
        severity="info"
        :closable="false"
      >
        Hay <strong>{{ bienesSinPropietario.length }}</strong> estacionamiento(s)
        o bodega(s) sin casa dueña. El dueño del bien se declara en
        Configuración → Bienes; aquí solo se registran los arriendos. Hasta
        entonces esos bienes no se pueden arrendar.
        <Button
          label="Ir a Bienes"
          icon="pi pi-car"
          size="small"
          severity="secondary"
          variant="text"
          class="ml-2"
          @click="irABienesPendientes"
        />
      </Message>

      <!-- ─── Búsqueda y filtros ─── -->
      <Card v-if="hayBienes">
        <template #content>
          <div class="flex flex-col gap-3" role="search">
            <div class="relative">
              <IconField class="w-full">
                <InputIcon class="pi pi-search" />
                <InputText
                  id="buscar-arriendos"
                  v-model="busqueda"
                  placeholder="Buscar por bien, casa dueña o arrendataria…"
                  aria-label="Buscar arriendos"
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
                aria-controls="panel-filtros-arriendos"
                @click="mostrarFiltros = !mostrarFiltros"
              />
              <span class="text-xs text-text-muted" aria-live="polite">
                {{ filtrados.length }} de {{ tratosValidos.length }}
                {{ tratosValidos.length === 1 ? "trato" : "tratos" }}
              </span>
            </div>

            <div
              v-if="mostrarFiltros"
              id="panel-filtros-arriendos"
              class="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border bg-inset p-3"
            >
              <div class="flex flex-col gap-1">
                <label
                  for="filtro-estado-arriendo"
                  class="text-xs font-semibold text-text-muted"
                >
                  Estado
                </label>
                <Select
                  id="filtro-estado-arriendo"
                  v-model="estadoFiltro"
                  :options="OPCIONES_ESTADO"
                  optionLabel="label"
                  optionValue="value"
                  placeholder="Todos"
                  class="w-full"
                  @change="reiniciarPagina"
                />
              </div>
              <div class="flex flex-col gap-1">
                <label
                  for="filtro-tipo-arriendo"
                  class="text-xs font-semibold text-text-muted"
                >
                  Bien
                </label>
                <Select
                  id="filtro-tipo-arriendo"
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
                  for="filtro-duena-arriendo"
                  class="text-xs font-semibold text-text-muted"
                >
                  Casa dueña
                </label>
                <Select
                  id="filtro-duena-arriendo"
                  v-model="duenaFiltro"
                  :options="opcionesCasas"
                  optionLabel="label"
                  optionValue="value"
                  placeholder="Todas"
                  filter
                  class="w-full"
                  @change="reiniciarPagina"
                />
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

      <!-- ─── Estados vacíos ─── -->
      <div
        v-if="!hayBienes"
        class="text-center text-text-subprincipal py-10 flex flex-col items-center gap-2"
      >
        <i class="pi pi-car text-3xl" aria-hidden="true" />
        <span>
          Este condominio todavía no tiene estacionamientos de residentes ni
          bodegas registrados.
        </span>
        <Button
          v-if="puedeEditar"
          label="Configurar bienes"
          icon="pi pi-cog"
          severity="secondary"
          variant="text"
          size="small"
          @click="irAConfigurarBienes"
        />
      </div>

      <div
        v-else-if="!hayTratos"
        class="text-center text-text-subprincipal py-10 flex flex-col items-center gap-2"
      >
        <i class="pi pi-arrow-right-arrow-left text-3xl" aria-hidden="true" />
        <span class="max-w-md">
          Aún no hay arriendos registrados. Cuando una casa informe que arrienda
          su estacionamiento o bodega a otra, regístralo aquí con las fechas del
          acuerdo.
        </span>
        <Button
          v-if="puedeEditar"
          label="Registrar el primer arriendo"
          icon="pi pi-plus"
          size="small"
          @click="abrirNuevo()"
        />
      </div>

      <div
        v-else-if="!tratosPagina.length"
        class="text-center text-text-subprincipal py-10 flex flex-col items-center gap-2"
      >
        <i
          :class="
            tratosValidos.length
              ? 'pi pi-search text-3xl'
              : 'pi pi-info-circle text-3xl'
          "
          aria-hidden="true"
        />
        <span v-if="tratosValidos.length">
          Ningún trato coincide con la búsqueda o los filtros.
        </span>
        <span v-else class="max-w-md">
          No hay arriendos válidos registrados. Los datos pendientes de abajo
          necesitan que declares la casa dueña en Configuración → Bienes antes
          de poder arrendarse.
        </span>
        <div class="flex gap-2">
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
                <th>Bien</th>
                <th>Casa dueña</th>
                <th>Casa arrendataria</th>
                <th>Vigencia</th>
                <th>Estado</th>
                <th class="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in tratosPagina" :key="t.key">
                <td>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-semibold">{{ t.recursoNombre }}</span>
                    <Tag
                      :value="t.tipoLabel"
                      severity="secondary"
                      size="small"
                    />
                  </div>
                  <span
                    v-if="t.sectorNombre || t.piso != null"
                    class="text-[11px] text-text-subtle"
                  >
                    {{
                      [t.sectorNombre, t.piso != null ? `Piso ${t.piso}` : null]
                        .filter(Boolean)
                        .join(" · ")
                    }}
                  </span>
                </td>
                <td>
                  <span class="font-medium"
                    >{{ etiquetaUnidad(t.duenoTipo) }}
                    {{ t.duenoNumero || "—" }}</span
                  >
                </td>
                <td>
                  <span class="font-medium"
                    >{{ etiquetaUnidad(t.arrendatarioTipo) }}
                    {{ t.arrendatarioNumero }}</span
                  >
                </td>
                <td>
                  <div class="flex flex-col">
                    <span class="text-sm">{{
                      formatearRango(t.fechaInicio, t.fechaFin)
                    }}</span>
                    <span v-if="t.dias" class="text-[11px] text-text-subtle">
                      {{ t.dias }} día{{ t.dias === 1 ? "" : "s" }}
                    </span>
                  </div>
                </td>
                <td>
                  <Tag
                    :value="labelEstadoTrato(t.estado)"
                    :severity="severityEstadoTrato(t.estado)"
                    size="small"
                  />
                </td>
                <td class="text-right">
                  <div class="flex items-center justify-end gap-1">
                    <Button
                      icon="pi pi-history"
                      severity="secondary"
                      variant="text"
                      size="small"
                      rounded
                      :title="`Ver historial de ${t.recursoNombre}`"
                      :aria-label="`Ver historial de ${t.recursoNombre}`"
                      @click="abrirHistorial(t)"
                    />
                    <Button
                      v-if="puedeEditar"
                      icon="pi pi-ban"
                      severity="danger"
                      variant="text"
                      size="small"
                      rounded
                      :title="
                        t.estado === 'PROGRAMADO'
                          ? 'Cancelar arriendo programado'
                          : 'Terminar arriendo'
                      "
                      :aria-label="
                        t.estado === 'PROGRAMADO'
                          ? `Cancelar el arriendo de ${t.recursoNombre} a ${etiquetaUnidad(t.arrendatarioTipo).toLowerCase()} ${t.arrendatarioNumero}`
                          : `Terminar el arriendo de ${t.recursoNombre} a ${etiquetaUnidad(t.arrendatarioTipo).toLowerCase()} ${t.arrendatarioNumero}`
                      "
                      @click="confirmarTerminar(t)"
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
            v-for="t in tratosPagina"
            :key="t.key"
            class="bg-surface border border-border rounded-lg p-3 flex flex-col gap-2"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <span class="text-base font-bold">{{ t.recursoNombre }}</span>
                <Tag :value="t.tipoLabel" severity="secondary" size="small" />
              </div>
              <Tag
                :value="labelEstadoTrato(t.estado)"
                :severity="severityEstadoTrato(t.estado)"
                size="small"
              />
            </div>

            <div class="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <span class="text-text-muted">Casa dueña</span>
              <span class="font-medium"
                >{{ etiquetaUnidad(t.duenoTipo) }}
                {{ t.duenoNumero || "—" }}</span
              >
              <span class="text-text-muted">Arrendataria</span>
              <span class="font-medium"
                >{{ etiquetaUnidad(t.arrendatarioTipo) }}
                {{ t.arrendatarioNumero }}</span
              >
              <span class="text-text-muted">Vigencia</span>
              <span class="font-medium">{{
                formatearRango(t.fechaInicio, t.fechaFin)
              }}</span>
              <template v-if="t.dias">
                <span class="text-text-muted">Duración</span>
                <span>{{ t.dias }} día{{ t.dias === 1 ? "" : "s" }}</span>
              </template>
            </div>

            <div
              class="flex items-center justify-end gap-1 border-t border-border-soft pt-2"
            >
              <Button
                label="Historial"
                icon="pi pi-history"
                severity="secondary"
                variant="text"
                size="small"
                @click="abrirHistorial(t)"
              />
              <Button
                v-if="puedeEditar"
                :label="t.estado === 'PROGRAMADO' ? 'Cancelar' : 'Terminar'"
                icon="pi pi-ban"
                severity="danger"
                variant="text"
                size="small"
                @click="confirmarTerminar(t)"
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

      <!-- ─── Datos pendientes: usos legacy sin dueño ─── -->
      <section
        v-if="tratosSinDueno.length"
        class="flex flex-col gap-2 rounded-lg border border-border bg-inset p-3"
        aria-label="Datos pendientes de dueño"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-semibold m-0 flex items-center gap-2">
            <i
              class="pi pi-exclamation-triangle text-warning"
              aria-hidden="true"
            />
            Datos pendientes: {{ tratosSinDueno.length }} uso{{
              tratosSinDueno.length === 1 ? "" : "s"
            }}
            sin dueño
          </h2>
          <Button
            label="Ver en Bienes"
            icon="pi pi-car"
            severity="secondary"
            variant="text"
            size="small"
            @click="irABienesPendientes"
          />
        </div>
        <p class="text-xs text-text-muted m-0">
          Estos arriendos quedaron registrados sin casa dueña y no cuentan como
          contratos válidos. Declara el dueño del bien en Configuración → Bienes
          para regularizarlos.
        </p>
        <div class="flex flex-col gap-2">
          <div
            v-for="t in tratosSinDueno"
            :key="`pendiente-${t.key}`"
            class="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-border-soft bg-surface p-2"
          >
            <div class="min-w-0 sm:mr-auto">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-sm">{{
                  t.recursoNombre
                }}</span>
                <Tag :value="t.tipoLabel" severity="secondary" size="small" />
                <Tag
                  :value="labelEstadoTrato(t.estado)"
                  :severity="severityEstadoTrato(t.estado)"
                  size="small"
                />
              </div>
              <span class="text-xs text-text-muted">
                Uso por
                {{ etiquetaUnidad(t.arrendatarioTipo).toLowerCase() }}
                {{ t.arrendatarioNumero }} ·
                {{ formatearRango(t.fechaInicio, t.fechaFin) }}
              </span>
            </div>
            <Button
              v-if="puedeEditar"
              label="Declarar dueño"
              icon="pi pi-user-plus"
              severity="secondary"
              variant="outlined"
              size="small"
              @click="irABienesDeTrato(t)"
            />
          </div>
        </div>
      </section>
    </template>

    <!-- ─── Diálogos ─── -->
    <DialogoArriendo
      v-model:visible="showNuevo"
      :unidades="unidadesVivienda"
      :casas="casas"
      :estacionamientos="estacionamientos"
      :bodegas="bodegas"
      :tratos="tratos"
      :prellenado="prellenado"
      :guardando="guardando"
      :error="errorNuevo || ''"
      @guardar="guardarTrato"
      @ir-bienes="irABienesDesdeDialogo"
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
