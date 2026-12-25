/**
 * errores.js — helpers de errores de API para la UI.
 *
 * Centralizan la detección de casos especiales del backend (403 por módulo no
 * contratado, 409 por límite de plan) y la extracción de mensajes legibles.
 * Son funciones puras: no lanzan ni detienen la app — solo enriquecen el error
 * para que cada vista decida cómo degradar.
 */

const MODULO_NO_SUSCRITO = "no tiene suscrito el módulo";

/**
 * ¿El error es un 403 por módulo no contratado (gating @RequiresModule)?
 * El backend responde 403 con message "El condominio no tiene suscrito el
 * módulo X". Se distingue del 403 por permisos por el texto del message.
 */
export function esErrorModuloNoContratado(error) {
  if (error?.moduleNotSubscribed === true) return true;
  const message = error?.response?.data?.message;
  return (
    error?.response?.status === 403 &&
    typeof message === "string" &&
    message.includes(MODULO_NO_SUSCRITO)
  );
}

/**
 * ¿El error es un 409 por límite de plan (unidadLimit / usuarioLimit)?
 */
export function esErrorPlan(error) {
  return error?.response?.status === 409;
}

/**
 * ¿El error es por timeout de red (axios ECONNABORTED)?
 * Se distingue del 5xx por el código y el mensaje "timeout of Xms exceeded".
 */
export function esErrorTimeout(error) {
  return (
    error?.code === "ECONNABORTED" ||
    /timeout of \d+ms exceeded/i.test(error?.message || "")
  );
}

/**
 * Extrae un mensaje legible del error. Prioriza el message del backend
 * (ErrorResponse), luego el mensaje nativo y finalmente un fallback.
 * Para timeouts devuelve un mensaje a nivel usuario, sin exponer infra.
 */
export function mensajeError(error, fallback = "Error inesperado") {
  if (esErrorTimeout(error)) {
    return "La operación está tardando más de lo esperado. Por favor, intenta nuevamente en unos segundos.";
  }
  const msg = error?.response?.data?.message;
  if (typeof msg === "string" && msg.trim()) return msg;
  return error?.message || fallback;
}

function dataError(error) {
  const data = error?.response?.data;
  return data && typeof data === "object" && !Array.isArray(data) ? data : null;
}

/** Devuelve `response.data.code` o `null` (errores heredados sin code). */
export function codigoError(error) {
  const code = dataError(error)?.code;
  return typeof code === "string" && code.trim() ? code : null;
}

/** Lista normalizada `{ field, message }[]` desde `response.data.fields`. */
export function camposError(error) {
  const fields = dataError(error)?.fields;
  if (!Array.isArray(fields)) return [];
  return fields
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.field === "string" &&
        typeof item.message === "string",
    )
    .map((item) => ({ field: item.field, message: item.message }));
}

/** Lectura uniforme del ErrorResponse (incluidos code, fields y requestId). */
export function leerErrorApi(error, fallback = "Error inesperado") {
  const data = dataError(error);
  const requestId = data?.requestId;
  const status = error?.response?.status;
  return {
    status: typeof status === "number" ? status : null,
    code: codigoError(error),
    message: mensajeErrorDetallado(error, fallback),
    fields: camposError(error),
    requestId:
      typeof requestId === "string" && requestId.trim() ? requestId : null,
  };
}

/**
 * Mensaje visible para el usuario. Con `code` incluye el message y los
 * mensajes de `fields[]`; sin `code` se comporta igual que `mensajeError`.
 */
export function mensajeErrorDetallado(error, fallback = "Error inesperado") {
  if (esErrorTimeout(error)) {
    return "La operación está tardando más de lo esperado. Por favor, intenta nuevamente en unos segundos.";
  }
  if (codigoError(error) === null) return mensajeError(error, fallback);
  const base = mensajeError(error, fallback);
  const detalles = camposError(error)
    .map((item) => item.message.trim())
    .filter(Boolean);
  if (!detalles.length) return base;
  const separador = /[.!?]$/.test(base) ? " " : ": ";
  return `${base}${separador}${detalles.join("; ")}`;
}