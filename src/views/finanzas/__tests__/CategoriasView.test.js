import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import InputText from "primevue/inputtext";
import Dialog from "primevue/dialog";
import CategoriasView from "@/views/finanzas/CategoriasView.vue";
import {
  montarVista,
  esperar,
  limpiarMontaje,
  botonTexto,
  crearDiferido,
  errorApi,
} from "./_helpers";

vi.mock("@/services/finanzasService", () => ({
  finanzasService: {
    listarCategorias: vi.fn(),
    crearCategoria: vi.fn(),
    eliminarCategoria: vi.fn(),
  },
}));

import { finanzasService } from "@/services/finanzasService";

const categoriaPropia = {
  id: "cat-1",
  nombre: "Luz",
  tipo: "EGRESO",
  descripcion: "Gasto de electricidad",
  activa: true,
  esSistema: false,
};

const categoriaSistema = {
  id: "cat-2",
  nombre: "Cuotas",
  tipo: "INGRESO",
  activa: true,
  esSistema: true,
};

let wrapper = null;

beforeEach(() => {
  vi.resetAllMocks();
  finanzasService.listarCategorias.mockResolvedValue({ data: [] });
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("CategoriasView", () => {
  it("muestra Skeleton mientras carga y luego el estado vacío", async () => {
    const diferido = crearDiferido();
    finanzasService.listarCategorias.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CategoriasView);
    expect(wrapper.findComponent(Skeleton).exists()).toBe(true);
    diferido.resolver({ data: [] });
    await esperar();
    expect(wrapper.findComponent(Skeleton).exists()).toBe(false);
    expect(wrapper.text()).toContain("No hay categorías");
  });

  it("muestra Message en error de carga", async () => {
    finanzasService.listarCategorias.mockRejectedValue(
      errorApi({ message: "Falla al listar categorías" }),
    );
    wrapper = montarVista(CategoriasView);
    await esperar();
    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("No se pudieron cargar las categorías");
    expect(wrapper.text()).toContain("Falla al listar categorías");
  });

  it("lista categorías propias con eliminar y de sistema sin eliminar", async () => {
    finanzasService.listarCategorias.mockResolvedValue({
      data: [categoriaPropia, categoriaSistema],
    });
    wrapper = montarVista(CategoriasView);
    await esperar();
    const filas = wrapper.findAll(".surface-card");
    expect(filas).toHaveLength(2);
    expect(filas[0].findAll("button")).toHaveLength(1);
    expect(filas[1].findAll("button")).toHaveLength(0);
  });

  it("crea categoría sin Idempotency-Key y deshabilita el botón en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.crearCategoria.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CategoriasView);
    await esperar();

    await botonTexto(wrapper, "Nueva categoría").trigger("click");
    await nextTick();
    const crear = botonTexto(wrapper, "Crear");
    await crear.trigger("click");

    expect(finanzasService.crearCategoria).toHaveBeenCalledTimes(1);
    expect(finanzasService.crearCategoria.mock.calls[0]).toHaveLength(2);
    expect(finanzasService.crearCategoria.mock.calls[0][1]).toMatchObject({
      nombre: "",
      tipo: "EGRESO",
    });
    expect(crear.attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarCategorias.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("muestra error y campo inválido al fallar crear categoría", async () => {
    finanzasService.crearCategoria.mockRejectedValue(
      errorApi({
        message: "Categoría inválida",
        fields: [{ field: "nombre", message: "Nombre obligatorio" }],
      }),
    );
    wrapper = montarVista(CategoriasView);
    await esperar();

    await botonTexto(wrapper, "Nueva categoría").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Categoría inválida");
    expect(wrapper.text()).toContain("Nombre obligatorio");
    expect(wrapper.findComponent(InputText).props("invalid")).toBe(true);
    expect(finanzasService.crearCategoria.mock.calls[0]).toHaveLength(2);
  });

  it("elimina categoría sin Idempotency-Key y deshabilita el botón en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.listarCategorias.mockResolvedValue({
      data: [categoriaPropia],
    });
    finanzasService.eliminarCategoria.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CategoriasView);
    await esperar();

    const fila = wrapper.find(".surface-card");
    await fila.find("button").trigger("click");
    await nextTick();
    expect(wrapper.text()).toContain('¿Eliminar categoría "Luz"?');

    await botonTexto(wrapper, "Eliminar").trigger("click");
    await nextTick();

    expect(finanzasService.eliminarCategoria).toHaveBeenCalledTimes(1);
    expect(finanzasService.eliminarCategoria.mock.calls[0]).toEqual([
      "cid-test",
      "cat-1",
    ]);
    expect(fila.find("button").attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarCategorias.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("muestra error al fallar eliminar categoría", async () => {
    finanzasService.listarCategorias.mockResolvedValue({
      data: [categoriaPropia],
    });
    finanzasService.eliminarCategoria.mockRejectedValue(
      errorApi({ status: 409, message: "Categoría en uso" }),
    );
    wrapper = montarVista(CategoriasView);
    await esperar();

    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Eliminar").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Categoría en uso");
    expect(finanzasService.eliminarCategoria.mock.calls[0]).toHaveLength(2);
  });

  it("crear categoría: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    const diferido = crearDiferido();
    finanzasService.crearCategoria.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CategoriasView);
    await esperar();

    await botonTexto(wrapper, "Nueva categoría").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    const dialogo = wrapper.findComponent(Dialog);
    expect(dialogo.props("visible")).toBe(true);
    expect(dialogo.props("closable")).toBe(false);
    expect(dialogo.props("closeOnEscape")).toBe(false);
    expect(dialogo.props("dismissableMask")).toBe(false);
    const cancelar = botonTexto(wrapper, "Cancelar");
    expect(cancelar.attributes("disabled")).toBeDefined();
    await cancelar.trigger("click");
    await nextTick();
    expect(dialogo.props("visible")).toBe(true);

    await wrapper.findComponent(CategoriasView).vm.$.setupState.crearCategoria();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();
    expect(finanzasService.crearCategoria).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("crear categoría: tras fallo, cerrar y reabrir conserva el contenido y permite reintentar", async () => {
    finanzasService.crearCategoria
      .mockRejectedValueOnce(errorApi({ message: "Categoría inválida" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(CategoriasView);
    await esperar();

    await botonTexto(wrapper, "Nueva categoría").trigger("click");
    await nextTick();
    await wrapper.findComponent(InputText).setValue("Luz");
    await nextTick();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Nueva categoría").trigger("click");
    await nextTick();
    expect(wrapper.findComponent(InputText).props("modelValue")).toBe("Luz");
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    expect(finanzasService.crearCategoria).toHaveBeenCalledTimes(2);
    expect(finanzasService.crearCategoria.mock.calls[1][1]).toMatchObject({ nombre: "Luz" });
  });
});
