<script setup>
import { ref, onMounted, computed } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { finanzasService } from "@/services/finanzasService";
import { usePaginacion } from "@/composables/usePaginacion";
import { useErrorApi } from "@/composables/useErrorApi";
import { useIdempotencia } from "@/composables/useIdempotencia";
import MoneyInput from "@/components/finanzas/MoneyInput.vue";
import MoneyText from "@/components/finanzas/MoneyText.vue";

import Card from "primevue/card";
import Button from "primevue/button";
import Dialog from "primevue/dialog";
import InputText from "primevue/inputtext";
import Textarea from "primevue/textarea";
import Select from "primevue/select";
import DatePicker from "primevue/datepicker";
import Tag from "primevue/tag";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import Paginator from "primevue/paginator";

const auth = useAuthStore();
const { mostrarError, erroresPorCampo } = useErrorApi();

const loading = ref(true);
const error = ref(null);
const gastos = ref([]);
const pagGastos = usePaginacion();
const categorias = ref([]);
const cuentas = ref([]);

const filtroCategoria = ref(null);
const filtroDesde = ref(null);
const filtroHasta = ref(null);
const filtroSoloActivos = ref(true);

const showCrear = ref(false);
const showAnular = ref(false);
const gastoSeleccionado = ref(null);
const erroresCampo = ref({});

const form = ref({
  categoriaId: null,
  cuentaOrigenId: null,
  descripcion: "",
  monto: null,
  fechaGasto: new Date(),
  proveedorTexto: "",
  numeroDocumento: "",
  documentoUrl: "",
  casoId: null,
});

const motivoAnulacion = ref("");
const falloCrear = ref(false);
const gastoFallidoId = ref(null);
const huellaCrear = computed(() =>
  JSON.stringify({
    ...form.value,
    fechaGasto: formatearFecha(form.value.fechaGasto),
  }),
);
const huellaAnular = computed(() => motivoAnulacion.value);
const { enCurso: enCursoCrear, ejecutar: ejecutarCrear } = useIdempotencia(huellaCrear);
const { enCurso: enCursoAnular, ejecutar: ejecutarAnular } = useIdempotencia(huellaAnular);

function limpiarErrores() {
  erroresCampo.value = {};
}

async function cargar() {
  const cid = auth.condominioActualId;
  if (!cid) return;
  loading.value = true;
  error.value = null;
  try {
    const [gastosRes, catRes, cuentasRes] = await Promise.all([
      finanzasService.listarGastos(cid, { soloActivos: filtroSoloActivos.value, ...pagGastos.paramsPaginacion.value }),
      finanzasService.listarCategorias(cid),
      finanzasService.listarCuentas(cid),
    ]);
    pagGastos.actualizar(gastosRes.data);
    gastos.value = pagGastos.contenido.value;
    categorias.value = catRes.data;
    cuentas.value = cuentasRes.data;
  } catch (e) {
    mostrarError(e, "No se pudieron cargar los gastos");
    error.value = "No se pudieron cargar los gastos";
  } finally {
    loading.value = false;
  }
}

async function buscar() {
  const cid = auth.condominioActualId;
  if (!cid) return;
  pagGastos.reiniciar();
  loading.value = true;
  error.value = null;
  try {
    const params = { soloActivos: filtroSoloActivos.value, ...pagGastos.paramsPaginacion.value };
    if (filtroCategoria.value) params.categoriaId = filtroCategoria.value;
    if (filtroDesde.value) params.desde = formatearFecha(filtroDesde.value);
    if (filtroHasta.value) params.hasta = formatearFecha(filtroHasta.value);
    const { data } = await finanzasService.listarGastos(cid, params);
    pagGastos.actualizar(data);
    gastos.value = pagGastos.contenido.value;
  } catch (e) {
    mostrarError(e, "No se pudieron buscar los gastos");
    error.value = "No se pudieron buscar los gastos";
  } finally {
    loading.value = false;
  }
}

function formatearFecha(d) {
  if (!d) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function abrirCrear() {
  limpiarErrores();
  if (!falloCrear.value) {
    form.value = {
      categoriaId: null,
      cuentaOrigenId: null,
      descripcion: "",
      monto: null,
      fechaGasto: new Date(),
      proveedorTexto: "",
      numeroDocumento: "",
      documentoUrl: "",
      casoId: null,
    };
  }
  falloCrear.value = false;
  showCrear.value = true;
}

async function crearGasto() {
  if (enCursoCrear.value) return;
  const cid = auth.condominioActualId;
  if (!cid) return;
  limpiarErrores();
  try {
    await ejecutarCrear(async (clave) => {
      const payload = {
        ...form.value,
        fechaGasto: formatearFecha(form.value.fechaGasto),
      };
      await finanzasService.crearGasto(cid, payload, {
        headers: { "Idempotency-Key": clave },
      });
    });
    falloCrear.value = false;
    showCrear.value = false;
    limpiarErrores();
    await cargar();
  } catch (e) {
    falloCrear.value = true;
    erroresCampo.value = erroresPorCampo(e);
    mostrarError(e, "No se pudo crear el gasto");
  }
}

function abrirAnular(gasto) {
  limpiarErrores();
  gastoSeleccionado.value = gasto;
  if (gastoFallidoId.value !== gasto.id) motivoAnulacion.value = "";
  gastoFallidoId.value = null;
  showAnular.value = true;
}

async function anularGasto() {
  if (enCursoAnular.value) return;
  const cid = auth.condominioActualId;
  if (!cid || !gastoSeleccionado.value) return;
  limpiarErrores();
  try {
    await ejecutarAnular(async (clave) => {
      await finanzasService.anularGasto(
        cid,
        gastoSeleccionado.value.id,
        motivoAnulacion.value,
        { headers: { "Idempotency-Key": clave } },
      );
    });
    gastoFallidoId.value = null;
    showAnular.value = false;
    gastoSeleccionado.value = null;
    limpiarErrores();
    await cargar();
  } catch (e) {
    gastoFallidoId.value = gastoSeleccionado.value?.id ?? null;
    erroresCampo.value = erroresPorCampo(e);
    mostrarError(e, "No se pudo anular el gasto");
  }
}

const categoriasFiltradas = computed(() =>
  categorias.value.filter((c) => c.activa !== false)
);

const cuentasActivas = computed(() =>
  cuentas.value.filter((c) => c.activa !== false)
);

const estadoSeverity = (estado) => {
  if (estado === "REGISTRADO") return "success";
  if (estado === "ANULADO") return "danger";
  return "info";
};

onMounted(() => {
  cargar();
});
</script>

<template>
  <div class="p-4 flex flex-col gap-4">
    <div class="flex justify-between items-center">
      <h1 class="text-xl font-bold m-0">Gastos</h1>
      <Button label="Nuevo gasto" icon="pi pi-plus" size="small" @click="abrirCrear" />
    </div>

    <Card>
      <template #content>
        <div class="flex flex-wrap gap-2 items-end">
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-muted">Categoría</label>
            <Select
              v-model="filtroCategoria"
              :options="categoriasFiltradas"
              optionLabel="nombre"
              optionValue="id"
              placeholder="Todas"
              class="w-48"
              size="small"
              clearable
            />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-muted">Desde</label>
            <DatePicker v-model="filtroDesde" size="small" class="w-36" />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-muted">Hasta</label>
            <DatePicker v-model="filtroHasta" size="small" class="w-36" />
          </div>
          <div class="flex items-center gap-2">
            <label class="text-xs text-text-muted">Solo activos</label>
            <input type="checkbox" v-model="filtroSoloActivos" />
          </div>
          <Button label="Buscar" icon="pi pi-search" size="small" severity="secondary" @click="buscar" />
        </div>
      </template>
    </Card>

    <Skeleton v-if="loading" width="100%" height="300px" />
    <Message v-else-if="error" severity="error">{{ error }}</Message>

    <template v-else>
      <div v-if="!gastos.length" class="text-center text-text-subprincipal py-8">
        No hay gastos registrados
      </div>
      <div v-else class="flex flex-col gap-2">
        <div
          v-for="g in gastos"
          :key="g.id"
          class="surface-card p-3 border-round shadow-1 flex flex-col sm:flex-row sm:items-center gap-2"
        >
          <div class="flex-1">
            <div class="flex items-center gap-2">
              <span class="font-medium">{{ g.descripcion }}</span>
              <Tag :value="g.estado" :severity="estadoSeverity(g.estado)" size="small" />
            </div>
            <div class="text-sm text-text-muted">
              {{ g.fechaGasto }} — {{ g.categoriaNombre }}
              <span v-if="g.proveedorTexto"> — {{ g.proveedorTexto }}</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <MoneyText :monto="g.monto" class="font-bold text-lg" />
            <Button
              v-if="g.estado === 'REGISTRADO'"
              icon="pi pi-ban"
              severity="danger"
              variant="text"
              size="small"
              @click="abrirAnular(g)"
            />
          </div>
        </div>
        <Paginator
          :rows="pagGastos.tamano.value"
          :totalRecords="pagGastos.totalElementos.value"
          :first="pagGastos.pagina.value * pagGastos.tamano.value"
          @page="pagGastos.alCambiarPagina($event); cargar()"
        />
      </div>
    </template>

    <Dialog :draggable="false" v-model:visible="showCrear" header="Nuevo gasto" modal :closable="!enCursoCrear" :closeOnEscape="!enCursoCrear" :dismissableMask="false" :style="{ width: '95%', maxWidth: '500px' }" @hide="limpiarErrores">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-sm">Categoría</label>
          <Select
            v-model="form.categoriaId"
            :options="categoriasFiltradas"
            optionLabel="nombre"
            optionValue="id"
            placeholder="Seleccionar"
            :invalid="!!erroresCampo.categoriaId"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Cuenta origen</label>
          <Select
            v-model="form.cuentaOrigenId"
            :options="cuentasActivas"
            optionLabel="nombre"
            optionValue="id"
            placeholder="Seleccionar"
            :invalid="!!erroresCampo.cuentaOrigenId"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Descripción</label>
          <Textarea v-model="form.descripcion" rows="2" :invalid="!!erroresCampo.descripcion" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Monto</label>
          <MoneyInput v-model="form.monto" :min="0" class="w-full" :invalid="!!erroresCampo.monto" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Fecha gasto</label>
          <DatePicker v-model="form.fechaGasto" :invalid="!!erroresCampo.fechaGasto" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Proveedor</label>
          <InputText v-model="form.proveedorTexto" placeholder="Opcional" :invalid="!!erroresCampo.proveedorTexto" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">N° documento</label>
          <InputText v-model="form.numeroDocumento" placeholder="Opcional" :invalid="!!erroresCampo.numeroDocumento" />
        </div>
      </div>
      <template #footer>
        <Button severity="secondary" label="Cancelar" :disabled="enCursoCrear" @click="showCrear = false" />
        <Button label="Guardar" :loading="enCursoCrear" :disabled="enCursoCrear" @click="crearGasto" />
      </template>
    </Dialog>

    <Dialog :draggable="false" v-model:visible="showAnular" header="Anular gasto" modal :closable="!enCursoAnular" :closeOnEscape="!enCursoAnular" :dismissableMask="false" :style="{ width: '95%', maxWidth: '400px' }" @hide="limpiarErrores">
      <div class="flex flex-col gap-3">
        <p class="text-sm m-0">¿Estás seguro de anular este gasto?</p>
        <p class="text-sm text-text-muted m-0">{{ gastoSeleccionado?.descripcion }}</p>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Motivo</label>
          <Textarea v-model="motivoAnulacion" rows="2" placeholder="Indica el motivo de anulación" :invalid="!!erroresCampo.motivo" />
        </div>
      </div>
      <template #footer>
        <Button severity="secondary" label="Cancelar" :disabled="enCursoAnular" @click="showAnular = false" />
        <Button label="Anular" severity="danger" :loading="enCursoAnular" :disabled="enCursoAnular" @click="anularGasto" />
      </template>
    </Dialog>
  </div>
</template>
