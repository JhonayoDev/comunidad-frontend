import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import PrimeVue from "primevue/config";
import ConfirmationService from "primevue/confirmationservice";
import Select from "primevue/select";
import Dialog from "primevue/dialog";

vi.mock("@/services/archivosService", () => ({
  archivosService: {
    listar: vi.fn(),
    solicitarUrl: vi.fn(),
    confirmar: vi.fn(),
    driveUpload: vi.fn(),
    eliminar: vi.fn(),
  },
}));

import ArchivosView from "@/views/storage/ArchivosView.vue";
import { archivosService } from "@/services/archivosService";
import { useAuthStore } from "@/stores/authStore";

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

const archivo = { name: "comprobante.pdf", type: "application/pdf", size: 1234 };
let wrapper;

beforeEach(() => {
  vi.clearAllMocks();
  archivosService.listar.mockResolvedValue({ data: [] });
  archivosService.solicitarUrl.mockResolvedValue({
    data: { fileId: "file-1", uploadUrl: "https://upload.test/x", method: "PUT", proveedor: "R2" },
  });
  archivosService.confirmar.mockResolvedValue({ data: {} });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));
});

afterEach(() => {
  if (wrapper) wrapper.unmount();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.condominioActual = { id: "cid-1", nombre: "Condominio Test" };
  auth.permisos = [];
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return mount(ArchivosView, {
    attachTo: document.body,
    global: {
      plugins: [pinia, PrimeVue, ConfirmationService, [VueQueryPlugin, { queryClient: qc }]],
      stubs: { teleport: true },
      directives: { tooltip: {} },
    },
  });
}

async function abrirDialogo() {
  const boton = wrapper.findAll("button").find((b) => b.text().trim() === "Subir");
  await boton.trigger("click");
  await nextTick();
}

async function seleccionarArchivo() {
  const input = wrapper.find('input[type="file"]');
  Object.defineProperty(input.element, "files", { value: [archivo], configurable: true });
  await input.trigger("change");
}

function botonSubirDialogo() {
  return wrapper.findAll("button").filter((b) => b.text().trim() === "Subir").pop();
}

function diferido() {
  let resolve, reject;
  const promesa = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promesa, resolve, reject };
}

describe("ArchivosView", () => {
  it("aplica accept exacto solo en FINANZAS", async () => {
    wrapper = montar();
    await flushPromises();
    await abrirDialogo();

    const input = wrapper.find('input[type="file"]');
    expect(input.attributes("accept")).toBeUndefined();

    const select = wrapper.findComponent(Select);
    select.vm.$emit("update:modelValue", "FINANZAS");
    await nextTick();
    expect(wrapper.find('input[type="file"]').attributes("accept")).toBe(
      "application/pdf,image/jpeg,image/png,image/webp",
    );

    select.vm.$emit("update:modelValue", "DOCUMENTO");
    await nextTick();
    expect(wrapper.find('input[type="file"]').attributes("accept")).toBeUndefined();
  });

  it("muestra éxito cuando subirArchivo devuelve fileId", async () => {
    wrapper = montar();
    await flushPromises();
    await abrirDialogo();
    await seleccionarArchivo();
    await botonSubirDialogo().trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Archivo subido correctamente");
    expect(archivosService.confirmar).toHaveBeenCalled();
  });

  it("con la subida pendiente una segunda activación no llama al servicio otra vez", async () => {
    const pendiente = diferido();
    archivosService.confirmar.mockReturnValue(pendiente.promesa);
    wrapper = montar();
    await flushPromises();
    await abrirDialogo();
    await seleccionarArchivo();
    await botonSubirDialogo().trigger("click");
    await flushPromises();

    expect(archivosService.solicitarUrl).toHaveBeenCalledTimes(1);
    await wrapper.vm.$.setupState.handleSubir();
    await botonSubirDialogo().trigger("click");
    await flushPromises();
    expect(archivosService.solicitarUrl).toHaveBeenCalledTimes(1);

    pendiente.resolve({ data: {} });
    await flushPromises();
  });

  it("con la subida pendiente el diálogo no se cierra", async () => {
    const pendiente = diferido();
    archivosService.confirmar.mockReturnValue(pendiente.promesa);
    wrapper = montar();
    await flushPromises();
    await abrirDialogo();
    await seleccionarArchivo();
    await botonSubirDialogo().trigger("click");
    await flushPromises();

    const dialogo = wrapper.findComponent(Dialog);
    expect(dialogo.props("visible")).toBe(true);
    expect(dialogo.props("closable")).toBe(false);
    expect(dialogo.props("closeOnEscape")).toBe(false);
    expect(dialogo.props("dismissableMask")).toBe(false);
    const cancelar = wrapper.findAll("button").find((b) => b.text().trim() === "Cancelar");
    expect(cancelar.attributes("disabled")).toBeDefined();
    await cancelar.trigger("click");
    await nextTick();
    expect(dialogo.props("visible")).toBe(true);

    pendiente.resolve({ data: {} });
    await flushPromises();
  });

  it("muestra en Message el error cuando falla la subida", async () => {
    archivosService.solicitarUrl.mockRejectedValue({
      response: { status: 400, data: { code: "ARCHIVO_INVALIDO", message: "Archivo inválido" } },
    });
    wrapper = montar();
    await flushPromises();
    await abrirDialogo();
    await seleccionarArchivo();
    await botonSubirDialogo().trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Archivo inválido");
  });
});
