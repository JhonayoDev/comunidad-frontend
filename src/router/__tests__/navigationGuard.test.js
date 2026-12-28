import { describe, it, expect, beforeEach, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: {
    isAuthenticated: true,
    user: { roles: ["RESIDENTE"] },
    condominioActualRol: "RESIDENTE",
    condominioActualCargo: null,
    condominioActualRolContextual: null,
    activeContext: "residente",
    contextDashboard: "Inicio",
    permisos: [],
    tryRestoreSession: vi.fn(),
    asegurarPermisos: vi.fn(),
  },
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => auth,
}));

import router from "../index";

async function irA(path) {
  await router.replace("/recuperar-password");
  await router.push(path);
}

const RUTAS_FINANZAS = [
  { name: "FinanzasDashboard", path: "/finanzas" },
  { name: "Gastos", path: "/finanzas/gastos" },
  { name: "Cuentas", path: "/finanzas/cuentas" },
  { name: "GastosComunes", path: "/gastos-comunes" },
  { name: "CargosAdicionales", path: "/finanzas/cargos" },
  { name: "Ledger", path: "/finanzas/ledger" },
  { name: "Pagos", path: "/finanzas/pagos" },
  { name: "PlantillasGasto", path: "/finanzas/plantillas" },
  { name: "Categorias", path: "/finanzas/categorias" },
];

const PERMISOS_FINANZAS = {
  PRESIDENTE: [
    "DASHBOARD_TESORERO",
    "GASTO_VER",
    "CUENTA_VER",
    "FINANZA_VER",
    "CARGO_ADICIONAL_VER",
    "LEDGER_VER",
    "PAGO_RESIDENTE_VER",
    "PLANTILLA_GASTO_VER",
    "CATEGORIA_VER",
  ],
  TESORERO: [
    "DASHBOARD_TESORERO",
    "GASTO_VER",
    "CUENTA_VER",
    "FINANZA_VER",
    "CARGO_ADICIONAL_VER",
    "LEDGER_VER",
    "PAGO_RESIDENTE_VER",
    "PLANTILLA_GASTO_VER",
    "CATEGORIA_VER",
  ],
  SECRETARIO: [
    "GASTO_VER",
    "CUENTA_VER",
    "CARGO_ADICIONAL_VER",
    "PAGO_RESIDENTE_VER",
    "PLANTILLA_GASTO_VER",
    "CATEGORIA_VER",
  ],
  DELEGADO: [
    "GASTO_VER",
    "CARGO_ADICIONAL_VER",
    "PAGO_RESIDENTE_VER",
  ],
  ADMINISTRADOR: [
    "DASHBOARD_TESORERO",
    "GASTO_VER",
    "CUENTA_VER",
    "FINANZA_VER",
    "CARGO_ADICIONAL_VER",
    "LEDGER_VER",
    "PAGO_RESIDENTE_VER",
    "PLANTILLA_GASTO_VER",
    "CATEGORIA_VER",
  ],
};

function comoCargo(cargo) {
  auth.user = { roles: ["RESIDENTE"] };
  auth.condominioActualRol = "RESIDENTE";
  auth.condominioActualCargo = cargo;
  auth.condominioActualRolContextual = "ADMINISTRADOR";
  auth.activeContext = cargo.toLowerCase();
  auth.contextDashboard = cargo === "TESORERO" ? "FinanzasDashboard" : "Dashboard";
  auth.permisos = [...PERMISOS_FINANZAS[cargo]];
}

function comoRolAdministrador(permisos = PERMISOS_FINANZAS.ADMINISTRADOR) {
  auth.user = { roles: ["ADMINISTRADOR"] };
  auth.condominioActualRol = "ADMINISTRADOR";
  auth.condominioActualCargo = null;
  auth.condominioActualRolContextual = "ADMINISTRADOR";
  auth.activeContext = "administrador";
  auth.contextDashboard = "Dashboard";
  auth.permisos = [...permisos];
}

async function resultadoDeRuta(path, name) {
  await irA(path);
  return router.currentRoute.value.name === name;
}

describe("navigation guard", () => {
  beforeEach(() => {
    auth.isAuthenticated = true;
    auth.user = { roles: ["RESIDENTE"] };
    auth.condominioActualRol = "RESIDENTE";
    auth.condominioActualCargo = null;
    auth.condominioActualRolContextual = null;
    auth.activeContext = "residente";
    auth.contextDashboard = "Inicio";
    auth.permisos = [];
    auth.asegurarPermisos.mockReset();
    auth.asegurarPermisos.mockResolvedValue(true);
  });

  it("permite Menu cuando hay sesión pero aún no hay roles", async () => {
    auth.user = { roles: [] };

    await irA("/menu");

    expect(router.currentRoute.value.name).toBe("Menu");
  });

  it("redirige un usuario autenticado desde Login a su dashboard", async () => {
    await irA("/login");

    expect(router.currentRoute.value.name).toBe("Inicio");
  });

  it("cae a Menu cuando el destino inicial no tiene permisos", async () => {
    auth.contextDashboard = "FinanzasDashboard";

    await irA("/finanzas");

    expect(router.currentRoute.value.name).toBe("Menu");
  });

  it("abre GuardiaDashboard para un residente con cargo guardia", async () => {
    auth.condominioActualCargo = "GUARDIA";
    auth.condominioActualRolContextual = "GUARDIA";
    auth.activeContext = "guardia";
    auth.contextDashboard = "GuardiaDashboard";

    await irA("/login");

    expect(router.currentRoute.value.name).toBe("GuardiaDashboard");
  });

  it("permite las rutas del portal guardia con el contexto guardia", async () => {
    auth.condominioActualCargo = "CONSERJE";
    auth.condominioActualRolContextual = "GUARDIA";
    auth.activeContext = "guardia";
    auth.contextDashboard = "GuardiaDashboard";

    await irA("/guardia");

    expect(router.currentRoute.value.name).toBe("GuardiaDashboard");
  });

  it("saca del portal guardia cuando el contexto activo es residencial", async () => {
    auth.condominioActualCargo = "GUARDIA";
    auth.condominioActualRolContextual = "GUARDIA";
    auth.activeContext = "residente";
    auth.contextDashboard = "Inicio";

    await irA("/guardia");

    expect(router.currentRoute.value.name).toBe("Inicio");
  });

  it("no deja al contexto guardia entrar en módulos de residente", async () => {
    auth.condominioActualCargo = "GUARDIA";
    auth.condominioActualRolContextual = "GUARDIA";
    auth.activeContext = "guardia";
    auth.contextDashboard = "GuardiaDashboard";

    await irA("/mi-unidad");

    expect(router.currentRoute.value.name).toBe("GuardiaDashboard");
  });

  it("espera asegurarPermisos antes de evaluar una ruta protegida por permiso", async () => {
    auth.user = { roles: ["ADMINISTRADOR"] };
    auth.condominioActualRol = "ADMINISTRADOR";
    let resolver;
    let notificarLlamada;
    const llamada = new Promise((r) => { notificarLlamada = r; });
    auth.asegurarPermisos.mockImplementation(() => {
      notificarLlamada();
      return new Promise((r) => { resolver = r; });
    });

    await router.replace("/recuperar-password");
    const navegacion = router.push("/configuracion-almacenamiento");
    await llamada;

    expect(auth.asegurarPermisos).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.name).not.toBe("ConfiguracionAlmacenamiento");

    auth.permisos = ["ALMACENAMIENTO_CONFIGURAR"];
    resolver(true);
    await navegacion;

    expect(router.currentRoute.value.name).toBe("ConfiguracionAlmacenamiento");
  });

  it("redirige al inicio si al resolver asegurarPermisos no tiene el permiso", async () => {
    auth.user = { roles: ["ADMINISTRADOR"] };
    auth.condominioActualRol = "ADMINISTRADOR";
    let resolver;
    let notificarLlamada;
    const llamada = new Promise((r) => { notificarLlamada = r; });
    auth.asegurarPermisos.mockImplementation(() => {
      notificarLlamada();
      return new Promise((r) => { resolver = r; });
    });

    await router.replace("/recuperar-password");
    const navegacion = router.push("/configuracion-almacenamiento");
    await llamada;

    resolver(false);
    await navegacion;

    expect(router.currentRoute.value.name).toBe("Dashboard");
  });

  it("no invoca asegurarPermisos en rutas sin permiso", async () => {
    await irA("/menu");

    expect(router.currentRoute.value.name).toBe("Menu");
    expect(auth.asegurarPermisos).not.toHaveBeenCalled();
  });

  it("reintenta asegurarPermisos en la siguiente navegación con permiso tras un fallo", async () => {
    auth.user = { roles: ["ADMINISTRADOR"] };
    auth.condominioActualRol = "ADMINISTRADOR";
    auth.asegurarPermisos
      .mockResolvedValueOnce(false)
      .mockImplementationOnce(async () => {
        auth.permisos = ["ALMACENAMIENTO_CONFIGURAR"];
        return true;
      });

    await irA("/configuracion-almacenamiento");
    expect(auth.asegurarPermisos).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.name).toBe("Dashboard");

    await irA("/configuracion-almacenamiento");
    expect(auth.asegurarPermisos).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.name).toBe("ConfiguracionAlmacenamiento");
  });

  describe("caracterización de rutas de finanzas", () => {
    it("PRESIDENTE accede a las 9 rutas con sus permisos reales", async () => {
      comoCargo("PRESIDENTE");
      for (const ruta of RUTAS_FINANZAS) {
        expect(await resultadoDeRuta(ruta.path, ruta.name)).toBe(true);
      }
    });

    it("TESORERO accede a las 9 rutas tras el cambio (gana Cuentas con CUENTA_VER)", async () => {
      comoCargo("TESORERO");
      for (const ruta of RUTAS_FINANZAS) {
        expect(await resultadoDeRuta(ruta.path, ruta.name), ruta.name).toBe(true);
      }
    });

    it("SECRETARIO: matriz observada de las 9 rutas (solo CargosAdicionales)", async () => {
      comoCargo("SECRETARIO");
      // Solo CargosAdicionales está en su menú de cargo (pasa la separación
      // de contextos) y el permiso CARGO_ADICIONAL_VER es la segunda barrera;
      // el resto lo frena la separación de contextos.
      for (const ruta of RUTAS_FINANZAS) {
        const permitida = await resultadoDeRuta(ruta.path, ruta.name);
        expect(permitida, ruta.name).toBe(ruta.name === "CargosAdicionales");
      }
    });

    it("DELEGADO: matriz observada de las 9 rutas (todas bloqueadas)", async () => {
      comoCargo("DELEGADO");
      for (const ruta of RUTAS_FINANZAS) {
        expect(await resultadoDeRuta(ruta.path, ruta.name), ruta.name).toBe(false);
      }
    });

    it("rol ADMINISTRADOR entra a /finanzas/gastos con GASTO_VER", async () => {
      comoRolAdministrador();
      expect(await resultadoDeRuta("/finanzas/gastos", "Gastos")).toBe(true);
    });

    it("rol ADMINISTRADOR sin GASTO_VER es redirigido de /finanzas/gastos", async () => {
      comoRolAdministrador(PERMISOS_FINANZAS.ADMINISTRADOR.filter((p) => p !== "GASTO_VER"));
      expect(await resultadoDeRuta("/finanzas/gastos", "Gastos")).toBe(false);
    });

    it("cargo ADMINISTRADOR con contexto administrador entra a /finanzas/gastos", async () => {
      comoCargo("ADMINISTRADOR");
      expect(await resultadoDeRuta("/finanzas/gastos", "Gastos")).toBe(true);
    });

    it("cargo ADMINISTRADOR con contexto residente sigue redirigido de /finanzas/gastos", async () => {
      comoCargo("ADMINISTRADOR");
      auth.activeContext = "residente";
      auth.contextDashboard = "Inicio";
      await irA("/finanzas/gastos");
      expect(router.currentRoute.value.name).not.toBe("Gastos");
      expect(router.currentRoute.value.name).toBe("Inicio");
    });
  });
});
