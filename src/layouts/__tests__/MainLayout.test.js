import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";

const mocks = vi.hoisted(() => ({
  auth: {
    condominioActualId: "c1",
    permisos: [],
    user: { roles: ["RESIDENTE"] },
    condominioActualAccesoOperativo: true,
    condominioActualRol: "RESIDENTE",
    activeContext: "residente",
    condominioActualRolContextual: null,
    condominioActualRolesContextuales: [],
    condominioActualCargo: null,
    condominioActualCargos: [],
    seleccionarCondominio: vi.fn(),
  },
}));

vi.mock("@/components/layout/AppHeader.vue", () => ({
  default: { template: "<div />" },
}));
vi.mock("@/components/layout/AppFooter.vue", () => ({
  default: { template: "<div />" },
}));
vi.mock("@/components/layout/BottomNavigation.vue", () => ({
  default: { template: "<div />" },
}));
vi.mock("@/components/NotificationBanner.vue", () => ({
  default: { template: "<div />" },
}));
vi.mock("@/components/suscripcion/AvisoSuscripcion.vue", () => ({
  default: { template: "<div />" },
}));
vi.mock("@/components/suscripcion/SuscripcionSuspendida.vue", () => ({
  default: { template: "<div />" },
}));
vi.mock("@/composables/usePwaStandalone", async () => {
  const { ref } = await import("vue");
  return { usePwaStandalone: () => ({ mostrar: ref(false) }) };
});
vi.mock("@/composables/useEstadoSuscripcion", async () => {
  const { ref } = await import("vue");
  return {
    useEstadoSuscripcion: () => ({
      avisoPrincipal: ref(null),
      estado: ref("ACTIVO"),
      suspendido: ref(false),
      habilitado: ref(false),
      recargar: vi.fn(),
    }),
  };
});
vi.mock("@/services/notificacionesStreamService", () => ({
  iniciarStreamNotificaciones: vi.fn(),
  detenerStreamNotificaciones: vi.fn(),
}));
vi.mock("@/composables/useNotificacionesTiempoReal", () => ({
  useNotificacionesTiempoReal: vi.fn(),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => mocks.auth,
}));

import MainLayout from "@/layouts/MainLayout.vue";
import {
  CLAVE_NAVEGACION_PENDIENTE,
  capturarNavegacionPendiente,
} from "@/utils/navegacionNotificaciones";

const Pagina = { template: "<div />" };
const UUID = "47f29720-c745-4221-9928-453dad96149f";

let wrapper;

function crearRouter({ redirigirLogin = false, guardLogin = false } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/",
        redirect: redirigirLogin ? "/login" : "/dashboard",
      },
      { path: "/login", name: "Login", component: Pagina },
      { path: "/dashboard", name: "Dashboard", component: Pagina },
      { path: "/notificaciones", name: "Notificaciones", component: Pagina },
      {
        path: "/mis-encomiendas",
        name: "MisEncomiendas",
        component: Pagina,
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "/mis-autorizaciones",
        name: "MisAutorizaciones",
        component: Pagina,
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "/mis-solicitudes",
        name: "MisSolicitudes",
        component: Pagina,
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "/mis-deudas",
        name: "MisDeudas",
        component: Pagina,
        meta: { roles: ["RESIDENTE"] },
      },
    ],
  });
  if (guardLogin) {
    router.beforeEach((to) => {
      if (to.name === "Login") return { name: "Dashboard" };
    });
  }
  return router;
}

function montar(router) {
  wrapper = mount(MainLayout, {
    global: {
      plugins: [router],
      stubs: { RouterView: true },
    },
  });
}

beforeEach(() => {
  sessionStorage.clear();
  mocks.auth.condominioActualId = "c1";
  mocks.auth.seleccionarCondominio = vi.fn(async (id) => {
    mocks.auth.condominioActualId = id;
    return true;
  });
});

afterEach(() => {
  if (wrapper) wrapper.unmount();
  wrapper = null;
  vi.restoreAllMocks();
});

describe("MainLayout navegación por notificaciones", () => {
  it("evento Briku:navegar navega con ruta y condominioId sin usar /condominios/", async () => {
    const router = crearRouter();
    await router.push("/dashboard");
    await router.isReady();
    const pushSpy = vi.spyOn(router, "push");
    montar(router);
    await flushPromises();

    window.dispatchEvent(
      new CustomEvent("Briku:navegar", {
        detail: { ruta: "/mis-deudas", condominioId: "c2", notificacionId: "n1" },
      }),
    );
    await flushPromises();

    expect(mocks.auth.seleccionarCondominio).toHaveBeenCalledWith("c2");
    expect(router.currentRoute.value.path).toBe("/mis-deudas");
    expect(pushSpy).toHaveBeenCalledWith("/mis-deudas");
    for (const [arg] of pushSpy.mock.calls) {
      expect(JSON.stringify(arg)).not.toContain("/condominios/");
    }
  });

  it("con una entrada pendiente navega una sola vez por montaje", async () => {
    capturarNavegacionPendiente(
      { search: "?notifRuta=%2Fmis-deudas", pathname: "/", hash: "" },
      sessionStorage,
      () => Date.now(),
      { replaceState: vi.fn() },
    );
    const router = crearRouter();
    await router.push("/dashboard");
    await router.isReady();
    const pushSpy = vi.spyOn(router, "push");
    montar(router);
    await flushPromises();
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/mis-deudas");
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(pushSpy).toHaveBeenCalledWith("/mis-deudas");
    expect(sessionStorage.getItem(CLAVE_NAVEGACION_PENDIENTE)).toBeNull();

    await flushPromises();
    expect(pushSpy).toHaveBeenCalledTimes(1);
  });

  it("cold start: la captura sobrevive a la redirección / → login → dashboard y MainLayout navega", async () => {
    const historyFake = { replaceState: vi.fn() };
    const locationFake = {
      search: `?notifRuta=%2Fmis-deudas&notifCondominioId=${UUID}&otro=1`,
      pathname: "/",
      hash: "",
    };
    capturarNavegacionPendiente(
      locationFake,
      sessionStorage,
      () => Date.now(),
      historyFake,
    );
    expect(historyFake.replaceState).toHaveBeenCalledWith(null, "", "/?otro=1");

    const router = crearRouter({ redirigirLogin: true, guardLogin: true });
    await router.push(
      `/?notifRuta=%2Fmis-deudas&notifCondominioId=${UUID}&otro=1`,
    );
    await router.isReady();

    expect(router.currentRoute.value.name).toBe("Dashboard");
    expect(router.currentRoute.value.query.notifRuta).toBeUndefined();

    const pushSpy = vi.spyOn(router, "push");
    montar(router);
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/mis-deudas");
    expect(pushSpy).toHaveBeenCalledWith("/mis-deudas");
    expect(mocks.auth.seleccionarCondominio).toHaveBeenCalledWith(UUID);
    for (const [arg] of pushSpy.mock.calls) {
      expect(JSON.stringify(arg)).not.toContain("/condominios/");
    }
  });
});
