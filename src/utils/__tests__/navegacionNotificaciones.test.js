import { describe, it, expect, vi } from "vitest";
import {
  CLAVE_NAVEGACION_PENDIENTE,
  RUTAS_NOTIFICACION,
  VIGENCIA_NAVEGACION_PENDIENTE_MS,
  capturarNavegacionPendiente,
  consumirNavegacionPendiente,
  resolverRutaNotificacion,
} from "@/utils/navegacionNotificaciones";

const UUID = "47f29720-c745-4221-9928-453dad96149f";

function crearStorage(inicial = {}) {
  const datos = { ...inicial };
  return {
    datos,
    getItem: vi.fn((k) => (k in datos ? datos[k] : null)),
    setItem: vi.fn((k, v) => {
      datos[k] = String(v);
    }),
    removeItem: vi.fn((k) => {
      delete datos[k];
    }),
  };
}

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

describe("capturarNavegacionPendiente", () => {
  it("guarda ruta y condominio en sessionStorage y limpia solo los params de notificación", () => {
    const storage = crearStorage();
    const historyObj = { replaceState: vi.fn() };
    const location = {
      search: `?otro=1&notifRuta=%2Fmis-deudas&notifCondominioId=${UUID}&x=2`,
      pathname: "/",
      hash: "#frag",
    };

    const entrada = capturarNavegacionPendiente(
      location,
      storage,
      () => 1000,
      historyObj,
    );

    expect(entrada).toEqual({
      ruta: "/mis-deudas",
      condominioId: UUID,
      guardadoEn: 1000,
    });
    expect(JSON.parse(storage.datos[CLAVE_NAVEGACION_PENDIENTE])).toEqual(entrada);
    expect(historyObj.replaceState).toHaveBeenCalledWith(
      null,
      "",
      "/?otro=1&x=2#frag",
    );
  });

  it("sin params de notificación no guarda ni toca la URL", () => {
    const storage = crearStorage();
    const historyObj = { replaceState: vi.fn() };

    expect(
      capturarNavegacionPendiente(
        { search: "?otro=1", pathname: "/", hash: "" },
        storage,
        () => 1000,
        historyObj,
      ),
    ).toBeNull();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(historyObj.replaceState).not.toHaveBeenCalled();
  });
});

describe("consumirNavegacionPendiente", () => {
  it("devuelve la entrada dentro de 5 minutos y la borra", () => {
    const storage = crearStorage();
    capturarNavegacionPendiente(
      {
        search: `?notifRuta=%2Fmis-deudas&notifCondominioId=${UUID}`,
        pathname: "/",
        hash: "",
      },
      storage,
      () => 1000,
      { replaceState: vi.fn() },
    );

    const entrada = consumirNavegacionPendiente(
      storage,
      () => 1000 + VIGENCIA_NAVEGACION_PENDIENTE_MS,
    );

    expect(entrada).toEqual({ ruta: "/mis-deudas", condominioId: UUID });
    expect(storage.datos[CLAVE_NAVEGACION_PENDIENTE]).toBeUndefined();
  });

  it("descarta vencido (más de 5 minutos) y borra la entrada", () => {
    const storage = crearStorage({
      [CLAVE_NAVEGACION_PENDIENTE]: JSON.stringify({
        ruta: "/mis-deudas",
        condominioId: null,
        guardadoEn: 1000,
      }),
    });

    expect(
      consumirNavegacionPendiente(
        storage,
        () => 1000 + VIGENCIA_NAVEGACION_PENDIENTE_MS + 1,
      ),
    ).toBeNull();
    expect(storage.removeItem).toHaveBeenCalledWith(CLAVE_NAVEGACION_PENDIENTE);
  });

  it("descarta JSON inválido", () => {
    const storage = crearStorage({
      [CLAVE_NAVEGACION_PENDIENTE]: "{no-json",
    });

    expect(consumirNavegacionPendiente(storage, () => 1000)).toBeNull();
  });

  it("descarta condominioId que no es UUID", () => {
    const storage = crearStorage({
      [CLAVE_NAVEGACION_PENDIENTE]: JSON.stringify({
        ruta: "/mis-deudas",
        condominioId: "no-es-uuid",
        guardadoEn: 1000,
      }),
    });

    expect(consumirNavegacionPendiente(storage, () => 1000)).toBeNull();
  });

  it("ruta fuera de la lista blanca cae a /notificaciones", () => {
    const storage = crearStorage({
      [CLAVE_NAVEGACION_PENDIENTE]: JSON.stringify({
        ruta: "https://evil.example/x",
        condominioId: null,
        guardadoEn: 1000,
      }),
    });

    expect(consumirNavegacionPendiente(storage, () => 1000)).toEqual({
      ruta: "/notificaciones",
      condominioId: null,
    });
  });

  it("sessionStorage no disponible no rompe capturar ni consumir", () => {
    const storage = {
      getItem: vi.fn(() => {
        throw new Error("sin storage");
      }),
      setItem: vi.fn(() => {
        throw new Error("sin storage");
      }),
      removeItem: vi.fn(() => {
        throw new Error("sin storage");
      }),
    };

    expect(
      capturarNavegacionPendiente(
        { search: "?notifRuta=%2Fmis-deudas", pathname: "/", hash: "" },
        storage,
        () => 1000,
        { replaceState: vi.fn() },
      ),
    ).toEqual({
      ruta: "/mis-deudas",
      condominioId: null,
      guardadoEn: 1000,
    });
    expect(consumirNavegacionPendiente(storage, () => 1000)).toBeNull();
  });
});
