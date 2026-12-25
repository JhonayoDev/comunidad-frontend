<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import { dashboardService } from "@/services/dashboardService";
import TarjetaAccesosActivos from "@/components/stats/TarjetaAccesosActivos.vue";
import TarjetaEncomiendasPendientes from "@/components/stats/TarjetaEncomiendasPendientes.vue";

import Card from "primevue/card";
import Tag from "primevue/tag";
import Badge from "primevue/badge";
import Avatar from "primevue/avatar";
import Button from "primevue/button";
import Message from "primevue/message";
import Skeleton from "primevue/skeleton";
import { useSetupConfiguracion, hidratarGuardados } from "@/composables/useSetupConfiguracion";
import { espaciosService } from "@/services/espaciosService";
import { encomiendasService } from "@/services/encomiendasService";
import { estacionamientosService } from "@/services/estacionamientosService";
import { bodegasService } from "@/services/bodegasService";
import { contarBienesPendientes } from "@/utils/bienes";

const router = useRouter();
const auth = useAuthStore();
const dashboard = ref(null);
const loading = ref(true);
const error = ref(null);
const bienesPendientes = ref(null);

const { pasos, configuraciónCompleta, sincronizarTotales, totalEspacios, totalAccesos } =
  useSetupConfiguracion();

const pasosPendientes = computed(() =>
  pasos.value.filter((p) => !p.completado && !p.oculto),
);

async function cargar() {
  const cid = auth.condominioActualId;
  if (!cid) return;
  loading.value = true;
  error.value = null;
  try {
    const { data } = await dashboardService.admin(cid);
    dashboard.value = data;
    sincronizarTotales(data?.totales);
  } catch (e) {
    console.error("Error al cargar dashboard admin", e);
    error.value = "Error al cargar el dashboard";
  } finally {
    loading.value = false;
  }
  // Misma fuente que el wizard: flags persistidos + conteos de espacios y
  // accesos. Sin esto el banner discrepa del Setup (áreas/accesos siempre
  // pendientes). En gracia los GET funcionan, así que el conteo llega igual.
  hidratarGuardados(cid);
  try {
    const espRes = await espaciosService.getEspacios(cid);
    const listaEsp = Array.isArray(espRes.data) ? espRes.data : [];
    totalEspacios.value = listaEsp.filter((e) => e.activo !== false).length;
  } catch (e) {
    if (e?.response?.status !== 403 && e?.response?.status !== 404) {
      console.error("Error al cargar los espacios comunes", e);
    }
    totalEspacios.value = null;
  }
  try {
    const accRes = await encomiendasService.getAccesosEncomiendas(cid);
    const listaAcc = Array.isArray(accRes.data) ? accRes.data : [];
    totalAccesos.value = listaAcc.filter((a) => a.activo !== false).length;
  } catch (e) {
    if (e?.response?.status !== 403 && e?.response?.status !== 404) {
      console.error("Error al cargar los accesos del condominio", e);
    }
    totalAccesos.value = null;
  }
  // Bienes sin casa dueña declarada (banner de configuración). Degrada en
  // silencio: el dashboard no depende de este conteo.
  try {
    const [estRes, bodRes] = await Promise.all([
      estacionamientosService.getEstacionamientos(cid),
      bodegasService.getBodegas(cid),
    ]);
    bienesPendientes.value = contarBienesPendientes({
      estacionamientos: Array.isArray(estRes.data) ? estRes.data : [],
      bodegas: Array.isArray(bodRes.data) ? bodRes.data : [],
    });
  } catch (e) {
    if (e?.response?.status !== 403 && e?.response?.status !== 404) {
      console.error("Error al contar los bienes pendientes", e);
    }
    bienesPendientes.value = null;
  }
}

function tipoLabel(t) {
  const map = {
    VISITA: "Visita",
    DELIVERY: "Delivery",
    UBER: "Uber",
    SERVICIO: "Servicio",
    TECNICO: "Técnico",
    OTRO: "Otro",
  };
  return map[t] || t;
}

function estadoSeverity(e) {
  if (e === "ACTIVO") return "success";
  if (e === "FINALIZADO") return "info";
  if (e === "RECHAZADO") return "danger";
  return "info";
}

function formatFecha(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("es-CL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

onMounted(cargar);
</script>

<template>
  <div class="p-4 flex flex-col gap-4">
    <Message v-if="error" severity="error" :closable="false">{{
      error
    }}</Message>

    <template v-if="loading">
      <Card
        ><template #content><Skeleton width="60%" height="1.5rem" /></template
      ></Card>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card v-for="i in 6" :key="i"
          ><template #content><Skeleton width="100%" height="4rem" /></template
        ></Card>
      </div>
    </template>

    <template v-else-if="dashboard">
      <Card>
        <template #content>
          <div class="flex items-center gap-3">
            <Avatar
              icon="pi pi-building"
              size="large"
              class="bg-primary text-white"
            />
            <div>
              <h1 class="text-xl font-bold m-0">
                {{ dashboard.condominio?.nombre || "Dashboard" }}
              </h1>
              <span
                v-if="dashboard.condominio?.direccion"
                class="text-sm text-text-subprincipal"
                >{{ dashboard.condominio.direccion }}</span
              >
            </div>
          </div>
        </template>
      </Card>

      <Card
        v-if="!configuraciónCompleta && pasosPendientes.length"
        class="w-full"
      >
        <template #content>
          <div class="flex flex-col sm:flex-row sm:items-center gap-3 w-full">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <i
                  class="pi pi-cog text-primary"
                  style="font-size: 1.25rem"
                ></i>
                <span class="font-medium">Configuración pendiente</span>
              </div>
              <span class="text-sm text-text-subprincipal"
                >Falta:
                {{ pasosPendientes.map((p) => p.label).join(", ") }}.</span
              >
            </div>
            <Button
              label="Continuar configuración"
              icon="pi pi-arrow-right"
              icon-pos="right"
              size="small"
              @click="router.push({ name: 'Setup' })"
            />
          </div>
        </template>
      </Card>

      <Card
        v-if="bienesPendientes"
        class="w-full"
      >
        <template #content>
          <div class="flex flex-col sm:flex-row sm:items-center gap-3 w-full">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <i
                  class="pi pi-car text-warning"
                  style="font-size: 1.25rem"
                ></i>
                <span class="font-medium">Bienes pendientes</span>
                <Badge :value="bienesPendientes" severity="warning" />
              </div>
              <span class="text-sm text-text-subprincipal">
                {{ bienesPendientes }} estacionamiento{{
                  bienesPendientes === 1 ? "" : "s"
                }}
                o bodega{{ bienesPendientes === 1 ? "" : "s" }} sin casa dueña
                declarada. Complétalos en Configuración → Bienes.
              </span>
            </div>
            <Button
              label="Configurar bienes"
              icon="pi pi-arrow-right"
              icon-pos="right"
              variant="outlined"
              size="small"
              severity="secondary"
              @click="router.push({ name: 'Bienes' })"
            />
          </div>
        </template>
      </Card>

      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card>
          <template
            #content
            class="flex flex-col items-center text-center gap-1"
          >
            <i class="pi pi-home text-primary" style="font-size: 1.5rem"></i>
            <span class="text-2xl font-bold">{{
              dashboard.totales.unidades
            }}</span>
            <span class="text-xs text-text-subprincipal">Unidades</span>
          </template>
        </Card>
        <Card>
          <template
            #content
            class="flex flex-col items-center text-center gap-1"
          >
            <i class="pi pi-users text-primary" style="font-size: 1.5rem"></i>
            <span class="text-2xl font-bold">{{
              dashboard.totales.residentesActivos
            }}</span>
            <span class="text-xs text-text-subprincipal">Residentes</span>
          </template>
        </Card>
        <Card>
          <template
            #content
            class="flex flex-col items-center text-center gap-1"
          >
            <i class="pi pi-car text-primary" style="font-size: 1.5rem"></i>
            <span class="text-2xl font-bold">{{
              dashboard.totales.vehiculos
            }}</span>
            <span class="text-xs text-text-subprincipal">Vehículos</span>
          </template>
        </Card>
        <Card>
          <template
            #content
            class="flex flex-col items-center text-center gap-1"
          >
            <i
              class="pi pi-megaphone text-primary"
              style="font-size: 1.5rem"
            ></i>
            <span class="text-2xl font-bold">{{
              dashboard.anunciosVigentes
            }}</span>
            <span class="text-xs text-text-subprincipal">Anuncios</span>
          </template>
        </Card>
        <TarjetaAccesosActivos
          :conteo-inicial="dashboard.accesos?.activosAhora ?? 0"
          @click="router.push({ name: 'Visitas' })"
        />
        <TarjetaEncomiendasPendientes
          :conteo-inicial="dashboard.pendientes?.encomiendas ?? 0"
          @click="router.push({ name: 'Encomiendas' })"
        />
      </div>

      <Card>
        <template #title>
          <div class="flex items-center gap-2">
            <i class="pi pi-shield"></i>
            <span>Accesos</span>
            <TarjetaAccesosActivos
              variant="badge"
              :conteo-inicial="dashboard.accesos?.activosAhora ?? 0"
            />
          </div>
        </template>
        <template #content>
          <div
            v-if="!dashboard.accesos.ultimosMovimientos?.length"
            class="text-sm text-text-subprincipal text-center py-2"
          >
            Sin movimientos recientes
          </div>
          <div v-else class="flex flex-col gap-2">
            <div
              v-for="m in dashboard.accesos.ultimosMovimientos"
              :key="m.id"
              class="flex items-center justify-between p-2 surface-ground border-round"
            >
              <div class="flex items-center gap-2 min-w-0">
                <Avatar
                  :label="(m.nombreVisitante || '?')[0]"
                  size="small"
                  shape="circle"
                  class="shrink-0"
                />
                <div class="min-w-0">
                  <p class="text-sm font-medium m-0 truncate">
                    {{ m.nombreVisitante }}
                  </p>
                  <p class="text-xs text-text-subprincipal m-0">
                    {{ m.unidadNumero }} · {{ tipoLabel(m.tipo) }}
                  </p>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <Tag
                  :value="m.estado"
                  :severity="estadoSeverity(m.estado)"
                  size="small"
                />
                <span class="text-xs text-text-subprincipal">{{
                  formatFecha(m.ingreso)
                }}</span>
              </div>
            </div>
          </div>
        </template>
      </Card>

      <Card v-if="dashboard.gastoComunActual">
        <template #title>
          <div class="flex items-center gap-2">
            <i class="pi pi-calendar"></i>
            <span>Gasto común actual</span>
            <Tag :value="dashboard.gastoComunActual.periodo" size="small" />
          </div>
        </template>
        <template #content>
          <div class="flex flex-col gap-2">
            <div class="flex justify-between text-sm">
              <span class="text-text-subprincipal">Vencimiento</span>
              <span>{{
                new Date(
                  dashboard.gastoComunActual.fechaVencimiento,
                ).toLocaleDateString("es-CL")
              }}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-text-subprincipal">Recaudado</span>
              <span class="font-medium"
                >{{
                  (dashboard.gastoComunActual.porcentajePagado || 0).toFixed(0)
                }}%</span
              >
            </div>
            <div class="w-full bg-track h-2 border-round overflow-hidden">
              <div
                class="bg-primary h-full border-round transition-all"
                :style="{
                  width:
                    (dashboard.gastoComunActual.porcentajePagado || 0) + '%',
                }"
              ></div>
            </div>
            <div class="flex justify-between text-xs text-text-subprincipal">
              <span
                >{{ dashboard.gastoComunActual.unidadesPagadas }} /
                {{ dashboard.gastoComunActual.totalUnidades }} unidades</span
              >
              <span
                >${{
                  Number(
                    dashboard.gastoComunActual.montoRecaudado || 0,
                  ).toLocaleString("es-CL")
                }}
                / ${{
                  Number(
                    dashboard.gastoComunActual.montoEsperado || 0,
                  ).toLocaleString("es-CL")
                }}</span
              >
            </div>
            <Tag
              v-if="dashboard.gastoComunActual.estado === 'CERRADO'"
              value="Cerrado"
              severity="warn"
              class="mt-1"
            />
          </div>
        </template>
      </Card>
    </template>
  </div>
</template>
