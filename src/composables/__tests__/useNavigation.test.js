import { describe, it, expect, vi, afterEach } from "vitest";
import { reactive } from "vue";

const { metaPorRuta } = vi.hoisted(() => ({ metaPorRuta: {} }));

const METAS_FINANZAS = {
  FinanzasDashboard: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "DASHBOARD_TESORERO",
  },
  Gastos: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "GASTO_VER",
  },
  Cuentas: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "CUENTA_VER",
  },
  GastosComunes: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "FINANZA_VER",
  },
  CargosAdicionales: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "CARGO_ADICIONAL_VER",
  },
  Ledger: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "LEDGER_VER",
  },
  Pagos: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "PAGO_RESIDENTE_VER",
  },
  PlantillasGasto: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "PLANTILLA_GASTO_VER",
  },
  Categorias: {
    roles: ["ADMINISTRADOR"],
    cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"],
    permiso: "CATEGORIA_VER",
  },
};

const RUTAS_FINANZAS = Object.keys(METAS_FINANZAS);
const PERMISOS_FINANZAS = Object.values(METAS_FINANZAS).map((m) => m.permiso);

function instalarMetasFinanzas() {
  Object.assign(metaPorRuta, METAS_FINANZAS);
}

const auth = reactive({
  user: { roles: ["RESIDENTE"] },
  permisos: [],
  condominioActualRol: "ADMINISTRADOR",
  condominioActualRolContextual: "ADMINISTRADOR",
  condominioActualCargo: "ADMINISTRADOR",
  condominioActualCargos: ["ADMINISTRADOR", "CONSERJE"],
  condominioActualRolesContextuales: ["ADMINISTRADOR", "GUARDIA"],
  activeContext: "guardia",
  contextos: [
    { key: "residente", label: "Residente" },
    { key: "administrador", label: "Administrador" },
    { key: "guardia", label: "Conserje" },
  ],
  esParticipacionResidencial: true,
});

vi.mock("vue-router", () => ({
  useRouter: () => ({
    resolve: (r) => ({ path: `/${r.name}`, meta: metaPorRuta[r.name] || {} }),
    push: vi.fn(),
  }),
  useRoute: () => ({ name: "Inicio", path: "/inicio" }),
}));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => auth,
}));

import {
  RUTAS_COMPARTIDAS,
  contextosDeRuta,
  useNavigation,
} from "@/composables/useNavigation";

describe("contextosDeRuta", () => {
  it("ubica las rutas de residente en el contexto residente", () => {
    expect(contextosDeRuta("Inicio")).toContain("residente");
    expect(contextosDeRuta("MiUnidad")).toContain("residente");
    expect(contextosDeRuta("MisSolicitudes")).toContain("residente");
  });

  it("ubica el dashboard administrativo en los cargos del comité", () => {
    const contextos = contextosDeRuta("Dashboard");
    expect(contextos).toContain("administrador");
    expect(contextos).toContain("presidente");
    expect(contextos).toContain("tesorero");
    expect(contextos).toContain("secretario");
  });

  it("separa los módulos de administración de los de residente", () => {
    const personas = contextosDeRuta("Personas");
    expect(personas).not.toContain("residente");
    expect(personas).toContain("administrador");
    expect(contextosDeRuta("MisDeudas")).toEqual(["residente"]);
  });

  it("ubica los portales de staff", () => {
    expect(contextosDeRuta("TrabajadorDashboard")).toEqual(["trabajador"]);
    expect(contextosDeRuta("ProveedorDashboard")).toEqual(["proveedor"]);
  });

  it("ubica el portal del cargo guardia/conserje", () => {
    expect(contextosDeRuta("GuardiaDashboard")).toEqual(["guardia"]);
    expect(contextosDeRuta("Porton")).toContain("guardia");
    expect(contextosDeRuta("Encomiendas")).toContain("guardia");
    expect(contextosDeRuta("Bitacora")).toContain("guardia");
    expect(contextosDeRuta("Autorizaciones")).toContain("guardia");
    expect(contextosDeRuta("ChecklistTemplates")).toContain("guardia");
    expect(contextosDeRuta("Inicio")).not.toContain("guardia");
  });

  it("deja sin contexto las rutas auxiliares fuera del menú", () => {
    expect(contextosDeRuta("BusquedaDetalle")).toEqual([]);
    expect(contextosDeRuta("RegistrarVisita")).toEqual([]);
    expect(contextosDeRuta(undefined)).toEqual([]);
  });
});

describe("RUTAS_COMPARTIDAS", () => {
  it("mantiene header y comunicaciones accesibles en todo contexto", () => {
    expect([...RUTAS_COMPARTIDAS].sort()).toEqual(
      ["Menu", "MisPermisos", "Notificaciones", "Perfil"].sort(),
    );
  });
});

describe("navItems con varios cargos", () => {
  it("sigue el espacio operativo activo aunque el rol base sea ADMINISTRADOR", () => {
    auth.activeContext = "guardia";
    const { navItems } = useNavigation();

    expect(navItems.value[0].routeName).toBe("GuardiaDashboard");
  });

  it("mantiene el menú administrativo en el espacio administrador", () => {
    auth.activeContext = "administrador";
    const { navItems } = useNavigation();

    expect(navItems.value[0].routeName).toBe("Dashboard");
  });
});

describe("puedeAcceder con meta.permiso y meta.permisos", () => {
  afterEach(() => {
    auth.permisos = [];
    auth.activeContext = "administrador";
    for (const k of Object.keys(metaPorRuta)) delete metaPorRuta[k];
  });

  it("oculta una ruta con meta.permiso si falta el permiso y la muestra si está", () => {
    metaPorRuta.Finanzas = { permiso: "FINANZA_VER" };
    auth.permisos = ["FINANZA_VER"];
    const { puedeAcceder } = useNavigation();

    expect(puedeAcceder("Finanzas")).toBe(true);
    auth.permisos = ["OTRO"];
    expect(puedeAcceder("Finanzas")).toBe(false);
  });

  it("soporta auth.permisos ausente como sin permisos", () => {
    metaPorRuta.Finanzas = { permiso: "FINANZA_VER" };
    auth.permisos = undefined;
    const { puedeAcceder } = useNavigation();

    expect(puedeAcceder("Finanzas")).toBe(false);
    metaPorRuta.Finanzas = { permisos: ["FINANZA_VER"] };
    expect(puedeAcceder("Finanzas")).toBe(false);
  });

  it("evalúa meta.permisos como OR", () => {
    metaPorRuta.Finanzas = { permisos: ["A", "B"] };
    auth.permisos = ["B"];
    const { puedeAcceder } = useNavigation();

    expect(puedeAcceder("Finanzas")).toBe(true);
    auth.permisos = ["C"];
    expect(puedeAcceder("Finanzas")).toBe(false);
  });

  it("exige permiso AND (cargo OR rol) cuando la ruta declara roles/cargos", () => {
    metaPorRuta.Finanzas = {
      permiso: "FINANZA_VER",
      roles: ["ADMINISTRADOR"],
      cargos: ["ADMINISTRADOR"],
    };
    const { puedeAcceder } = useNavigation();

    // Permiso faltante deniega aunque el rol coincida
    auth.permisos = [];
    expect(puedeAcceder("Finanzas")).toBe(false);

    // Permiso presente pero sin rol/cargo coincidente deniega
    metaPorRuta.Finanzas = {
      permiso: "FINANZA_VER",
      roles: ["SUPER_ADMIN"],
      cargos: ["JARDINERO"],
    };
    auth.permisos = ["FINANZA_VER"];
    expect(puedeAcceder("Finanzas")).toBe(false);

    // Ambos presentes permite
    metaPorRuta.Finanzas = {
      permiso: "FINANZA_VER",
      roles: ["ADMINISTRADOR"],
    };
    expect(puedeAcceder("Finanzas")).toBe(true);
  });
});

describe("menú financiero de ADMINISTRADOR, PRESIDENTE y TESORERO", () => {
  function comoRolAdministrador(permisos) {
    auth.user = { roles: ["ADMINISTRADOR"] };
    auth.condominioActualRol = "ADMINISTRADOR";
    auth.condominioActualCargo = null;
    auth.condominioActualCargos = [];
    auth.activeContext = "administrador";
    auth.permisos = permisos;
  }

  function comoCargo(cargo, permisos) {
    auth.user = { roles: ["RESIDENTE"] };
    auth.condominioActualRol = "RESIDENTE";
    auth.condominioActualCargo = cargo;
    auth.condominioActualCargos = [cargo];
    auth.activeContext = cargo.toLowerCase();
    auth.permisos = permisos;
  }

  function financeRouteNames(items) {
    return items.map((i) => i.routeName).filter((r) => RUTAS_FINANZAS.includes(r));
  }

  afterEach(() => {
    auth.user = { roles: ["RESIDENTE"] };
    auth.condominioActualRol = "ADMINISTRADOR";
    auth.condominioActualCargo = "ADMINISTRADOR";
    auth.condominioActualCargos = ["ADMINISTRADOR", "CONSERJE"];
    auth.activeContext = "administrador";
    auth.permisos = [];
    for (const k of Object.keys(metaPorRuta)) delete metaPorRuta[k];
  });

  it("contextosDeRuta incluye administrador y no residente para las 9 rutas", () => {
    for (const ruta of RUTAS_FINANZAS) {
      const contextos = contextosDeRuta(ruta);
      expect(contextos, ruta).toContain("administrador");
      expect(contextos, ruta).not.toContain("residente");
      expect(contextos, ruta).toContain("presidente");
      expect(contextos, ruta).toContain("tesorero");
    }
  });

  it("ADMINISTRADOR muestra las 9 entradas financieras cuando tiene los permisos", () => {
    instalarMetasFinanzas();
    comoRolAdministrador([...PERMISOS_FINANZAS]);
    const { navItems, groupedNavItems } = useNavigation();

    expect(financeRouteNames(navItems.value).sort()).toEqual([...RUTAS_FINANZAS].sort());
    expect(
      financeRouteNames(groupedNavItems.value.flatMap((g) => g.items)).sort(),
    ).toEqual([...RUTAS_FINANZAS].sort());
  });

  it.each(
    Object.entries(METAS_FINANZAS).map(([ruta, meta]) => [ruta, meta.permiso]),
  )("ADMINISTRADOR oculta la ruta %s sin el permiso %s", (ruta, permiso) => {
    instalarMetasFinanzas();
    comoRolAdministrador(PERMISOS_FINANZAS.filter((p) => p !== permiso));
    const { navItems } = useNavigation();

    expect(financeRouteNames(navItems.value)).not.toContain(ruta);
    if (permiso === "DASHBOARD_TESORERO") {
      expect(navItems.value.map((i) => i.label)).not.toContain("D. Financiero");
    }
  });

  it("ADMINISTRADOR es reactivo: sin permisos no ve finanzas y al cargarlos sí", () => {
    instalarMetasFinanzas();
    comoRolAdministrador([]);
    const { navItems } = useNavigation();

    expect(financeRouteNames(navItems.value)).toEqual([]);

    auth.permisos = [...PERMISOS_FINANZAS];
    expect(financeRouteNames(navItems.value).sort()).toEqual([...RUTAS_FINANZAS].sort());
  });

  it("PRESIDENTE conserva sus 9 entradas financieras con permisos reales", () => {
    instalarMetasFinanzas();
    comoCargo("PRESIDENTE", [...PERMISOS_FINANZAS]);
    const { navItems } = useNavigation();

    expect(financeRouteNames(navItems.value).sort()).toEqual([...RUTAS_FINANZAS].sort());
  });

  it("TESORERO conserva sus 9 entradas financieras con permisos reales", () => {
    instalarMetasFinanzas();
    comoCargo("TESORERO", [...PERMISOS_FINANZAS]);
    const { navItems } = useNavigation();

    expect(financeRouteNames(navItems.value).sort()).toEqual([...RUTAS_FINANZAS].sort());
  });
});
