import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => {
  const auth = {
    condominioActualId: "c1",
    seleccionarCondominio: vi.fn(),
  };
  return {
    auth,
    puedeAcceder: vi.fn(() => true),
    push: vi.fn().mockResolvedValue(undefined),
    resolve: vi.fn(),
  };
});

vi.mock("vue-router", () => ({
  useRouter: () => ({
    resolve: mocks.resolve,
    push: mocks.push,
  }),
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => mocks.auth,
}));

vi.mock("@/composables/useNavigation", () => ({
  useNavigation: () => ({
    puedeAcceder: mocks.puedeAcceder,
  }),
}));

import { useNavegacionNotificacion } from "@/composables/useNavegacionNotificacion";

const RUTAS = {
  "/notificaciones": "Notificaciones",
  "/mis-encomiendas": "MisEncomiendas",
  "/mis-autorizaciones": "MisAutorizaciones",
  "/mis-solicitudes": "MisSolicitudes",
  "/mis-deudas": "MisDeudas",
};

function crearDiferido() {
  let resolver;
  const promesa = new Promise((res) => {
    resolver = res;
  });
  return { promesa, resolver };
}

beforeEach(() => {
  mocks.auth.condominioActualId = "c1";
  mocks.auth.seleccionarCondominio.mockReset();
  mocks.puedeAcceder.mockReset().mockReturnValue(true);
  mocks.push.mockReset().mockResolvedValue(undefined);
  mocks.resolve.mockReset().mockImplementation((path) => {
    const name = RUTAS[path];
    return name ? { name, matched: [{ path }] } : { matched: [] };
  });
});

describe("useNavegacionNotificacion", () => {
  it("navega normalmente con ruta relativa permitida", async () => {
    const { navegarNotificacion } = useNavegacionNotificacion();
    await navegarNotificacion({ ruta: "/mis-deudas" });

    expect(mocks.auth.seleccionarCondominio).not.toHaveBeenCalled();
    expect(mocks.push).toHaveBeenCalledWith("/mis-deudas");
  });

  it("cambia de condominio y espera antes de navegar", async () => {
    const diferido = crearDiferido();
    mocks.auth.seleccionarCondominio.mockReturnValue(diferido.promesa);
    const { navegarNotificacion } = useNavegacionNotificacion();

    const navegacion = navegarNotificacion({
      ruta: "/mis-deudas",
      condominioId: "c2",
    });

    expect(mocks.auth.seleccionarCondominio).toHaveBeenCalledWith("c2");
    expect(mocks.push).not.toHaveBeenCalled();

    mocks.auth.condominioActualId = "c2";
    diferido.resolver(true);
    await navegacion;

    expect(mocks.push).toHaveBeenCalledWith("/mis-deudas");
  });

  it("cae a /notificaciones si el condominio ajeno o falla fetchPermisos", async () => {
    mocks.auth.seleccionarCondominio.mockResolvedValue(false);
    const { navegarNotificacion } = useNavegacionNotificacion();

    await navegarNotificacion({ ruta: "/mis-deudas", condominioId: "c-ajeno" });

    expect(mocks.push).toHaveBeenCalledWith("/notificaciones");
  });

  it("no reselecciona si el condominio es el activo", async () => {
    const { navegarNotificacion } = useNavegacionNotificacion();
    await navegarNotificacion({ ruta: "/mis-solicitudes", condominioId: "c1" });

    expect(mocks.auth.seleccionarCondominio).not.toHaveBeenCalled();
    expect(mocks.push).toHaveBeenCalledWith("/mis-solicitudes");
  });

  it("cae a /notificaciones si no tiene permiso para la ruta", async () => {
    mocks.puedeAcceder.mockImplementation((name) => name !== "MisDeudas");
    const { navegarNotificacion } = useNavegacionNotificacion();

    await navegarNotificacion({ ruta: "/mis-deudas" });

    expect(mocks.push).toHaveBeenCalledWith("/notificaciones");
  });

  it("cae a /notificaciones con ruta inválida", async () => {
    const { navegarNotificacion } = useNavegacionNotificacion();

    await navegarNotificacion({ ruta: "/desconocida" });

    expect(mocks.push).toHaveBeenCalledWith("/notificaciones");
  });

  it("cae a /notificaciones si la ruta resuelta no tiene match", async () => {
    const base = mocks.resolve.getMockImplementation();
    mocks.resolve.mockImplementation((path) =>
      path === "/mis-deudas" ? { matched: [] } : base(path),
    );
    const { navegarNotificacion } = useNavegacionNotificacion();

    await navegarNotificacion({ ruta: "/mis-deudas" });

    expect(mocks.push).toHaveBeenCalledWith("/notificaciones");
  });

  it("no navega si tampoco existe /notificaciones", async () => {
    mocks.resolve.mockReturnValue({ matched: [] });
    const { navegarNotificacion } = useNavegacionNotificacion();

    await navegarNotificacion({ ruta: "/mis-deudas" });

    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("nunca pasa una ruta /condominios/ a router.push", async () => {
    const { navegarNotificacion } = useNavegacionNotificacion();

    await navegarNotificacion({ ruta: "/condominios/c2/mis-deudas" });

    expect(mocks.push).toHaveBeenCalledWith("/notificaciones");
    for (const [destino] of mocks.push.mock.calls) {
      expect(destino).not.toContain("/condominios/");
    }
  });
});
