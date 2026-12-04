// Utilidades puras de la vista "Configuración → Bienes".
//
// Un estacionamiento o bodega pertenece a una **casa** (o al condominio, como
// los `EV-*` de visitas). El wizard de carga declara propiedad; esta vista
// completa y corrige lo que quedó pendiente:
//
//   SIN_ASIGNAR   → sin vínculos: se elige casa dueña o se marca CONDOMINIO.
//   USO_SIN_DUENO → solo tiene ARRENDATARIO: alguien lo usa sin dueño declarado
//                   (el caso típico: la misma casa que lo usa). Se convierte en
//                   propiedad de esa casa o se traspasa a otra.
//   CON_DUENO     → ya tiene PROPIETARIO (puede además estar arrendado).
//   CONDOMINIO    → PROPIETARIO de la unidad CONDOMINIO: solo lectura.
//
// Los arriendos NO se registran aquí: eso vive en la vista Arriendos.

import { compararUnidades } from "@/utils/ordenamientoNatural";
import { esEstacionamientoVisita } from "@/data/planillaColumnas";
import { normalizarTexto, tokensDeBusqueda } from "@/utils/busqueda";
import {
  etiquetaUnidad,
  formatearRango,
  labelTipoBien,
  OPCIONES_TIPO_BIEN,
} from "@/utils/arriendos";

export { OPCIONES_TIPO_BIEN };

export const ESTADO_BIEN = {
  SIN_ASIGNAR: "SIN_ASIGNAR",
  USO_SIN_DUENO: "USO_SIN_DUENO",
  CON_DUENO: "CON_DUENO",
  CONDOMINIO: "CONDOMINIO",
};

export const ESTADO_BIEN_LABELS = {
  SIN_ASIGNAR: "Sin asignar",
  USO_SIN_DUENO: "Uso sin dueño",
  CON_DUENO: "Con dueño",
  CONDOMINIO: "Del condominio",
};

export const ESTADO_BIEN_SEVERITY = {
  SIN_ASIGNAR: "danger",
  USO_SIN_DUENO: "warn",
  CON_DUENO: "success",
  CONDOMINIO: "info",
};

export const ESTADO_BIEN_DESC = {
  SIN_ASIGNAR: "No tiene casa dueña declarada. Asígnale una o márcalo del condominio.",
  USO_SIN_DUENO: "Alguien lo usa como arrendatario, pero no hay dueño declarado.",
  CON_DUENO: "Tiene casa dueña. Puede estar arrendado o disponible.",
  CONDOMINIO: "Es un bien común del condominio (visitas u oficina). No se asigna ni se arrienda.",
};

export const OPCIONES_ESTADO_BIEN = [
  { label: "Todos", value: null },
  { label: "Sin asignar", value: ESTADO_BIEN.SIN_ASIGNAR },
  { label: "Uso sin dueño", value: ESTADO_BIEN.USO_SIN_DUENO },
  { label: "Con dueño", value: ESTADO_BIEN.CON_DUENO },
  { label: "Del condominio", value: ESTADO_BIEN.CONDOMINIO },
];

const ORDEN_ESTADO = {
  SIN_ASIGNAR: 0,
  USO_SIN_DUENO: 1,
  CON_DUENO: 2,
  CONDOMINIO: 3,
};

export function labelEstadoBien(estado) {
  return ESTADO_BIEN_LABELS[estado] || estado || "—";
}

export function severityEstadoBien(estado) {
  return ESTADO_BIEN_SEVERITY[estado] || "secondary";
}

function activo(bien) {
  return bien?.activo !== false;
}

function texto(valor) {
  return valor == null ? "" : String(valor).trim();
}

function esCondominio(vinculo) {
  return texto(vinculo?.tipoUnidad).toUpperCase() === "CONDOMINIO";
}

/** ¿El vínculo corresponde a la unidad `CONDOMINIO` (bienes comunes)? */
export function esBienDelCondominio(bien) {
  return esCondominio(bien?.propietario);
}

/**
 * El bien es de visitas (`EV-*`): pertenece al condominio y nunca se asigna a
 * una casa ni se arrienda.
 */
export function esBienVisita(bien) {
  return esEstacionamientoVisita(bien?.nombre);
}

/**
 * Estado de propiedad del bien según sus vínculos (el `propietario` es el
 * dueño activo que expone el backend; los arrendatarios no cuentan como dueño).
 */
export function estadoBien(bien) {
  if (esBienDelCondominio(bien)) return ESTADO_BIEN.CONDOMINIO;
  if (bien?.propietario) return ESTADO_BIEN.CON_DUENO;
  if (
    bien?.arrendatarioEfectivo ||
    (bien?.arrendatariosFuturos || []).length > 0
  ) {
    return ESTADO_BIEN.USO_SIN_DUENO;
  }
  return ESTADO_BIEN.SIN_ASIGNAR;
}

function numeroDe(vinculo, unidadesPorId) {
  const porVinculo = texto(vinculo?.unidadNumero);
  if (porVinculo) return porVinculo;
  return texto(unidadesPorId[vinculo?.unidadId]?.numero);
}

function tipoDe(vinculo, unidadesPorId) {
  return (
    texto(vinculo?.tipoUnidad).toUpperCase() ||
    texto(unidadesPorId[vinculo?.unidadId]?.tipo).toUpperCase() ||
    null
  );
}

function casaDe(vinculo, unidadesPorId) {
  if (!vinculo) return null;
  return {
    vinculoId: vinculo.vinculoId || null,
    unidadId: vinculo.unidadId || null,
    numero: numeroDe(vinculo, unidadesPorId) || null,
    tipo: tipoDe(vinculo, unidadesPorId),
    fechaInicio: vinculo.fechaInicio || null,
    fechaFin: vinculo.fechaFin || null,
    esCondominio: esCondominio(vinculo),
  };
}

/** Arrendamiento relevante para mostrar: el vigente o, si no, el programado. */
export function arrendamientoDe(bien) {
  if (bien?.arrendatarioEfectivo) return bien.arrendatarioEfectivo;
  const futuros = [...(bien?.arrendatariosFuturos || [])].sort((a, b) =>
    String(a.fechaInicio || "").localeCompare(String(b.fechaInicio || "")),
  );
  return futuros[0] || null;
}

function construirBien(tipo, bien, unidadesPorId) {
  const estado = estadoBien(bien);
  const visita = tipo === "ESTACIONAMIENTO" && esBienVisita(bien);
  const propietario = casaDe(bien.propietario, unidadesPorId);
  const arrendamiento = arrendamientoDe(bien);
  const casaUso = casaDe(arrendamiento, unidadesPorId);

  return {
    key: `${tipo}:${bien.id}`,
    tipo,
    tipoLabel: labelTipoBien(tipo),
    recursoId: bien.id,
    nombre: bien.nombre,
    piso: bien.piso ?? null,
    sectorNombre: bien.sectorNombre || null,
    activo: true,
    estado,
    estadoLabel: labelEstadoBien(estado),
    severity: severityEstadoBien(estado),
    propietario,
    duenoId: propietario?.unidadId || null,
    duenoNumero: propietario?.numero || null,
    duenoTipo: propietario?.tipo || null,
    casaUso,
    arrendamiento: casaUso
      ? { ...casaUso, vinculoId: arrendamiento.vinculoId || null }
      : null,
    arrendatariosFuturos: (bien.arrendatariosFuturos || []).map((v) =>
      casaDe(v, unidadesPorId),
    ),
    esVisita: visita,
    esCondominio: estado === ESTADO_BIEN.CONDOMINIO,
    sinDuenio:
      estado === ESTADO_BIEN.SIN_ASIGNAR ||
      estado === ESTADO_BIEN.USO_SIN_DUENO,
    // Solo un bien con dueño (y que no sea de visitas) puede arrendarse.
    arrendable: estado === ESTADO_BIEN.CON_DUENO && !visita,
    arrendado: Boolean(
      estado === ESTADO_BIEN.CON_DUENO && bien.arrendatarioEfectivo,
    ),
  };
}

/**
 * Lista normalizada de bienes con su estado de propiedad y la casa que los usa.
 * Se excluyen los bienes inactivos (los desactivados no se administran aquí).
 */
export function construirBienes({
  estacionamientos = [],
  bodegas = [],
  unidades = [],
} = {}) {
  const unidadesPorId = {};
  for (const u of unidades || []) unidadesPorId[u.id] = u;

  const lista = [];
  for (const bien of estacionamientos || []) {
    if (activo(bien)) lista.push(construirBien("ESTACIONAMIENTO", bien, unidadesPorId));
  }
  for (const bien of bodegas || []) {
    if (activo(bien)) lista.push(construirBien("BODEGA", bien, unidadesPorId));
  }

  return lista.sort((a, b) => {
    const estado = (ORDEN_ESTADO[a.estado] ?? 9) - (ORDEN_ESTADO[b.estado] ?? 9);
    if (estado !== 0) return estado;
    const tipo = a.tipo.localeCompare(b.tipo);
    if (tipo !== 0) return tipo;
    return compararUnidades(a.nombre, b.nombre);
  });
}

export function resumenBienes(bienes = []) {
  const porEstado = {
    sinAsignar: 0,
    usoSinDueno: 0,
    conDueno: 0,
    condominio: 0,
  };
  for (const b of bienes || []) {
    if (b.estado === ESTADO_BIEN.SIN_ASIGNAR) porEstado.sinAsignar++;
    else if (b.estado === ESTADO_BIEN.USO_SIN_DUENO) porEstado.usoSinDueno++;
    else if (b.estado === ESTADO_BIEN.CON_DUENO) porEstado.conDueno++;
    else if (b.estado === ESTADO_BIEN.CONDOMINIO) porEstado.condominio++;
  }
  return {
    total: (bienes || []).length,
    ...porEstado,
    pendientes: porEstado.sinAsignar + porEstado.usoSinDueno,
    arrendables: (bienes || []).filter((b) => b.arrendable).length,
    arrendados: (bienes || []).filter((b) => b.arrendado).length,
  };
}

/** Bienes que todavía no tienen casa dueña (los pendientes de configurar). */
export function pendientesBienes(bienes = []) {
  return (bienes || []).filter((b) => b.sinDuenio);
}

/**
 * Contador rápido para el banner del dashboard (sin construir la vista).
 */
export function contarBienesPendientes({ estacionamientos = [], bodegas = [] } = {}) {
  return resumenBienes(construirBienes({ estacionamientos, bodegas })).pendientes;
}

function textoBusqueda(bien) {
  return normalizarTexto(
    [
      bien.nombre,
      bien.tipoLabel,
      bien.estadoLabel,
      bien.sectorNombre,
      bien.piso != null ? `piso ${bien.piso}` : null,
      bien.esVisita ? "visita visitas condominio" : null,
      bien.duenoTipo,
      bien.duenoNumero,
      bien.casaUso?.tipo,
      bien.casaUso?.numero,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * Filtro local. `casa` es el `unidadId` de una casa dueña o usuaria; `estado` y
 * `tipo` usan los enums de la vista.
 */
export function filtrarBienes(bienes, { q = "", estado = null, tipo = null, casa = null } = {}) {
  const tokens = tokensDeBusqueda(q);
  return (bienes || [])
    .filter((b) => !estado || b.estado === estado)
    .filter((b) => !tipo || b.tipo === tipo)
    .filter(
      (b) =>
        !casa ||
        b.duenoId === casa ||
        b.casaUso?.unidadId === casa,
    )
    .filter((b) => {
      if (!tokens.length) return true;
      const texto = textoBusqueda(b);
      return tokens.every((token) => texto.includes(token));
    });
}

/** Paginación en cliente (mismo contrato que `paginarUnidades`). */
export function paginarBienes(lista, page = 1, porPagina = 25) {
  const total = (lista || []).length;
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const actual = Math.min(Math.max(1, Number(page) || 1), paginas);
  const inicio = (actual - 1) * porPagina;
  return {
    items: (lista || []).slice(inicio, inicio + porPagina),
    total,
    paginas,
    page: actual,
    first: inicio,
    porPagina,
  };
}

/**
 * Unidades que pueden ser dueñas de un bien: casas/departamentos activos y la
 * unidad `CONDOMINIO` (para los bienes comunes). El `CONDOMINIO` va al final.
 */
export function casasAsignables(unidades = []) {
  const viviendas = (unidades || [])
    .filter(
      (u) =>
        u?.activo !== false &&
        (u.tipo === "CASA" || u.tipo === "DEPARTAMENTO"),
    )
    .map((u) => ({
      id: u.id,
      numero: u.numero,
      tipo: u.tipo,
      sectorNombre: u.sectorNombre || null,
      esCondominio: false,
      label: `${etiquetaUnidad(u.tipo)} ${u.numero}`,
    }))
    .sort((a, b) => compararUnidades(a.numero, b.numero));

  const condominio = (unidades || [])
    .filter((u) => u?.activo !== false && u.tipo === "CONDOMINIO")
    .map((u) => ({
      id: u.id,
      numero: u.numero,
      tipo: u.tipo,
      sectorNombre: null,
      esCondominio: true,
      label: "Condominio (bienes comunes)",
    }));

  return [...viviendas, ...condominio];
}

/** Casas involucradas en los bienes (dueñas o en uso), para el filtro. */
export function opcionesCasaBienes(bienes = []) {
  const mapa = new Map();
  const agregar = (casa) => {
    if (!casa?.unidadId || mapa.has(casa.unidadId)) return;
    mapa.set(casa.unidadId, {
      value: casa.unidadId,
      label: casa.esCondominio
        ? "Condominio (bienes comunes)"
        : `${etiquetaUnidad(casa.tipo)} ${casa.numero || "—"}`,
      numero: casa.numero,
      esCondominio: casa.esCondominio,
    });
  };

  for (const b of bienes || []) {
    if (b.duenoId) {
      agregar({
        unidadId: b.duenoId,
        numero: b.duenoNumero,
        tipo: b.duenoTipo,
        esCondominio: b.duenoTipo === "CONDOMINIO",
      });
    } else if (b.casaUso) {
      agregar(b.casaUso);
    }
  }

  return [...mapa.values()].sort((a, b) => {
    if (a.esCondominio !== b.esCondominio) return a.esCondominio ? 1 : -1;
    return compararUnidades(a.numero, b.numero);
  });
}

/** Texto "Casa 12 · 25 nov 2026 →…" para la columna de uso/arriendo. */
export function textoUsoBien(bien) {
  if (!bien?.casaUso) return "";
  const casa = bien.casaUso.esCondominio
    ? "Condominio"
    : `${etiquetaUnidad(bien.casaUso.tipo)} ${bien.casaUso.numero || "—"}`;
  return `${casa} · ${formatearRango(bien.casaUso.fechaInicio, bien.casaUso.fechaFin)}`;
}

/** Texto "Casa 12" / "Condominio" para la columna del dueño. */
export function textoDuenoBien(bien) {
  if (!bien?.propietario) return "";
  if (bien.propietario.esCondominio) return "Condominio";
  return `${etiquetaUnidad(bien.propietario.tipo)} ${bien.propietario.numero || "—"}`;
}
