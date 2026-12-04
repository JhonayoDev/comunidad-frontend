import { computed, ref } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { unidadesService } from "@/services/unidadesService";
import { estacionamientosService } from "@/services/estacionamientosService";
import { bodegasService } from "@/services/bodegasService";
import { hoyISO } from "@/utils/arriendos";
import { mensajeError } from "@/utils/errores";
import {
  ESTADO_BIEN,
  casasAsignables,
  construirBienes,
  opcionesCasaBienes,
  pendientesBienes,
  resumenBienes,
} from "@/utils/bienes";

/**
 * Estado de la vista "Configuración → Bienes".
 *
 * Tres listados en paralelo (`unidades`, `estacionamientos`, `bodegas`). Las
 * unidades son críticas; los bienes degradan con aviso para no romper la vista
 * si el cargo no tiene `UNIDAD_VER` sobre algún recurso. Cada mutación refresca
 * solo el bien afectado (1 request) y las acciones en masa informan el
 * resultado por bien sin abortar el resto.
 *
 * Los arriendos no se registran aquí: la vista solo declara/corrige la casa
 * dueña y delega el trato a `/arriendos`.
 */
export function useBienes() {
  const auth = useAuthStore();

  const cargando = ref(false);
  const procesando = ref(false);
  const errorCarga = ref(null);
  const advertencias = ref([]);
  const unidades = ref([]);
  const estacionamientos = ref([]);
  const bodegas = ref([]);

  const puede = (codigo) => (auth.permisos || []).includes(codigo);
  const puedeVer = computed(() => puede("UNIDAD_VER"));
  const puedeEditar = computed(() => puede("UNIDAD_EDITAR"));

  function cid() {
    return auth.condominioActualId;
  }

  const bienes = computed(() =>
    construirBienes({
      estacionamientos: estacionamientos.value,
      bodegas: bodegas.value,
      unidades: unidades.value,
    }),
  );

  const resumen = computed(() => resumenBienes(bienes.value));
  const pendientes = computed(() => pendientesBienes(bienes.value));
  const casas = computed(() => casasAsignables(unidades.value));
  const opcionesCasas = computed(() => opcionesCasaBienes(bienes.value));

  /** Unidad `CONDOMINIO` del condominio (dueña de los bienes comunes). */
  const unidadCondominio = computed(
    () => (unidades.value || []).find((u) => u.tipo === "CONDOMINIO") || null,
  );

  async function cargar() {
    const id = cid();
    if (!id) {
      cargando.value = false;
      return;
    }
    if (!puedeVer.value) {
      errorCarga.value =
        "Tu perfil no tiene permiso para consultar los bienes del condominio.";
      cargando.value = false;
      return;
    }
    cargando.value = true;
    errorCarga.value = null;
    advertencias.value = [];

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

  function declararDuenio(item, unidadId, fechaInicio) {
    const id = cid();
    if (!id) throw new Error("No hay condominio activo");
    if (!item?.tipo || !item?.recursoId) throw new Error("Bien inválido");
    if (!unidadId) throw new Error("Selecciona la casa dueña del bien");
    return servicioDe(item.tipo).vincular(id, item.recursoId, {
      tipo: "PROPIETARIO",
      unidadId,
      fechaInicio: fechaInicio || hoyISO(),
      fechaFin: null,
    });
  }

  /**
   * Asigna casa dueña a un bien sin vínculos (`SIN_ASIGNAR`). `CONDOMINIO` es
   * una unidad válida: la usan los bienes comunes.
   */
  async function asignarDuenio(item, unidadId, fechaInicio = hoyISO()) {
    const { data } = await declararDuenio(item, unidadId, fechaInicio);
    await refrescarBien(item.tipo, item.recursoId);
    return data;
  }

  /**
   * Traspaso: el backend cierra al dueño anterior con `fechaInicio - 1` y deja
   * al nuevo desde la fecha indicada. El historial se conserva.
   */
  async function traspasarDuenio(item, unidadId, fechaInicio = hoyISO()) {
    return asignarDuenio(item, unidadId, fechaInicio);
  }

  /** Bienes comunes del condominio (`EV-*`, oficina). */
  async function marcarCondominio(item, fechaInicio = hoyISO()) {
    const condominio = unidadCondominio.value;
    if (!condominio) {
      throw new Error(
        "El condominio no tiene la unidad de bienes comunes; no se puede asignar.",
      );
    }
    return asignarDuenio(item, condominio.id, fechaInicio);
  }

  /**
   * Convierte un "uso sin dueño" en propiedad de una casa:
   * 1) desactiva los vínculos `ARRENDATARIO` del bien (el uso actual no queda
   *    registrado como arriendo: si era un trato real se registra en Arriendos),
   * 2) declara `PROPIETARIO` desde el inicio del uso (o desde hoy si no hay).
   */
  async function convertirEnPropiedad(
    item,
    { unidadId = null, fechaInicio = null } = {},
  ) {
    const id = cid();
    if (!id) throw new Error("No hay condominio activo");
    if (!item?.tipo || !item?.recursoId) throw new Error("Bien inválido");
    const casa = unidadId || item.casaUso?.unidadId;
    if (!casa) throw new Error("Selecciona la casa dueña del bien");

    const servicio = servicioDe(item.tipo);
    const vinculos = new Set();
    if (item.arrendamiento?.vinculoId) {
      vinculos.add(item.arrendamiento.vinculoId);
    }
    for (const futuro of item.arrendatariosFuturos || []) {
      if (futuro.vinculoId) vinculos.add(futuro.vinculoId);
    }
    for (const vinculoId of vinculos) {
      await servicio.desvincular(id, item.recursoId, vinculoId);
    }

    const inicio = fechaInicio || item.casaUso?.fechaInicio || hoyISO();
    const { data } = await declararDuenio(item, casa, inicio);
    await refrescarBien(item.tipo, item.recursoId);
    return data;
  }

  /** Timeline completo de un bien (incluye vínculos ya cerrados). */
  async function historial(item) {
    const id = cid();
    if (!id || !item?.recursoId) return [];
    const { data } = await servicioDe(item.tipo).vinculos(id, item.recursoId);
    return Array.isArray(data) ? data : [];
  }

  /** Ejecuta una operación por bien sin abortar el lote si uno falla. */
  async function ejecutarLote(lista, operacion) {
    const ok = [];
    const errores = [];
    procesando.value = true;
    try {
      for (const item of lista || []) {
        try {
          await operacion(item);
          ok.push(item);
        } catch (e) {
          console.error(`Error al actualizar el bien ${item?.nombre}`, e);
          errores.push({
            item,
            mensaje: mensajeError(e, "No se pudo actualizar el bien"),
          });
        }
      }
    } finally {
      procesando.value = false;
    }
    return { ok, errores };
  }

  /** "Convertir en propiedad de la misma casa" para varios bienes. */
  function convertirEnPropiedadMasivo(lista) {
    return ejecutarLote(lista, (item) =>
      convertirEnPropiedad(item, { unidadId: item.casaUso?.unidadId }),
    );
  }

  /** Asignar la misma casa dueña a varios bienes sin vínculo. */
  function asignarDuenioMasivo(lista, unidadId, fechaInicio = hoyISO()) {
    return ejecutarLote(lista, (item) =>
      asignarDuenio(item, unidadId, fechaInicio),
    );
  }

  /** Ítems de la lista que están en un estado concreto (para el lote). */
  function conEstado(lista, estado) {
    return (lista || []).filter((b) => b.estado === estado);
  }

  return {
    // estado
    cargando,
    procesando,
    errorCarga,
    advertencias,
    unidades,
    estacionamientos,
    bodegas,
    bienes,
    resumen,
    pendientes,
    casas,
    opcionesCasas,
    unidadCondominio,
    // permisos
    puedeVer,
    puedeEditar,
    // acciones
    cargar,
    asignarDuenio,
    traspasarDuenio,
    marcarCondominio,
    convertirEnPropiedad,
    convertirEnPropiedadMasivo,
    asignarDuenioMasivo,
    conEstado,
    historial,
    refrescarBien,
  };
}

export { ESTADO_BIEN };
