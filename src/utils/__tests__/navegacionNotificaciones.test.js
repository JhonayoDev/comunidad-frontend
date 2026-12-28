import { describe, it, expect } from "vitest";
import {
  RUTAS_NOTIFICACION,
  resolverRutaNotificacion,
} from "@/utils/navegacionNotificaciones";

describe("resolverRutaNotificacion", () => {
  it("acepta exactamente las 5 rutas de la lista blanca", () => {
    expect(RUTAS_NOTIFICACION).toEqual([
      "/notificaciones",
      "/mis-encomiendas",
      "/mis-autorizaciones",
      "/mis-solicitudes",
      "/mis-deudas",
    ]);
    for (const ruta of RUTAS_NOTIFICACION) {
      expect(resolverRutaNotificacion(ruta)).toBe(ruta);
    }
  });

  it.each([
    undefined,
    null,
    123,
    "",
    "/desconocida",
    "/condominios/x/mis-deudas",
    "https://host/x",
    "//host/x",
    "../perfil",
    "/mis-deudas?x=1",
    "/mis-deudas#x",
  ])("cae a /notificaciones para %s", (ruta) => {
    expect(resolverRutaNotificacion(ruta)).toBe("/notificaciones");
  });
});
