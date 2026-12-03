// Reglas de propiedad de bienes (estacionamientos y bodegas) en la planilla.
//
// Decisión de diseño: en la carga masiva la celda de un bien significa
// "esta casa es dueña del bien", sin importar el rol de la persona de la fila
// (propietario, arrendatario o residente adicional). Los arriendos entre casas
// son un módulo aparte (vista Arriendos) y nunca se declaran en la planilla.
//
// Los bienes ya registrados como ARRENDATARIO (arriendos existentes) no son
// declaraciones de propiedad: se excluyen de los conflictos.

import { compararUnidades } from "@/utils/ordenamientoNatural";

export const TIPO_BIEN_ESTACIONAMIENTO = "ESTACIONAMIENTO";
export const TIPO_BIEN_BODEGA = "BODEGA";

// Valor centinela para "quitar la declaración y dejar el bien sin dueño".
export const BIEN_SIN_DUENO = "__sin_dueno__";

function texto(valor) {
  return String(valor ?? "").trim();
}

function nombreDe(item) {
  return texto(typeof item === "string" ? item : item?.nombre);
}

/** True si el vínculo del bien declara propiedad (los nuevos no traen tipo). */
export function esBienPropio(item) {
  const tipo = texto(item?.__tipo ?? item?.tipo).toUpperCase();
  return !tipo || tipo === "PROPIETARIO";
}

/** Clave estable para agrupar un bien por nombre y tipo. */
export function claveBien(tipo, nombre) {
  return `${tipo}:${texto(nombre).toUpperCase()}`;
}

/**
 * Declaraciones de propiedad de una fila de la planilla.
 * Incluye estacionamientos standalone, el estacionamiento anidado del
 * vehículo y las bodegas. Los EV-* (visitas) no son declarables.
 * @returns {Array<{tipo:string, nombre:string, fuente:string, vehiculoUid?:string}>}
 */
export function bienesDeFila(fila, { incluirArriendos = false } = {}) {
  if (!fila) return [];
  const out = [];

  const push = (tipo, item, fuente, vehiculoUid = null) => {
    const nombre = nombreDe(item);
    if (!nombre) return;
    if (!incluirArriendos && typeof item === "object" && item && !esBienPropio(item)) {
      return;
    }
    out.push({ tipo, nombre, fuente, vehiculoUid });
  };

  (fila.estacionamientos || []).forEach((e) =>
    push(TIPO_BIEN_ESTACIONAMIENTO, e, "estacionamiento"),
  );
  (fila.vehiculos || []).forEach((v) => {
    if (texto(v?.patente) && texto(v?.estacionamiento)) {
      push(TIPO_BIEN_ESTACIONAMIENTO, v.estacionamiento, "vehiculo", v.uid);
    }
  });
  (fila.bodegas || []).forEach((b) => push(TIPO_BIEN_BODEGA, b, "bodega"));

  return out;
}

/**
 * Agrupa las declaraciones de propiedad por bien y casa.
 * Devuelve una entrada por bien declarado, con las casas candidatas.
 */
export function declaracionesDeBienes(filas = []) {
  const mapa = new Map();

  for (const fila of filas || []) {
    if (!fila || fila.marcadoEliminar) continue;
    const casa = texto(fila.unidad);
    if (!casa) continue;
    for (const bien of bienesDeFila(fila)) {
      const clave = claveBien(bien.tipo, bien.nombre);
      if (!mapa.has(clave)) {
        mapa.set(clave, {
          clave,
          tipo: bien.tipo,
          nombre: bien.nombre,
          candidatos: new Map(),
        });
      }
      const declaracion = mapa.get(clave);
      if (!declaracion.candidatos.has(casa)) {
        declaracion.candidatos.set(casa, {
          casa,
          filaIds: [],
          personas: [],
          registrado: false,
        });
      }
      const candidato = declaracion.candidatos.get(casa);
      if (!candidato.filaIds.includes(fila.id)) candidato.filaIds.push(fila.id);
      const persona = texto(fila.nombre);
      if (persona && !candidato.personas.includes(persona)) {
        candidato.personas.push(persona);
      }
      // Una fila reconstruida desde el backend ya está registrada: la carga
      // no debe mover ni desactivar su propiedad.
      if (fila.esNuevo === false) candidato.registrado = true;
    }
  }

  return [...mapa.values()]
    .map((d) => ({
      clave: d.clave,
      tipo: d.tipo,
      nombre: d.nombre,
      casas: [...d.candidatos.keys()].sort(compararUnidades),
      candidatos: [...d.candidatos.values()].sort((a, b) =>
        compararUnidades(a.casa, b.casa),
      ),
    }))
    .sort((a, b) => {
      const tipo = a.tipo.localeCompare(b.tipo);
      return tipo !== 0 ? tipo : compararUnidades(a.nombre, b.nombre);
    });
}

/**
 * Índice del catálogo del condominio por bien: clave (`TIPO:NOMBRE`) → item
 * con `propietario`/`arrendatarioEfectivo` (GET /estacionamientos y /bodegas).
 */
function indiceCatalogo({ estacionamientos = [], bodegas = [] } = {}) {
  const mapa = new Map();
  const add = (tipo, item) => {
    if (!item || item.activo === false) return;
    const nombre = texto(item.nombre);
    if (!nombre) return;
    mapa.set(claveBien(tipo, nombre), item);
  };
  (estacionamientos || []).forEach((e) => add(TIPO_BIEN_ESTACIONAMIENTO, e));
  (bodegas || []).forEach((b) => add(TIPO_BIEN_BODEGA, b));
  return mapa;
}

/** Dueño actual del bien según el catálogo (casa o CONDOMINIO). */
function duenoDelCatalogo(item) {
  const propietario = item?.propietario;
  if (!propietario) return null;
  if (texto(propietario.tipoUnidad).toUpperCase() === "CONDOMINIO") {
    return { casa: "CONDOMINIO", condominio: true };
  }
  const casa = texto(propietario.unidadNumero);
  return casa ? { casa, condominio: false } : null;
}

/**
 * Bienes declarados en más de una casa. Un mismo bien repetido en la misma
 * casa no es conflicto (el backend dedupe por bien + unidad).
 *
 * El dueño real es la casa: si el catálogo ya tiene un `PROPIETARIO` distinto
 * de la casa declarante (o el bien es del CONDOMINIO, como los `EV-*`), la
 * planilla no puede asignarlo en otra casa. El backend solo compara dentro del
 * lote, así que el frontend agrega esa verificación con el catálogo cargado.
 *
 * Solo se reportan conflictos que el wizard puede resolver: si el bien ya está
 * registrado en todas las casas declarantes, es un dato preexistente y su
 * corrección corresponde a Configuración → Bienes.
 */
export function detectarConflictosBienes(filas = [], catalogo = {}) {
  const indice = indiceCatalogo(catalogo);

  return declaracionesDeBienes(filas)
    .map((d) => {
      const dueno = duenoDelCatalogo(indice.get(d.clave));
      if (!dueno) return d;
      const candidatos = [...d.candidatos];
      if (!candidatos.some((c) => c.casa === dueno.casa)) {
        candidatos.push({
          casa: dueno.casa,
          filaIds: [],
          personas: [],
          registrado: true,
          condominio: dueno.condominio,
        });
      }
      return {
        ...d,
        duenoActual: dueno.casa,
        casas: candidatos
          .map((c) => c.casa)
          .sort(compararUnidades),
        candidatos: candidatos.sort((a, b) =>
          compararUnidades(a.casa, b.casa),
        ),
      };
    })
    .filter((d) => d.candidatos.length > 1)
    .filter((d) => d.candidatos.some((c) => !c.registrado))
    .map((d) => ({
      ...d,
      // Si alguna casa ya lo tiene registrado, el wizard no puede cambiarlo:
      // el traspaso se hace en Configuración → Bienes.
      registrado: d.candidatos.some((c) => c.registrado),
    }));
}

function quitarBienDeFila(fila, tipo, nombre) {
  const objetivo = texto(nombre).toUpperCase();
  let quitados = 0;

  if (tipo === TIPO_BIEN_ESTACIONAMIENTO) {
    const antes = (fila.estacionamientos || []).length;
    fila.estacionamientos = (fila.estacionamientos || []).filter(
      (e) => texto(typeof e === "string" ? e : e?.nombre).toUpperCase() !== objetivo,
    );
    quitados += antes - fila.estacionamientos.length;
    (fila.vehiculos || []).forEach((v) => {
      if (texto(v?.estacionamiento).toUpperCase() === objetivo) {
        // El estacionamiento del vehículo es una referencia de uso: al perder
        // la propiedad en esta casa se limpia para no declararlo de nuevo.
        v.estacionamiento = "";
        quitados++;
      }
    });
  } else {
    const antes = (fila.bodegas || []).length;
    fila.bodegas = (fila.bodegas || []).filter(
      (b) => texto(typeof b === "string" ? b : b?.nombre).toUpperCase() !== objetivo,
    );
    quitados += antes - fila.bodegas.length;
  }

  return quitados;
}

/**
 * Aplica la decisión de un conflicto sobre las filas (mutación in-place).
 *
 * decision:
 *  - `{ casa: "3" }` → el bien queda solo en la casa indicada.
 *  - `{ casa: null }` / `{ sinDueno: true }` → se quita de todas las casas
 *    nuevas y queda pendiente para Configuración → Bienes.
 *
 * Las filas ya registradas (`esNuevo === false`) nunca se modifican: el
 * traspaso de propiedad se hace en la vista de Bienes.
 */
export function aplicarDecisionConflicto(filas, conflicto, decision) {
  const resumen = { clave: conflicto?.clave, quitados: 0, aplicado: false };
  if (!conflicto) return resumen;
  const sinDueno =
    !decision ||
    decision.sinDueno === true ||
    decision.casa == null ||
    texto(decision.casa) === BIEN_SIN_DUENO;
  const casaElegida = sinDueno ? null : texto(decision.casa);

  for (const fila of filas || []) {
    if (!fila || fila.marcadoEliminar || fila.esNuevo === false) continue;
    const casa = texto(fila.unidad);
    const esCandidata = conflicto.candidatos.some((c) => c.casa === casa);
    if (!esCandidata) continue;
    if (!sinDueno && casa === casaElegida) continue;
    resumen.quitados += quitarBienDeFila(fila, conflicto.tipo, conflicto.nombre);
  }

  resumen.aplicado = true;
  return resumen;
}

/** Aplica un mapa de decisiones `{ [claveBien]: decision }`. */
export function aplicarDecisionesConflictos(filas = [], decisiones = {}, catalogo = {}) {
  const conflictos = detectarConflictosBienes(filas, catalogo);
  const total = { resueltos: 0, quitados: 0, pendientes: [] };
  for (const conflicto of conflictos) {
    const decision = decisiones[conflicto.clave];
    if (!decision) {
      total.pendientes.push(conflicto);
      continue;
    }
    const res = aplicarDecisionConflicto(filas, conflicto, decision);
    total.resueltos++;
    total.quitados += res.quitados;
  }
  return total;
}

/** True si todas las decisiones posibles están informadas. */
export function decisionesCompletas(conflictos = [], decisiones = {}) {
  return conflictos.every((c) => {
    const d = decisiones[c.clave];
    if (!d) return false;
    if (
      d.sinDueno === true ||
      d.casa == null ||
      texto(d.casa) === BIEN_SIN_DUENO
    ) {
      return true;
    }
    return c.casas.includes(texto(d.casa));
  });
}

// ─── Revisión final (resumen de bienes) ────────────────────────────────────

/** Bienes declarados por casa, en orden natural. */
export function resumenBienesDeclarados(filas = []) {
  const mapa = new Map();
  for (const fila of filas || []) {
    if (!fila || fila.marcadoEliminar) continue;
    const casa = texto(fila.unidad);
    if (!casa) continue;
    if (!mapa.has(casa)) {
      mapa.set(casa, { casa, estacionamientos: [], bodegas: [] });
    }
    const entrada = mapa.get(casa);
    for (const bien of bienesDeFila(fila)) {
      const lista =
        bien.tipo === TIPO_BIEN_BODEGA ? entrada.bodegas : entrada.estacionamientos;
      if (!lista.includes(bien.nombre)) lista.push(bien.nombre);
    }
  }
  return [...mapa.values()].sort((a, b) => compararUnidades(a.casa, b.casa));
}

/** Bienes del catálogo que pertenecen a la unidad CONDOMINIO (EV-*, oficina). */
export function bienesDelCondominio(
  { estacionamientos = [], bodegas = [] } = {},
) {
  const out = [];
  const push = (tipo, item) => {
    if (texto(item?.propietario?.tipoUnidad).toUpperCase() === "CONDOMINIO") {
      out.push({ tipo, nombre: texto(item.nombre), id: item.id });
    }
  };
  (estacionamientos || []).forEach((e) => push(TIPO_BIEN_ESTACIONAMIENTO, e));
  (bodegas || []).forEach((b) => push(TIPO_BIEN_BODEGA, b));
  return out.sort((a, b) => compararUnidades(a.nombre, b.nombre));
}

/**
 * Bienes del catálogo sin dueño y que la planilla tampoco declara.
 * Son los pendientes de Configuración → Bienes.
 */
export function bienesSinDuenio(
  { estacionamientos = [], bodegas = [] } = {},
  filas = [],
) {
  const declarados = new Set(
    declaracionesDeBienes(filas).map((d) => d.clave),
  );
  const out = [];
  const push = (tipo, item) => {
    if (!item || item.activo === false) return;
    // Con propietario (casa o CONDOMINIO) el bien ya tiene dueño.
    if (item.propietario) return;
    if (declarados.has(claveBien(tipo, item.nombre))) return;
    out.push({
      tipo,
      nombre: texto(item.nombre),
      id: item.id,
      arrendadoA: texto(item.arrendatarioEfectivo?.unidadNumero),
    });
  };
  (estacionamientos || []).forEach((e) => push(TIPO_BIEN_ESTACIONAMIENTO, e));
  (bodegas || []).forEach((b) => push(TIPO_BIEN_BODEGA, b));
  return out.sort((a, b) => compararUnidades(a.nombre, b.nombre));
}

/** Resumen para la revisión final del wizard. */
export function resumenBienes(
  filas = [],
  { estacionamientos = [], bodegas = [] } = {},
) {
  const porCasa = resumenBienesDeclarados(filas);
  const sinDuenio = bienesSinDuenio({ estacionamientos, bodegas }, filas);
  const delCondominio = bienesDelCondominio({ estacionamientos, bodegas });
  const conflictos = detectarConflictosBienes(filas, {
    estacionamientos,
    bodegas,
  });
  return {
    porCasa,
    totalEstacionamientos: porCasa.reduce(
      (n, c) => n + c.estacionamientos.length,
      0,
    ),
    totalBodegas: porCasa.reduce((n, c) => n + c.bodegas.length, 0),
    sinDuenio,
    delCondominio,
    conflictos,
  };
}
