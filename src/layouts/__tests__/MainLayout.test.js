import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";

const mocks = vi.hoisted(() => ({
  route: { name: "Inicio", path: "/", query: {}, hash: "" },
  replace: vi.fn().mockResolvedValue(undefined),
  push: vi.fn().mockResolvedValue(undefined),
  navegarNotificacion: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({
    replace: mocks.replace,
    push: mocks.push,
  }),
  useRoute: () => mocks.route,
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
  useAuthStore: () => ({
    condominioActualId: "c1",
    permisos: [],
    condominioActualAccesoOperativo: true,
  }),
}));
vi.mock("@/composables/useNavegacionNotificacion", () => ({
  useNavegacionNotificacion: () => ({
    navegarNotificacion: mocks.navegarNotificacion,
  }),
}));

import MainLayout from "@/layouts/MainLayout.vue";

let wrapper;

function montar() {
  wrapper = mount(MainLayout, {
    global: {
      stubs: {
        RouterView: true,
      },
    },
  });
}

beforeEach(() => {
  mocks.route.name = "Inicio";
  mocks.route.path = "/";
  mocks.route.query = {};
  mocks.replace.mockReset().mockResolvedValue(undefined);
  mocks.push.mockReset().mockResolvedValue(undefined);
  mocks.navegarNotificacion.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  if (wrapper) wrapper.unmount();
  wrapper = null;
});

describe("MainLayout navegación por notificaciones", () => {
  it("evento Briku:navegar pasa ruta y condominioId al helper sin usar /condominios/", async () => {
    montar();
    await flushPromises();

    window.dispatchEvent(
      new CustomEvent("Briku:navegar", {
        detail: { ruta: "/mis-deudas", condominioId: "c2", notificacionId: "n1" },
      }),
    );
    await flushPromises();

    expect(mocks.navegarNotificacion).toHaveBeenCalledWith({
      ruta: "/mis-deudas",
      condominioId: "c2",
    });
    expect(mocks.push).not.toHaveBeenCalled();
    for (const [arg] of mocks.push.mock.calls) {
      expect(JSON.stringify(arg)).not.toContain("/condominios/");
    }
  });

  it("procesa notifRuta/notifCondominioId al montar y limpia los query params", async () => {
    mocks.route.path = "/";
    mocks.route.query = {
      notifRuta: "/mis-deudas",
      notifCondominioId: "c2",
      otro: "1",
    };

    montar();
    await flushPromises();

    expect(mocks.navegarNotificacion).toHaveBeenCalledWith({
      ruta: "/mis-deudas",
      condominioId: "c2",
    });
    expect(mocks.replace).toHaveBeenCalledWith({
      path: "/",
      query: { otro: "1" },
    });
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
