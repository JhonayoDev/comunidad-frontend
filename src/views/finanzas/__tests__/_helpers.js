import { mount, flushPromises } from "@vue/test-utils";
import { h, nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import PrimeVue from "primevue/config";
import ToastService from "primevue/toastservice";
import ConfirmationService from "primevue/confirmationservice";
import Toast from "primevue/toast";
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

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });
}

export function montarVista(componente, opciones = {}) {
  const {
    condominioId = "cid-test",
    permisos = [],
    props = {},
    mocks = {},
    stubs = {},
  } = opciones;
  const pinia = createPinia();
  setActivePinia(pinia);
  const auth = useAuthStore();
  auth.condominioActual = { id: condominioId, nombre: "Condominio Test" };
  auth.permisos = permisos;
  const router = crearRouter();
  return mount(
    { render: () => h("div", [h(componente, props), h(Toast)]) },
    {
      attachTo: document.body,
      global: {
        plugins: [pinia, PrimeVue, ToastService, ConfirmationService, router],
        mocks,
        stubs: { teleport: true, ...stubs },
      },
    },
  );
}

export async function esperar() {
  await flushPromises();
  await nextTick();
}

export function limpiarMontaje(wrapper) {
  if (wrapper) wrapper.unmount();
  document.body.innerHTML = "";
  localStorage.clear();
  vi.clearAllMocks();
}

export function botonTexto(wrapper, texto) {
  return wrapper
    .findAll("button")
    .find((b) => b.text().trim() === texto);
}

export function crearDiferido() {
  let resolver;
  let rechazar;
  const promesa = new Promise((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

export function errorApi({
  status = 400,
  code = "VALIDACION",
  message = "Datos inválidos",
  fields = [],
  requestId = "req-test",
} = {}) {
  return {
    response: {
      status,
      data: { code, message, fields, requestId },
    },
  };
}

export function pagina(content = []) {
  return {
    data: {
      content,
      page: 0,
      size: 20,
      totalPages: content.length ? 1 : 0,
      totalElements: content.length,
      first: true,
      last: true,
    },
  };
}
