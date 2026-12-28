export const RUTAS_NOTIFICACION = [
  "/notificaciones",
  "/mis-encomiendas",
  "/mis-autorizaciones",
  "/mis-solicitudes",
  "/mis-deudas",
];

export const RUTA_NOTIFICACION_DEFAULT = "/notificaciones";

export function resolverRutaNotificacion(ruta) {
  if (typeof ruta !== "string") return RUTA_NOTIFICACION_DEFAULT;
  return RUTAS_NOTIFICACION.includes(ruta) ? ruta : RUTA_NOTIFICACION_DEFAULT;
}
