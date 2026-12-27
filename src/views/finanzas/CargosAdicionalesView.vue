<script setup>
import { ref, onMounted, computed } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { finanzasService } from "@/services/finanzasService";
import { useUnidades } from "@/composables/useUnidades";
import { useErrorApi } from "@/composables/useErrorApi";
import { useIdempotencia } from "@/composables/useIdempotencia";
import { leerErrorApi } from "@/utils/errores";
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

const auth = useAuthStore();
const { unidades, cargarUnidades } = useUnidades();
const { mostrarError, erroresPorCampo } = useErrorApi();

const loading = ref(true);
const error = ref(null);
const cargos = ref([]);
const categorias = ref([]);

const filtroEstado = ref(null);

const showCrear = ref(false);
const showAnular = ref(false);
const cargoSeleccionado = ref(null);
const errorCrear = ref(null);
const errorAnular = ref(null);
const erroresForm = ref({});
const erroresAnular = ref({});
const falloCrear = ref(false);
const cargoFallidoId = ref(null);

const form = ref({
  unidadId: null,
  categoriaId: null,
  descripcion: "",
  monto: null,
  fechaCargo: new Date(),
  fechaVencimiento: null,
  casoId: null,
});
const motivoAnulacion = ref("");
const huellaCrear = computed(() =>
  JSON.stringify({
    ...form.value,
    fechaCargo: formatearFecha(form.value.fechaCargo),
    fechaVencimiento: form.value.fechaVencimiento
      ? formatearFecha(form.value.fechaVencimiento)
      : null,
  }),
);
const idempCrear = useIdempotencia(huellaCrear);
const idempAnular = useIdempotencia(() => ({
  cargoId: cargoSeleccionado.value?.id ?? null,
  motivo: motivoAnulacion.value,
}));
const enviandoCrear = idempCrear.enCurso;
const enviandoAnular = idempAnular.enCurso;

async function cargar() {
  const cid = auth.condominioActualId;
  if (!cid) return;
  loading.value = true;
  error.value = null;
  try {
    const [cargosRes, catRes] = await Promise.all([
      finanzasService.listarCargosAdicionales(cid, { estado: filtroEstado.value || undefined }),
      finanzasService.listarCategorias(cid),
    ]);
    cargos.value = cargosRes.data;
    categorias.value = catRes.data;
  } catch (e) {
    const fallback = "No se pudieron cargar los cargos adicionales";
    error.value = leerErrorApi(e, fallback).message;
    mostrarError(e, fallback);
  } finally {
    loading.value = false;
  }
}

function abrirCrear() {
  errorCrear.value = null;
  erroresForm.value = {};
  if (!falloCrear.value) {
    form.value = {
      unidadId: null,
      categoriaId: null,
      descripcion: "",
      monto: null,
      fechaCargo: new Date(),
      fechaVencimiento: null,
      casoId: null,
    };
  }
  falloCrear.value = false;
  showCrear.value = true;
}

async function crearCargo() {
  if (enviandoCrear.value) return;
  const cid = auth.condominioActualId;
  if (!cid) return;
  errorCrear.value = null;
  erroresForm.value = {};
  try {
    await idempCrear.ejecutar(async (clave) => {
      const payload = {
        ...form.value,
        fechaCargo: formatearFecha(form.value.fechaCargo),
        fechaVencimiento: form.value.fechaVencimiento ? formatearFecha(form.value.fechaVencimiento) : null,
      };
      await finanzasService.crearCargoAdicional(cid, payload, {
        headers: { "Idempotency-Key": clave },
      });
    });
    falloCrear.value = false;
    showCrear.value = false;
    await cargar();
  } catch (e) {
    falloCrear.value = true;
    const fallback = "No se pudo crear el cargo adicional";
    errorCrear.value = leerErrorApi(e, fallback).message;
    erroresForm.value = erroresPorCampo(e);
    mostrarError(e, fallback);
  }
}

function abrirAnular(cargo) {
  errorAnular.value = null;
  erroresAnular.value = {};
  cargoSeleccionado.value = cargo;
  if (cargoFallidoId.value !== cargo.id) motivoAnulacion.value = "";
  cargoFallidoId.value = null;
  showAnular.value = true;
}

async function anularCargo() {
  if (enviandoAnular.value) return;
  const cid = auth.condominioActualId;
  const cargo = cargoSeleccionado.value;
  if (!cid || !cargo) return;
  errorAnular.value = null;
  erroresAnular.value = {};
  try {
    await idempAnular.ejecutar(async (clave) => {
      await finanzasService.anularCargoAdicional(cid, cargo.id, motivoAnulacion.value, {
        headers: { "Idempotency-Key": clave },
      });
    });
    cargoFallidoId.value = null;
    showAnular.value = false;
    cargoSeleccionado.value = null;
    await cargar();
  } catch (e) {
    cargoFallidoId.value = cargo.id;
    const fallback = "No se pudo anular el cargo adicional";
    errorAnular.value = leerErrorApi(e, fallback).message;
    erroresAnular.value = erroresPorCampo(e);
    mostrarError(e, fallback);
  }
}

function formatearFecha(d) {
  if (!d) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const categoriasActivas = computed(() =>
  categorias.value.filter((c) => c.activa !== false)
);

const estadoSeverity = (estado) => {
  if (estado === "PENDIENTE" || estado === "ACTIVO") return "warn";
  if (estado === "PAGADO") return "success";
  if (estado === "ANULADO") return "danger";
  return "info";
};

onMounted(() => {
  cargarUnidades();
  cargar();
});
</script>

<template>
  <div class="p-4 flex flex-col gap-4">
    <div class="flex justify-between items-center">
      <h1 class="text-xl font-bold m-0">Cargos Adicionales</h1>
      <Button label="Nuevo cargo" icon="pi pi-plus" size="small" @click="abrirCrear" />
    </div>

    <Card>
      <template #content>
        <div class="flex gap-2 items-center">
          <Select
            v-model="filtroEstado"
            :options="[
              { label: 'Todos', value: null },
              { label: 'Pendiente', value: 'PENDIENTE' },
              { label: 'Pagado', value: 'PAGADO' },
              { label: 'Anulado', value: 'ANULADO' },
            ]"
            optionLabel="label"
            optionValue="value"
            placeholder="Estado"
            class="w-40"
            size="small"
            @change="cargar"
          />
        </div>
      </template>
    </Card>

    <Skeleton v-if="loading" width="100%" height="300px" />
    <Message v-else-if="error" severity="error">{{ error }}</Message>

    <template v-else>
      <div v-if="!cargos.length" class="text-center text-text-subprincipal py-8">
        No hay cargos adicionales registrados
      </div>
      <div v-else class="flex flex-col gap-2">
        <div
          v-for="c in cargos"
          :key="c.id"
          class="surface-card p-3 border-round shadow-1"
        >
          <div class="flex items-center justify-between">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-medium">{{ c.descripcion }}</span>
                <Tag :value="c.estado" :severity="estadoSeverity(c.estado)" size="small" />
              </div>
              <div class="text-sm text-text-muted">
                Unidad {{ c.unidadNumero }} — {{ c.categoriaNombre }}
                <span v-if="c.fechaVencimiento"> — Vence: {{ c.fechaVencimiento }}</span>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <MoneyText class="font-bold text-lg" :monto="c.monto" />
              <Button
                v-if="c.estado !== 'ANULADO'"
                icon="pi pi-ban"
                severity="danger"
                variant="text"
                size="small"
                @click="abrirAnular(c)"
              />
            </div>
          </div>
        </div>
      </div>
    </template>

    <Dialog :draggable="false" v-model:visible="showCrear" header="Nuevo cargo adicional" modal :closable="!enviandoCrear" :closeOnEscape="!enviandoCrear" :dismissableMask="false" :style="{ width: '95%', maxWidth: '500px' }">
      <Message v-if="errorCrear" severity="error" class="mb-3">{{ errorCrear }}</Message>
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-sm">Unidad</label>
          <Select
            v-model="form.unidadId"
            :options="unidades"
            optionLabel="numero"
            optionValue="id"
            placeholder="Seleccionar"
            :invalid="Boolean(erroresForm.unidadId)"
          />
          <small v-if="erroresForm.unidadId" class="text-danger text-xs">{{ erroresForm.unidadId }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Categoría</label>
          <Select
            v-model="form.categoriaId"
            :options="categoriasActivas"
            optionLabel="nombre"
            optionValue="id"
            placeholder="Seleccionar"
            :invalid="Boolean(erroresForm.categoriaId)"
          />
          <small v-if="erroresForm.categoriaId" class="text-danger text-xs">{{ erroresForm.categoriaId }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Descripción</label>
          <Textarea v-model="form.descripcion" rows="2" :invalid="Boolean(erroresForm.descripcion)" />
          <small v-if="erroresForm.descripcion" class="text-danger text-xs">{{ erroresForm.descripcion }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Monto</label>
          <MoneyInput v-model="form.monto" :min="0" class="w-full" :invalid="Boolean(erroresForm.monto)" />
          <small v-if="erroresForm.monto" class="text-danger text-xs">{{ erroresForm.monto }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Fecha cargo</label>
          <DatePicker v-model="form.fechaCargo" :invalid="Boolean(erroresForm.fechaCargo)" />
          <small v-if="erroresForm.fechaCargo" class="text-danger text-xs">{{ erroresForm.fechaCargo }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Fecha vencimiento</label>
          <DatePicker v-model="form.fechaVencimiento" :invalid="Boolean(erroresForm.fechaVencimiento)" />
          <small v-if="erroresForm.fechaVencimiento" class="text-danger text-xs">{{ erroresForm.fechaVencimiento }}</small>
        </div>
      </div>
      <template #footer>
        <Button severity="secondary" label="Cancelar" :disabled="enviandoCrear" @click="showCrear = false" />
        <Button label="Guardar" :loading="enviandoCrear" :disabled="enviandoCrear" @click="crearCargo" />
      </template>
    </Dialog>

    <Dialog :draggable="false" v-model:visible="showAnular" header="Anular cargo" modal :closable="!enviandoAnular" :closeOnEscape="!enviandoAnular" :dismissableMask="false" :style="{ width: '95%', maxWidth: '400px' }">
      <Message v-if="errorAnular" severity="error" class="mb-3">{{ errorAnular }}</Message>
      <div class="flex flex-col gap-3">
        <p class="text-sm m-0">¿Estás seguro de anular este cargo?</p>
        <p class="text-sm text-text-muted m-0">
          {{ cargoSeleccionado?.descripcion }} — <MoneyText :monto="cargoSeleccionado?.monto" />
        </p>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Motivo</label>
          <Textarea v-model="motivoAnulacion" rows="2" placeholder="Indica el motivo" :invalid="Boolean(erroresAnular.motivo)" />
          <small v-if="erroresAnular.motivo" class="text-danger text-xs">{{ erroresAnular.motivo }}</small>
        </div>
      </div>
      <template #footer>
        <Button severity="secondary" label="Cancelar" :disabled="enviandoAnular" @click="showAnular = false" />
        <Button label="Anular" severity="danger" :loading="enviandoAnular" :disabled="enviandoAnular" @click="anularCargo" />
      </template>
    </Dialog>
  </div>
</template>
