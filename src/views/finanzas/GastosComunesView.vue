<script setup>
import { ref, onMounted } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { finanzasService } from "@/services/finanzasService";
import { useErrorApi } from "@/composables/useErrorApi";
import { useIdempotencia } from "@/composables/useIdempotencia";
import { leerErrorApi } from "@/utils/errores";
import { formatearPorcentaje } from "@/utils/moneda";
import MoneyInput from "@/components/finanzas/MoneyInput.vue";
import MoneyText from "@/components/finanzas/MoneyText.vue";

import Card from "primevue/card";
import Button from "primevue/button";
import Dialog from "primevue/dialog";
import InputText from "primevue/inputtext";
import DatePicker from "primevue/datepicker";
import Tag from "primevue/tag";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";

const auth = useAuthStore();
const { mostrarError, erroresPorCampo } = useErrorApi();

const loading = ref(true);
const error = ref(null);
const errorDetalle = ref(null);
const periodos = ref([]);

const showCrear = ref(false);
const showDetalle = ref(false);
const detalle = ref(null);
const errorCrear = ref(null);
const erroresForm = ref({});
const falloCrear = ref(false);

const form = ref({
  periodo: "",
  fechaVencimiento: null,
  montoBase: null,
});
const idempPeriodo = useIdempotencia(form);
const enviando = idempPeriodo.enCurso;

async function cargar() {
  const cid = auth.condominioActualId;
  if (!cid) return;
  loading.value = true;
  error.value = null;
  try {
    const { data } = await finanzasService.listarGastosComunes(cid);
    periodos.value = data;
  } catch (e) {
    const fallback = "No se pudieron cargar los gastos comunes";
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
    const ahora = new Date();
    const mes = String(ahora.getMonth() + 1).padStart(2, "0");
    form.value = {
      periodo: `${ahora.getFullYear()}-${mes}`,
      fechaVencimiento: new Date(ahora.getFullYear(), ahora.getMonth() + 1, 10),
      montoBase: null,
    };
  }
  falloCrear.value = false;
  showCrear.value = true;
}

async function crearPeriodo() {
  if (enviando.value) return;
  const cid = auth.condominioActualId;
  if (!cid) return;
  errorCrear.value = null;
  erroresForm.value = {};
  try {
    await idempPeriodo.ejecutar(async (clave) => {
      const d = form.value.fechaVencimiento;
      const fechaVencimiento = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      await finanzasService.crearGastoComun(
        cid,
        {
          periodo: form.value.periodo,
          fechaVencimiento,
          montoBase: form.value.montoBase,
        },
        { headers: { "Idempotency-Key": clave } },
      );
    });
    falloCrear.value = false;
    showCrear.value = false;
    await cargar();
  } catch (e) {
    falloCrear.value = true;
    const fallback = "No se pudo crear el periodo";
    errorCrear.value = leerErrorApi(e, fallback).message;
    erroresForm.value = erroresPorCampo(e);
    mostrarError(e, fallback);
  }
}

async function verDetalle(p) {
  const cid = auth.condominioActualId;
  if (!cid) return;
  errorDetalle.value = null;
  try {
    const { data } = await finanzasService.obtenerGastoComun(cid, p.id);
    detalle.value = data;
    showDetalle.value = true;
  } catch (e) {
    const fallback = "No se pudo cargar el detalle del periodo";
    errorDetalle.value = leerErrorApi(e, fallback).message;
    mostrarError(e, fallback);
  }
}

function estadoSeverity(estado) {
  if (estado === "ABIERTO") return "success";
  if (estado === "CERRADO") return "info";
  if (estado === "PENDIENTE") return "warn";
  return "info";
}

function pagoSeverity(estado) {
  if (estado === "PAGADO") return "success";
  if (estado === "PENDIENTE") return "warn";
  if (estado === "VENCIDO") return "danger";
  return "info";
}

onMounted(cargar);
</script>

<template>
  <div class="p-4 flex flex-col gap-4">
    <div class="flex justify-between items-center">
      <h1 class="text-xl font-bold m-0">Gastos Comunes</h1>
      <Button label="Nuevo periodo" icon="pi pi-plus" size="small" @click="abrirCrear" />
    </div>

    <Skeleton v-if="loading" width="100%" height="300px" />
    <Message v-else-if="error" severity="error">{{ error }}</Message>

    <template v-else>
      <Message v-if="errorDetalle" severity="error">{{ errorDetalle }}</Message>
      <div v-if="!periodos.length" class="text-center text-text-subprincipal py-8">
        No hay periodos registrados
      </div>
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Card
          v-for="p in periodos"
          :key="p.id"
          class="cursor-pointer hover:shadow-3 transition-shadow"
          @click="verDetalle(p)"
        >
          <template #title>
            <div class="flex items-center justify-between">
              <span>{{ p.periodo }}</span>
              <Tag :value="p.estado" :severity="estadoSeverity(p.estado)" size="small" />
            </div>
          </template>
          <template #content>
            <div class="flex flex-col gap-1 text-sm">
              <div class="flex justify-between">
                <span class="text-text-muted">Vencimiento</span>
                <span>{{ p.fechaVencimiento }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-text-muted">Esperado</span>
                <MoneyText :monto="p.montoEsperado" />
              </div>
              <div class="flex justify-between">
                <span class="text-text-muted">Recaudado</span>
                <MoneyText class="font-semibold text-success-strong" :monto="p.montoRecaudado" />
              </div>
              <div class="flex justify-between">
                <span class="text-text-muted">Pagado</span>
                <span>{{ p.unidadesPagadas }}/{{ p.totalUnidades }} ({{ formatearPorcentaje(p.porcentajePagado) }})</span>
              </div>
            </div>
          </template>
        </Card>
      </div>
    </template>

    <Dialog :draggable="false" v-model:visible="showCrear" header="Nuevo periodo" modal :closable="!enviando" :closeOnEscape="!enviando" :dismissableMask="false" :style="{ width: '95%', maxWidth: '400px' }">
      <Message v-if="errorCrear" severity="error" class="mb-3">{{ errorCrear }}</Message>
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-sm">Periodo (YYYY-MM)</label>
          <InputText v-model="form.periodo" placeholder="2026-07" :invalid="Boolean(erroresForm.periodo)" />
          <small v-if="erroresForm.periodo" class="text-danger text-xs">{{ erroresForm.periodo }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Fecha vencimiento</label>
          <DatePicker v-model="form.fechaVencimiento" :invalid="Boolean(erroresForm.fechaVencimiento)" />
          <small v-if="erroresForm.fechaVencimiento" class="text-danger text-xs">{{ erroresForm.fechaVencimiento }}</small>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm">Monto base</label>
          <MoneyInput v-model="form.montoBase" :min="0" class="w-full" :invalid="Boolean(erroresForm.montoBase)" />
          <small v-if="erroresForm.montoBase" class="text-danger text-xs">{{ erroresForm.montoBase }}</small>
        </div>
      </div>
      <template #footer>
        <Button severity="secondary" label="Cancelar" :disabled="enviando" @click="showCrear = false" />
        <Button label="Crear" :loading="enviando" :disabled="enviando" @click="crearPeriodo" />
      </template>
    </Dialog>

    <Dialog :draggable="false" v-model:visible="showDetalle" header="Detalle del periodo" modal :style="{ width: '95%', maxWidth: '600px' }">
      <template v-if="detalle">
        <p class="text-sm text-text-muted m-0 mb-3">{{ detalle.resumen?.periodo }} — {{ detalle.resumen?.estado }}</p>
        <div class="flex flex-col gap-2">
          <div
            v-for="c in detalle.cuotas"
            :key="c.id"
            class="flex justify-between items-center pb-2 border-bottom-1 surface-border"
          >
            <div>
              <span class="font-medium">{{ c.unidadNumero }}</span>
              <Tag
                :value="c.estadoPago"
                :severity="pagoSeverity(c.estadoPago)"
                size="small"
                class="ml-2"
              />
              <span v-if="c.fechaPago" class="text-xs text-text-subprincipal ml-2">{{ c.fechaPago }}</span>
            </div>
            <MoneyText class="font-semibold" :monto="c.monto" />
          </div>
        </div>
      </template>
    </Dialog>
  </div>
</template>
