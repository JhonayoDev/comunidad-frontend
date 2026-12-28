import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import PrimeVue from "primevue/config";
import NotificacionPopover from "@/components/layout/NotificacionPopover.vue";

const mocks = vi.hoisted(() => ({
  estado: {},
  hide: vi.fn(),
  navegarNotificacion: vi.fn(),
}));

vi.mock("@/composables/useNotificationBadge", async () => {
  const { ref } = await import("vue");
  const syncNotificaciones = ref([]);
  const syncLoading = ref(false);
  const notifCount = ref(2);
  const refreshSync = vi.fn();
  const moduloNoContratado = ref(false);
  Object.assign(mocks.estado, { syncNotificaciones, syncLoading });
  return {
    useNotificationBadge: () => ({
      notifCount,
      syncNotificaciones,
      syncLoading,
      refreshSync,
      moduloNoContratado,
    }),
  };
});

vi.mock("@/composables/useNavegacionNotificacion", () => ({
  useNavegacionNotificacion: () => ({
    navegarNotificacion: mocks.navegarNotificacion,
  }),
}));

const PopoverStub = defineComponent({
  name: "Popover",
  setup(_, { slots, expose }) {
    expose({
      hide: mocks.hide,
      toggle: vi.fn(),
    });
    return () => h("div", { class: "popover-stub" }, slots.default?.());
  },
});

let wrapper;

async function montar(notifs) {
  mocks.estado.syncNotificaciones.value = notifs;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });
  await router.push("/");
  await router.isReady();
  wrapper = mount(NotificacionPopover, {
    global: {
      plugins: [PrimeVue, router],
      stubs: { Popover: PopoverStub },
    },
  });
  await flushPromises();
}

function items() {
  return wrapper.findAll(".cursor-pointer");
}

beforeEach(() => {
  mocks.hide.mockReset();
  mocks.navegarNotificacion.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  if (wrapper) wrapper.unmount();
  wrapper = null;
});

describe("NotificacionPopover", () => {
  it("clic en notificación oculta el popover y navega solo con ruta", async () => {
    await montar([
      {
        id: "n1",
        titulo: "Deuda",
        mensaje: "Tienes una deuda",
        tipo: "DEUDA_VENCIDA",
        fechaCreacion: new Date().toISOString(),
        ruta: "/mis-deudas",
      },
    ]);

    await items()[0].trigger("click");
    await flushPromises();

    expect(mocks.hide).toHaveBeenCalledTimes(1);
    expect(mocks.navegarNotificacion).toHaveBeenCalledWith({ ruta: "/mis-deudas" });
  });

  it("ítem /notificaciones navega al inbox", async () => {
    await montar([
      {
        id: "n2",
        titulo: "Aviso",
        mensaje: "Detalle",
        tipo: "ANUNCIO_GENERAL_PUBLICADO",
        fechaCreacion: new Date().toISOString(),
        ruta: "/notificaciones",
      },
    ]);

    await items()[0].trigger("click");
    await flushPromises();

    expect(mocks.hide).toHaveBeenCalledTimes(1);
    expect(mocks.navegarNotificacion).toHaveBeenCalledWith({ ruta: "/notificaciones" });
  });
});
