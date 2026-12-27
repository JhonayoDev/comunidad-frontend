import { describe, it, expect, vi, afterEach } from "vitest";
import { reactive } from "vue";

const { metaPorRuta } = vi.hoisted(() => ({ metaPorRuta: {} }));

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
