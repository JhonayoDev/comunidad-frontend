import { computed, ref } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { unidadesService } from "@/services/unidadesService";
import { estacionamientosService } from "@/services/estacionamientosService";
import { bodegasService } from "@/services/bodegasService";
import { mensajeError } from "@/utils/errores";
import {
  bienesSinPropietario,
  casasDuenas,
  construirTratos,
  hoyISO,
  resumenArriendos,
  separarTratos,
} from "@/utils/arriendos";

/**
 * Estado de la vista "Arriendos" (registro de tratos entre propietarios).
 *
 * Peticiones al entrar: 3 listados en paralelo (`unidades`, `estacionamientos`
 * y `bodegas`). Las unidades son críticas; los bienes degradan con aviso para
 * no romper la vista si el cargo no tiene `UNIDAD_VER` sobre algún recurso.
 * Cada mutación refresca solo el bien afectado (1 request) en vez de recargar
 * todo. El historial se pide por bien al abrir el timeline.
 */
export function useArriendos() {
  const auth = useAuthStore();

  const cargando = ref(false);
  const errorCarga = ref(null);
  const advertencias = ref([]);
  const unidades = ref([]);
  const estacionamientos = ref([]);
  const bodegas = ref([]);
  const hoy = ref(hoyISO());

  const puede = (codigo) => (auth.permisos || []).includes(codigo);
  const puedeVer = computed(() => puede("UNIDAD_VER"));
  const puedeEditar = computed(() => puede("UNIDAD_EDITAR"));

  function cid() {
    return auth.condominioActualId;
  }

  const unidadesVivienda = computed(() =>
    (unidades.value || []).filter(
      (u) => u?.activo !== false && (u.tipo === "CASA" || u.tipo === "DEPARTAMENTO"),
    ),
  );

  const tratos = computed(() =>
    construirTratos({
      estacionamientos: estacionamientos.value,
      bodegas: bodegas.value,
      unidades: unidades.value,
      hoy: hoy.value,
    }),
  );

  // Solo los tratos con casa dueña son contratos válidos; los demás son datos
  // legacy ("uso sin dueño") que se resuelven en Configuración → Bienes.
  const tratosValidos = computed(() => separarTratos(tratos.value).validos);
  const tratosSinDueno = computed(() => separarTratos(tratos.value).sinDueno);

  const bienesPendientes = computed(() =>
    bienesSinPropietario({
      estacionamientos: estacionamientos.value,
      bodegas: bodegas.value,
      unidades: unidades.value,
    }),
  );

  const resumen = computed(() =>
    resumenArriendos({
      tratos: tratosValidos.value,
      estacionamientos: estacionamientos.value,
      bodegas: bodegas.value,
    }),
  );

  const casas = computed(() =>
    casasDuenas({
      estacionamientos: estacionamientos.value,
      bodegas: bodegas.value,
      unidades: unidades.value,
    }),
  );

  async function cargar() {
    const id = cid();
    if (!id) {
      cargando.value = false;
      return;
    }
    if (!puedeVer.value) {
      // Sin UNIDAD_VER no se consulta nada: la vista queda con el aviso y sin
      // peticiones que solo devolverían 403.
      errorCarga.value = "Tu perfil no tiene permiso para consultar los arriendos.";
      cargando.value = false;
      return;
    }
    cargando.value = true;
    errorCarga.value = null;
    advertencias.value = [];
    hoy.value = hoyISO();

    const peticiones = [
      {
        clave: "unidades",
        critica: true,
        ejecutar: () => unidadesService.getUnidades(id),
        asignar: (data) => {
          unidades.value = Array.isArray(data) ? data : [];
        },
      },
      {
        clave: "estacionamientos",
        ejecutar: () => estacionamientosService.getEstacionamientos(id),
        asignar: (data) => {
          estacionamientos.value = Array.isArray(data) ? data : [];
        },
      },
      {
        clave: "bodegas",
        ejecutar: () => bodegasService.getBodegas(id),
        asignar: (data) => {
          bodegas.value = Array.isArray(data) ? data : [];
        },
      },
    ];

    const resultados = await Promise.allSettled(
      peticiones.map((p) => p.ejecutar()),
    );

    resultados.forEach((resultado, i) => {
      const peticion = peticiones[i];
      if (resultado.status === "fulfilled") {
        peticion.asignar(resultado.value?.data);
        return;
      }
      console.error(`Error al cargar ${peticion.clave}`, resultado.reason);
      if (peticion.critica) {
        errorCarga.value = mensajeError(
          resultado.reason,
          "No se pudieron cargar las unidades",
        );
        return;
      }
      advertencias.value = [
        ...advertencias.value,
        `No se pudieron cargar los ${peticion.clave}.`,
      ];
    });

    cargando.value = false;
  }

  function servicioDe(tipo) {
    return tipo === "BODEGA" ? bodegasService : estacionamientosService;
  }

  function listaDe(tipo) {
    return tipo === "BODEGA" ? bodegas : estacionamientos;
  }

  function buscarBien(tipo, recursoId) {
    return listaDe(tipo).value.find((b) => b.id === recursoId) || null;
  }

  /**
   * Refresca un solo bien después de una mutación. Si falla no se propaga el
   * error: la operación ya se guardó y la vista conserva su mensaje de éxito.
   */
  async function refrescarBien(tipo, recursoId) {
    const id = cid();
    if (!id || !recursoId) return null;
    const servicio = servicioDe(tipo);
    try {
      const { data } = await servicio[
        tipo === "BODEGA" ? "getBodega" : "getEstacionamiento"
      ](id, recursoId);
      const lista = listaDe(tipo);
      lista.value = lista.value.map((b) => (b.id === recursoId ? data : b));
      return data;
    } catch (e) {
      console.error("Error al refrescar el bien", e);
      return null;
    }
  }

  /** Registra un trato de arriendo (`POST /{bien}/vinculos`, ARRENDATARIO). */
  async function registrar({
    tipo,
    recursoId,
    unidadId,
    fechaInicio,
    fechaFin = null,
  }) {
    const id = cid();
    if (!id) throw new Error("No hay condominio activo");
    // La UI bloquea el diálogo, y este guard evita cualquier llamada si el
    // bien todavía no tiene dueño declarado (el backend también lo rechaza).
    const bien = buscarBien(tipo, recursoId);
    if (!bien?.propietario) {
      throw new Error(
        "Este bien no tiene dueño declarado. Declara el dueño en Configuración → Bienes antes de arrendarlo.",
      );
    }
    const { data } = await servicioDe(tipo).vincular(id, recursoId, {
      tipo: "ARRENDATARIO",
      unidadId,
      fechaInicio,
      fechaFin: fechaFin || null,
    });
    await refrescarBien(tipo, recursoId);
    return data;
  }

  /** Termina (o cancela, si estaba programado) un trato. Conserva historial. */
  async function terminar(trato) {
    const id = cid();
    if (!id || !trato?.vinculoId) throw new Error("Trato inválido");
    await servicioDe(trato.tipo).desvincular(
      id,
      trato.recursoId,
      trato.vinculoId,
    );
    await refrescarBien(trato.tipo, trato.recursoId);
  }

  /** Timeline completo de un bien (incluye tratos ya cerrados). */
  async function historial(trato) {
    const id = cid();
    if (!id || !trato?.recursoId) return [];
    const { data } = await servicioDe(trato.tipo).vinculos(id, trato.recursoId);
    return Array.isArray(data) ? data : [];
  }

  return {
    // estado
    cargando,
    errorCarga,
    advertencias,
    hoy,
    unidades,
    unidadesVivienda,
    estacionamientos,
    bodegas,
    tratos,
    tratosValidos,
    tratosSinDueno,
    bienesSinPropietario: bienesPendientes,
    resumen,
    casas,
    // permisos
    puedeVer,
    puedeEditar,
    // acciones
    cargar,
    registrar,
    terminar,
    historial,
    refrescarBien,
  };
}
