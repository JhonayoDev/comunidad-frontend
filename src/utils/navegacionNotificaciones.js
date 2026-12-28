export const RUTAS_NOTIFICACION = [
  "/notificaciones",
  "/mis-encomiendas",
  "/mis-autorizaciones",
  "/mis-solicitudes",
  "/mis-deudas",
];

export const RUTA_NOTIFICACION_DEFAULT = "/notificaciones";
export const CLAVE_NAVEGACION_PENDIENTE = "comunidad:notificacion-pendiente";
export const VIGENCIA_NAVEGACION_PENDIENTE_MS = 5 * 60 * 1000;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function resolverRutaNotificacion(ruta) {
  if (typeof ruta !== "string") return RUTA_NOTIFICACION_DEFAULT;
  return RUTAS_NOTIFICACION.includes(ruta) ? ruta : RUTA_NOTIFICACION_DEFAULT;
}

function ahoraMs(ahora) {
  return typeof ahora === "function" ? ahora() : Number(ahora ?? Date.now());
}

export function capturarNavegacionPendiente(
  location,
  storage,
  ahora = () => Date.now(),
  historyObj,
) {
  let params;
  try {
    params = new URLSearchParams(location?.search || "");
  } catch {
    return null;
  }
  if (!params.has("notifRuta") && !params.has("notifCondominioId")) return null;

  const entrada = {
    ruta: params.get("notifRuta") || null,
    condominioId: params.get("notifCondominioId") || null,
    guardadoEn: ahoraMs(ahora),
  };

  try {
    const almacen = storage ?? globalThis.sessionStorage;
    almacen.setItem(CLAVE_NAVEGACION_PENDIENTE, JSON.stringify(entrada));
  } catch {
    // sessionStorage puede no estar disponible (modo privado/cuota)
  }

  params.delete("notifRuta");
  params.delete("notifCondominioId");
  const search = params.toString();
  const pathname = location?.pathname || "/";
  const hash = location?.hash || "";
  const url = `${pathname}${search ? `?${search}` : ""}${hash}`;
  try {
    const historial = historyObj ?? globalThis.history;
    historial?.replaceState?.(null, "", url);
  } catch {
    // history.replaceState puede fallar en casos aislados; no romper el boot
  }

  return entrada;
}

export function consumirNavegacionPendiente(storage, ahora = () => Date.now()) {
  let crudo;
  try {
    const almacen = storage ?? globalThis.sessionStorage;
    crudo = almacen.getItem(CLAVE_NAVEGACION_PENDIENTE);
    almacen.removeItem(CLAVE_NAVEGACION_PENDIENTE);
  } catch {
    return null;
  }
  if (!crudo) return null;

  let entrada;
  try {
    entrada = JSON.parse(crudo);
  } catch {
    return null;
  }
  if (!entrada || typeof entrada !== "object") return null;

  const guardadoEn = Number(entrada.guardadoEn);
  if (!Number.isFinite(guardadoEn)) return null;
  if (ahoraMs(ahora) - guardadoEn > VIGENCIA_NAVEGACION_PENDIENTE_MS) return null;

  if (
    entrada.condominioId != null &&
    entrada.condominioId !== "" &&
    !UUID_RE.test(String(entrada.condominioId))
  ) {
    return null;
  }

  return {
    ruta: resolverRutaNotificacion(entrada.ruta),
    condominioId: entrada.condominioId || null,
  };
}
