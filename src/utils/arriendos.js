// Utilidades puras de la vista "Arriendos".
//
// Modelo de negocio: la casa/departamento es el sujeto. Un estacionamiento o
// bodega pertenece a una casa (se asigna en la planilla de Configuración) y el
// arriendo es un trato privado entre propietarios que el condominio solo
// registra: "la casa 2 informa que su E-5 se arrienda a la casa 1 desde el
// 25/11 por 60 días".
//
// El backend expone por cada bien `propietario`, `arrendatarioEfectivo` y
// `arrendatariosFuturos`; con eso se arma la lista de tratos sin N+1. El
// historial completo (incluidos los tratos ya cerrados) se pide por bien con
// `GET /{id}/vinculos` solo al abrir el timeline.

import { compararUnidades } from "@/utils/ordenamientoNatural";
import { esEstacionamientoVisita } from "@/data/planillaColumnas";
import { normalizarTexto, tokensDeBusqueda } from "@/utils/busqueda";

export const TIPO_BIEN_LABELS = {
  ESTACIONAMIENTO: "Estacionamiento",
  BODEGA: "Bodega",
};

export const ESTADO_TRATO_LABELS = {
  VIGENTE: "Vigente",
  PROGRAMADO: "Programado",
  FINALIZADO: "Finalizado",
};

export const ESTADO_TRATO_SEVERITY = {
  VIGENTE: "success",
  PROGRAMADO: "info",
  FINALIZADO: "secondary",
};

export const DURACIONES_RAPIDAS = [
  { label: "30 días", value: 30 },
  { label: "60 días", value: 60 },
  { label: "90 días", value: 90 },
  { label: "6 meses", value: 180 },
  { label: "1 año", value: 365 },
];

export const OPCIONES_ESTADO = [
  { label: "Todos", value: null },
  { label: "Vigentes", value: "VIGENTE" },
  { label: "Programados", value: "PROGRAMADO" },
];

export const OPCIONES_TIPO_BIEN = [
  { label: "Todos", value: null },
  { label: "Estacionamientos", value: "ESTACIONAMIENTO" },
  { label: "Bodegas", value: "BODEGA" },
];

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const FIN_INDEFINIDO = "9999-12-31";
const MS_DIA = 24 * 60 * 60 * 1000;

/** Fecha local de hoy como `YYYY-MM-DD` (no usa UTC: evita el corrimiento de día). */
export function hoyISO(fecha = new Date()) {
  return aISOFecha(fecha);
}

/** Convierte un `Date` local a `YYYY-MM-DD`. */
export function aISOFecha(fecha) {
  if (!fecha) return null;
  if (typeof fecha === "string") return fecha.slice(0, 10) || null;
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * `YYYY-MM-DD` → `Date` local a medianoche. Parsear con `new Date("2026-11-25")`
 * daría medianoche UTC y en Chile se mostraría el día anterior.
 */
export function desdeISOFecha(iso) {
  const partes = String(iso || "").slice(0, 10).split("-").map(Number);
  if (partes.length !== 3 || partes.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [y, m, d] = partes;
  return new Date(y, m - 1, d);
}

/** Suma (o resta) días de calendario a una fecha ISO. */
export function sumarDias(iso, dias) {
  const fecha = desdeISOFecha(iso);
  if (!fecha) return null;
  fecha.setDate(fecha.getDate() + Number(dias || 0));
  return aISOFecha(fecha);
}

/**
 * Días de vigencia **inclusivos** entre dos fechas ISO: del 25/11 al 25/11 es
 * 1 día. Con `fin` nulo es un trato indefinido (devuelve `null`).
 */
export function diasEntre(inicio, fin) {
  const a = desdeISOFecha(inicio);
  const b = desdeISOFecha(fin);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / MS_DIA) + 1;
}

/**
 * Fecha de término para una duración en días contada de forma inclusiva:
 * `inicio + (dias - 1)`. "60 días desde el 25/11" termina el 23/01.
 */
export function finDesdeDuracion(inicio, dias) {
  const n = Number(dias);
  if (!inicio || !Number.isFinite(n) || n < 1) return null;
  return sumarDias(inicio, n - 1);
}

/** "25 nov 2026" (o `""` si la fecha no es válida). */
export function formatearFechaCorta(iso) {
  const fecha = desdeISOFecha(iso);
  if (!fecha) return "";
  return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]} ${fecha.getFullYear()}`;
}

/** "25 nov 2026 → 23 ene 2027" / "25 nov 2026 · indefinido". */
export function formatearRango(inicio, fin) {
  const desde = formatearFechaCorta(inicio);
  if (!desde) return "—";
  if (!fin) return `${desde} · indefinido`;
  return `${desde} → ${formatearFechaCorta(fin)}`;
}

/** Estado del trato respecto de una fecha de referencia (`YYYY-MM-DD`). */
export function estadoTrato(trato, hoy = hoyISO()) {
  if (!trato?.fechaInicio) return "PROGRAMADO";
  const inicio = String(trato.fechaInicio).slice(0, 10);
  const fin = trato.fechaFin ? String(trato.fechaFin).slice(0, 10) : null;
  if (fin && fin < hoy) return "FINALIZADO";
  if (inicio > hoy) return "PROGRAMADO";
  return "VIGENTE";
}

export function labelEstadoTrato(estado) {
  return ESTADO_TRATO_LABELS[estado] || estado || "—";
}

export function severityEstadoTrato(estado) {
  return ESTADO_TRATO_SEVERITY[estado] || "secondary";
}

export function labelTipoBien(tipo) {
  return TIPO_BIEN_LABELS[tipo] || tipo || "—";
}

/** "Casa 12" / "Depto 4B" según el tipo de unidad. */
export function etiquetaUnidad(tipo) {
  return tipo === "DEPARTAMENTO" ? "Depto" : "Casa";
}

function activo(bien) {
  return bien?.activo !== false;
}

function textoUnidad(numero) {
  return numero == null ? "" : `Casa ${numero}`;
}

function claveBien(tipo, id) {
  return `${tipo}:${id}`;
}

function tratoDeBien({ tipo, bien, arrendamiento, unidadesPorId, hoy }) {
  const dueno = bien.propietario || null;
  const duenoUnidad = dueno ? unidadesPorId[dueno.unidadId] : null;
  return {
    key: `${claveBien(tipo, bien.id)}:${arrendamiento.vinculoId}`,
    tipo,
    tipoLabel: labelTipoBien(tipo),
    recursoId: bien.id,
    recursoNombre: bien.nombre,
    piso: bien.piso ?? null,
    sectorNombre: bien.sectorNombre || null,
    vinculoId: arrendamiento.vinculoId,
    duenoId: dueno?.unidadId || null,
    // Un trato sin casa dueña es un dato legacy: el backend no permite
    // arrendar un bien sin propietario, así que no es un contrato válido.
    sinDueno: !dueno?.unidadId,
    duenoNumero: dueno?.unidadNumero || duenoUnidad?.numero || null,
    duenoTipo: dueno?.tipoUnidad || duenoUnidad?.tipo || null,
    arrendatarioId: arrendamiento.unidadId,
    arrendatarioNumero: arrendamiento.unidadNumero,
    arrendatarioTipo: arrendamiento.tipoUnidad,
    fechaInicio: arrendamiento.fechaInicio,
    fechaFin: arrendamiento.fechaFin || null,
    estado: estadoTrato(arrendamiento, hoy),
    dias: diasEntre(arrendamiento.fechaInicio, arrendamiento.fechaFin),
    textoDueno: textoUnidad(dueno?.unidadNumero || duenoUnidad?.numero),
    textoArrendatario: textoUnidad(arrendamiento.unidadNumero),
  };
}

function ordenarTratos(lista) {
  return lista.sort((a, b) => {
    if (a.estado !== b.estado) {
      const orden = { VIGENTE: 0, PROGRAMADO: 1, FINALIZADO: 2 };
      return (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9);
    }
    const inicio = String(a.fechaInicio || "").localeCompare(
      String(b.fechaInicio || ""),
    );
    if (inicio !== 0) return inicio;
    const dueno = compararUnidades(a.duenoNumero, b.duenoNumero);
    if (dueno !== 0) return dueno;
    return compararUnidades(a.recursoNombre, b.recursoNombre);
  });
}

/**
 * Lista de tratos (arriendos vigentes y programados) de todos los bienes.
 * `unidades` es opcional: solo enriquece el tipo de la casa dueña cuando el
 * vínculo no lo trae.
 */
export function construirTratos({
  estacionamientos = [],
  bodegas = [],
  unidades = [],
  hoy = hoyISO(),
} = {}) {
  const unidadesPorId = {};
  for (const u of unidades || []) unidadesPorId[u.id] = u;

  const tratos = [];
  const bienes = [
    ["ESTACIONAMIENTO", estacionamientos],
    ["BODEGA", bodegas],
  ];

  for (const [tipo, lista] of bienes) {
    for (const bien of lista || []) {
      if (!activo(bien)) continue;
      const arrendamientos = [
        bien.arrendatarioEfectivo,
        ...(bien.arrendatariosFuturos || []),
      ].filter(Boolean);
      const vistos = new Set();
      for (const arrendamiento of arrendamientos) {
        if (!arrendamiento.vinculoId || vistos.has(arrendamiento.vinculoId)) {
          continue;
        }
        vistos.add(arrendamiento.vinculoId);
        tratos.push(
          tratoDeBien({ tipo, bien, arrendamiento, unidadesPorId, hoy }),
        );
      }
    }
  }

  return ordenarTratos(tratos);
}

/**
 * Separa los tratos reales (con casa dueña) de los datos legacy que quedaron
 * como "uso sin dueño". Solo los primeros son contratos; los segundos se
 * resuelven declarando el dueño en Configuración → Bienes.
 */
export function separarTratos(tratos) {
  const validos = [];
  const sinDueno = [];
  for (const trato of tratos || []) {
    if (trato?.duenoId) validos.push(trato);
    else sinDueno.push(trato);
  }
  return { validos, sinDueno };
}

/** Tratos (vigentes o programados) de un bien puntual. */
export function tratosDeBien(tratos, tipo, recursoId) {
  return (tratos || []).filter(
    (t) => t.tipo === tipo && t.recursoId === recursoId,
  );
}

/**
 * Primer trato que se solapa con el rango dado. Los rangos son inclusivos y
 * un trato sin término ocupa hasta el infinito (misma regla del backend).
 */
export function solapeCon(
  tratos,
  { fechaInicio, fechaFin, ignorarVinculoId = null } = {},
) {
  if (!fechaInicio) return null;
  const inicio = String(fechaInicio).slice(0, 10);
  const fin = fechaFin ? String(fechaFin).slice(0, 10) : FIN_INDEFINIDO;
  for (const trato of tratos || []) {
    if (!trato?.fechaInicio) continue;
    if (ignorarVinculoId && trato.vinculoId === ignorarVinculoId) continue;
    if (trato.estado === "FINALIZADO") continue;
    const tInicio = String(trato.fechaInicio).slice(0, 10);
    const tFin = trato.fechaFin ? String(trato.fechaFin).slice(0, 10) : FIN_INDEFINIDO;
    if (tInicio <= fin && inicio <= tFin) return trato;
  }
  return null;
}

/**
 * Validación del trato antes de enviarlo. Devuelve errores por campo para que
 * el diálogo los muestre inline; el backend vuelve a validar todo.
 */
export function validarTrato({
  duenoId,
  tipo,
  recursoId,
  arrendatarioId,
  fechaInicio,
  fechaFin,
  tratosDelBien = [],
  casas = [],
} = {}) {
  const errores = {};
  if (!duenoId) {
    errores.dueno = "Selecciona la casa dueña del bien.";
  }
  if (!tipo || !recursoId) {
    errores.recurso = "Selecciona el estacionamiento o la bodega que se arrienda.";
  }
  if (!arrendatarioId) {
    errores.arrendatario = "Selecciona la casa arrendataria.";
  } else if (arrendatarioId === duenoId) {
    errores.arrendatario = "Una casa no puede arrendarse un bien a sí misma.";
  } else {
    const casa = (casas || []).find((u) => u.id === arrendatarioId);
    if (casa && casa.tipo !== "CASA" && casa.tipo !== "DEPARTAMENTO") {
      errores.arrendatario = "Solo casas o departamentos pueden arrendar.";
    }
  }
  if (!fechaInicio) {
    errores.fechaInicio = "Indica la fecha de inicio del arriendo.";
  }
  if (fechaInicio && fechaFin && String(fechaFin) < String(fechaInicio)) {
    errores.fechaFin = "El término no puede ser anterior al inicio.";
  }
  if (fechaInicio && !errores.fechaFin) {
    const choque = solapeCon(tratosDelBien, { fechaInicio, fechaFin });
    if (choque) {
      errores.solape = `Se solapa con el arriendo de la casa ${choque.arrendatarioNumero} (${formatearRango(choque.fechaInicio, choque.fechaFin)}).`;
    }
  }
  return { valido: Object.keys(errores).length === 0, errores };
}

function etiquetaTipoUnidad(tipo) {
  return tipo === "DEPARTAMENTO" ? "depto departamento" : "casa";
}

function textoTrato(trato) {
  return normalizarTexto(
    [
      trato.recursoNombre,
      trato.tipoLabel,
      etiquetaTipoUnidad(trato.duenoTipo),
      trato.duenoNumero,
      etiquetaTipoUnidad(trato.arrendatarioTipo),
      trato.arrendatarioNumero,
      trato.sectorNombre,
    ].join(" "),
  );
}

/** Filtro local de tratos (`q` busca bien, casa dueña y casa arrendataria). */
export function filtrarTratos(
  tratos,
  { q = "", estado = null, tipo = null, duena = null } = {},
) {
  const tokens = tokensDeBusqueda(q);
  return (tratos || [])
    .filter((t) => !estado || t.estado === estado)
    .filter((t) => !tipo || t.tipo === tipo)
    .filter((t) => !duena || t.duenoId === duena)
    .filter((t) => {
      if (!tokens.length) return true;
      const texto = textoTrato(t);
      return tokens.every((token) => texto.includes(token));
    });
}

/** Paginación en cliente (mismo contrato que `paginarUnidades`). */
export function paginarTratos(lista, page = 1, porPagina = 25) {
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
 * Casas que tienen al menos un estacionamiento (no `EV-*`) o bodega activos.
 * Son las únicas que pueden aparecer como "casa dueña" en un trato.
 */
export function casasDuenas({
  estacionamientos = [],
  bodegas = [],
  unidades = [],
} = {}) {
  const conteo = {};
  const sumar = (bien) => {
    if (!activo(bien) || !bien.propietario?.unidadId) return;
    const id = bien.propietario.unidadId;
    conteo[id] = (conteo[id] || 0) + 1;
  };
  for (const e of estacionamientos || []) {
    if (esEstacionamientoVisita(e?.nombre)) continue;
    sumar(e);
  }
  for (const b of bodegas || []) sumar(b);

  return Object.entries(conteo)
    .map(([unidadId, bienes]) => {
      const unidad = (unidades || []).find((u) => u.id === unidadId);
      return {
        id: unidadId,
        numero:
          unidad?.numero ||
          (estacionamientos || []).concat(bodegas || []).find(
            (b) => b?.propietario?.unidadId === unidadId,
          )?.propietario?.unidadNumero ||
          "—",
        tipo: unidad?.tipo || null,
        sectorNombre: unidad?.sectorNombre || null,
        bienes,
      };
    })
    .sort((a, b) => compararUnidades(a.numero, b.numero));
}

/**
 * Bienes activos sin casa dueña (los que todavía no se pueden arrendar).
 * Excluye los `EV-*` de visitas, que pertenecen al condominio y nunca se
 * arriendan. Incluye el uso actual/programado cuando existe, para ofrecer
 * "Declarar dueño" desde Arriendos.
 */
export function bienesSinPropietario({
  estacionamientos = [],
  bodegas = [],
  unidades = [],
} = {}) {
  const unidadesPorId = {};
  for (const u of unidades || []) unidadesPorId[u.id] = u;

  const lista = [];
  const bienes = [
    ["ESTACIONAMIENTO", estacionamientos],
    ["BODEGA", bodegas],
  ];

  for (const [tipo, bienesDelTipo] of bienes) {
    for (const bien of bienesDelTipo || []) {
      if (!activo(bien) || bien.propietario) continue;
      if (tipo === "ESTACIONAMIENTO" && esEstacionamientoVisita(bien.nombre)) {
        continue;
      }
      const uso =
        bien.arrendatarioEfectivo ||
        (bien.arrendatariosFuturos || [])[0] ||
        null;
      const unidadUso = uso ? unidadesPorId[uso.unidadId] : null;
      const tipoUso = uso?.tipoUnidad || unidadUso?.tipo || null;
      const numeroUso = uso?.unidadNumero || unidadUso?.numero || null;
      lista.push({
        key: claveBien(tipo, bien.id),
        tipo,
        tipoLabel: labelTipoBien(tipo),
        recursoId: bien.id,
        nombre: bien.nombre,
        piso: bien.piso ?? null,
        sectorNombre: bien.sectorNombre || null,
        uso: uso
          ? {
              unidadId: uso.unidadId,
              unidadNumero: numeroUso,
              tipoUnidad: tipoUso,
              fechaInicio: uso.fechaInicio || null,
              fechaFin: uso.fechaFin || null,
              programado: !bien.arrendatarioEfectivo,
            }
          : null,
        textoUso: numeroUso
          ? `En uso por ${etiquetaUnidad(tipoUso).toLowerCase()} ${numeroUso}`
          : "",
        sinDueno: true,
      });
    }
  }

  return lista.sort((a, b) => {
    const tipo = a.tipo.localeCompare(b.tipo);
    if (tipo !== 0) return tipo;
    return compararUnidades(a.nombre, b.nombre);
  });
}

/**
 * Estacionamientos (sin `EV-*`) y bodegas de una casa dueña, con su estado de
 * arriendo actual/programado para mostrarlo en el diálogo.
 */
export function recursosArrendablesDeUnidad(
  unidadId,
  { estacionamientos = [], bodegas = [] } = {},
) {
  if (!unidadId) return [];
  const propios = (lista, tipo) =>
    (lista || [])
      .filter(
        (bien) =>
          activo(bien) &&
          bien.propietario?.unidadId === unidadId &&
          !(tipo === "ESTACIONAMIENTO" && esEstacionamientoVisita(bien.nombre)),
      )
      .map((bien) => ({
        tipo,
        id: bien.id,
        key: claveBien(tipo, bien.id),
        nombre: bien.nombre,
        piso: bien.piso ?? null,
        sectorNombre: bien.sectorNombre || null,
        arrendatarioEfectivo: bien.arrendatarioEfectivo || null,
        arrendatariosFuturos: bien.arrendatariosFuturos || [],
      }));

  return [
    ...propios(estacionamientos, "ESTACIONAMIENTO"),
    ...propios(bodegas, "BODEGA"),
  ].sort((a, b) => compararUnidades(a.nombre, b.nombre));
}

/** Casas/departamentos activos que pueden arrendar (se excluye la dueña). */
export function unidadesArrendatarias(unidades = [], duenoId = null) {
  return (unidades || [])
    .filter(
      (u) =>
        u?.activo !== false &&
        (u?.tipo === "CASA" || u?.tipo === "DEPARTAMENTO") &&
        u?.id !== duenoId,
    )
    .sort((a, b) => compararUnidades(a.numero, b.numero));
}

export function resumenArriendos({
  tratos = [],
  estacionamientos = [],
  bodegas = [],
} = {}) {
  // Los `EV-*` son estacionamientos de visitas: no se asignan a casas ni se
  // arriendan, así que no cuentan como bienes arrendables.
  const ests = (estacionamientos || []).filter(
    (b) => activo(b) && !esEstacionamientoVisita(b?.nombre),
  );
  const bods = (bodegas || []).filter(activo);
  const bienes = [...ests, ...bods];
  return {
    tratos: (tratos || []).length,
    vigentes: (tratos || []).filter((t) => t.estado === "VIGENTE").length,
    programados: (tratos || []).filter((t) => t.estado === "PROGRAMADO").length,
    estacionamientos: ests.length,
    bodegas: bods.length,
    bienes: bienes.length,
    sinPropietario: bienes.filter((b) => !b.propietario).length,
    arrendados: new Set(
      (tratos || [])
        .filter((t) => t.estado === "VIGENTE")
        .map((t) => claveBien(t.tipo, t.recursoId)),
    ).size,
  };
}

/**
 * Estado visible de un bien para un trato nuevo: cuándo queda libre.
 * Devuelve `{ estado, texto, libreDesde }` para el aviso del diálogo.
 */
export function disponibilidadBien(bien, hoy = hoyISO()) {
  if (!bien) return { estado: "LIBRE", texto: "", libreDesde: hoy };
  const efectivo = bien.arrendatarioEfectivo;
  if (efectivo && estadoTrato(efectivo, hoy) === "VIGENTE") {
    const libreDesde = efectivo.fechaFin
      ? sumarDias(efectivo.fechaFin, 1)
      : null;
    return {
      estado: "ARRENDADO",
      texto: efectivo.fechaFin
        ? `Arrendado a ${etiquetaUnidad(efectivo.tipoUnidad).toLowerCase()} ${efectivo.unidadNumero} hasta el ${formatearFechaCorta(efectivo.fechaFin)}.`
        : `Arrendado a ${etiquetaUnidad(efectivo.tipoUnidad).toLowerCase()} ${efectivo.unidadNumero} sin fecha de término.`,
      libreDesde,
    };
  }
  const futuros = (bien.arrendatariosFuturos || [])
    .slice()
    .sort((a, b) => String(a.fechaInicio).localeCompare(String(b.fechaInicio)));
  if (futuros.length) {
    const futuro = futuros[0];
    const finFuturo = futuro.fechaFin
      ? String(futuro.fechaFin).slice(0, 10)
      : null;
    return {
      estado: "PROGRAMADO",
      texto: `Ya tiene un arriendo programado con la casa ${futuro.unidadNumero} desde el ${formatearFechaCorta(futuro.fechaInicio)}${
        finFuturo
          ? ` hasta el ${formatearFechaCorta(finFuturo)}`
          : " sin fecha de término"
      }.`,
      // Si el trato programado tiene término, el bien queda libre al día
      // siguiente; sin término ocupa el bien de forma indefinida.
      libreDesde: finFuturo ? sumarDias(finFuturo, 1) : null,
    };
  }
  return { estado: "LIBRE", texto: "Disponible para arrendar.", libreDesde: hoy };
}
