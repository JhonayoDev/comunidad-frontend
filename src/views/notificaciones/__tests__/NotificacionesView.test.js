import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import PrimeVue from "primevue/config";
import NotificacionesView from "@/views/notificaciones/NotificacionesView.vue";

const mocks = vi.hoisted(() => ({ estado: {}, navegarNotificacion: vi.fn() }));

vi.mock("@/composables/useNotificaciones", async () => {
  const { ref } = await import("vue");
  const notificaciones = ref([]);
  const loading = ref(false);
  const error = ref(null);
  const hayNoLeidas = ref(false);
  const moduloNoContratado = ref(false);
  const marcarLeida = vi.fn();
  const marcarTodas = vi.fn();
  Object.assign(mocks.estado, {
    notificaciones,
    loading,
    error,
    hayNoLeidas,
    moduloNoContratado,
    marcarLeida,
    marcarTodas,
  });
  return {
    useNotificaciones: () => ({
      notificaciones,
      loading,
      error,
      hayNoLeidas,
      moduloNoContratado,
      marcarLeida,
      marcarTodas,
    }),
  };
});

vi.mock("@/composables/useNavegacionNotificacion", () => ({
  useNavegacionNotificacion: () => ({
    navegarNotificacion: mocks.navegarNotificacion,
  }),
}));

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "Inicio", component: { template: "<div />" } },
      { path: "/notificaciones", name: "Notificaciones", component: { template: "<div />" } },
      { path: "/perfil", name: "Perfil", component: { template: "<div />" } },
    ],
  });
}

let wrapper;

async function montar(notifs) {
  router = crearRouter();
  await router.push("/notificaciones");
  await router.isReady();
  mocks.estado.notificaciones.value = notifs;
  wrapper = mount(NotificacionesView, {
    global: { plugins: [PrimeVue, router] },
  });
  await flushPromises();
}

let router;

function tarjetas() {
  return wrapper.findAll(".p-card").filter((c) => c.classes().includes("cursor-pointer"));
}

beforeEach(() => {
  mocks.navegarNotificacion.mockReset().mockResolvedValue(undefined);
  mocks.estado.marcarLeida?.mockReset?.();
  mocks.estado.marcarTodas?.mockReset?.();
});

afterEach(() => {
  if (wrapper) wrapper.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

describe("NotificacionesView", () => {
  it("clic con ruta distinta navega solo con ruta y marca leída", async () => {
    await montar([
      { id: "n1", titulo: "Deuda", mensaje: "msg", leido: false, ruta: "/mis-deudas" },
    ]);

    await tarjetas()[0].trigger("click");
    await flushPromises();

    expect(mocks.estado.marcarLeida).toHaveBeenCalledTimes(1);
    expect(mocks.navegarNotificacion).toHaveBeenCalledWith({ ruta: "/mis-deudas" });
  });

  it("clic con ruta /notificaciones expande y colapsa el detalle", async () => {
    await montar([
      { id: "n1", titulo: "Aviso", mensaje: "Detalle visible", leido: false, ruta: "/notificaciones" },
    ]);

    await tarjetas()[0].trigger("click");
    await flushPromises();
    expect(wrapper.find(".border-t").exists()).toBe(true);
    expect(mocks.navegarNotificacion).not.toHaveBeenCalled();

    await tarjetas()[0].trigger("click");
    await flushPromises();
    expect(wrapper.find(".border-t").exists()).toBe(false);
  });

  it("navega igual y registra el error si marcarLeida falla", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.estado.marcarLeida.mockRejectedValueOnce(new Error("falla"));
    await montar([
      { id: "n1", titulo: "Deuda", mensaje: "msg", leido: false, ruta: "/mis-deudas" },
    ]);

    await tarjetas()[0].trigger("click");
    await flushPromises();

    expect(errorSpy).toHaveBeenCalledWith(
      "No se pudo marcar la notificación como leída:",
      expect.any(Error),
    );
    expect(mocks.navegarNotificacion).toHaveBeenCalledWith({ ruta: "/mis-deudas" });
    errorSpy.mockRestore();
  });

  it("el botón de corrección de RUT no dispara la navegación de la tarjeta", async () => {
    await montar([
      {
        id: "n1",
        titulo: "RUT",
        mensaje: "Habilitado",
        leido: false,
        tipo: "RUT_CORRECCION_HABILITADA",
        ruta: "/notificaciones",
      },
    ]);

    await tarjetas()[0].trigger("click");
    await flushPromises();
    expect(mocks.estado.marcarLeida).toHaveBeenCalledTimes(1);

    const boton = wrapper
      .findAll("button")
      .find((b) => b.text().includes("Ir a Mis datos"));
    const pushSpy = vi.spyOn(router, "push");
    await boton.trigger("click");
    await flushPromises();

    expect(mocks.navegarNotificacion).not.toHaveBeenCalled();
    expect(mocks.estado.marcarLeida).toHaveBeenCalledTimes(1);
    expect(pushSpy).toHaveBeenCalledWith({ name: "Perfil", query: { seccion: "datos" } });
  });
});
