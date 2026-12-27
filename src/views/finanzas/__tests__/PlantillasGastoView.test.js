import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import Dialog from "primevue/dialog";
import InputText from "primevue/inputtext";
import MoneyInput from "@/components/finanzas/MoneyInput.vue";
import MoneyText from "@/components/finanzas/MoneyText.vue";
import PlantillasGastoView from "@/views/finanzas/PlantillasGastoView.vue";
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
    listarPlantillas: vi.fn(),
    listarCategorias: vi.fn(),
    listarCuentas: vi.fn(),
    crearPlantilla: vi.fn(),
    actualizarPlantilla: vi.fn(),
    eliminarPlantilla: vi.fn(),
  },
}));

import { finanzasService } from "@/services/finanzasService";

const plantilla = {
  id: "p-1",
  nombre: "Luz mensual",
  categoriaId: "cat-1",
  categoriaNombre: "Servicios",
  cuentaOrigenId: "cta-1",
  cuentaOrigenNombre: "Caja Chica",
  descripcionBase: "Pago mensual",
  montoSugerido: 12345,
  proveedorTexto: "Enel",
  activa: true,
};

let wrapper = null;

function configurarBase() {
  finanzasService.listarPlantillas.mockResolvedValue({ data: [] });
  finanzasService.listarCategorias.mockResolvedValue({ data: [] });
  finanzasService.listarCuentas.mockResolvedValue({ data: [] });
}

beforeEach(() => {
  vi.resetAllMocks();
  configurarBase();
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("PlantillasGastoView", () => {
  it("muestra Skeleton mientras carga y luego el estado vacío", async () => {
    const diferido = crearDiferido();
    finanzasService.listarPlantillas.mockReturnValue(diferido.promesa);
    wrapper = montarVista(PlantillasGastoView);
    expect(wrapper.findComponent(Skeleton).exists()).toBe(true);
    diferido.resolver({ data: [] });
    await esperar();
    expect(wrapper.findComponent(Skeleton).exists()).toBe(false);
    expect(wrapper.text()).toContain("No hay plantillas registradas");
  });

  it("muestra Message en error de carga", async () => {
    finanzasService.listarPlantillas.mockRejectedValue(
      errorApi({ message: "Falla al listar plantillas" }),
    );
    wrapper = montarVista(PlantillasGastoView);
    await esperar();
    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("No se pudieron cargar las plantillas");
    expect(wrapper.text()).toContain("Falla al listar plantillas");
  });

  it("muestra montoSugerido con MoneyText", async () => {
    finanzasService.listarPlantillas.mockResolvedValue({ data: [plantilla] });
    wrapper = montarVista(PlantillasGastoView);
    await esperar();
    expect(wrapper.findAllComponents(MoneyText)).toHaveLength(1);
    expect(wrapper.text()).toContain("$12.345");
  });

  it("usa MoneyInput en el formulario con el montoSugerido al editar", async () => {
    finanzasService.listarPlantillas.mockResolvedValue({ data: [plantilla] });
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    await botonTexto(wrapper, "Nueva plantilla").trigger("click");
    await nextTick();
    expect(wrapper.findComponent(MoneyInput).exists()).toBe(true);
    expect(wrapper.findComponent(MoneyInput).props("modelValue")).toBe(null);

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await nextTick();
    await wrapper.find(".surface-card").findAll("button")[0].trigger("click");
    await nextTick();
    expect(wrapper.findComponent(MoneyInput).props("modelValue")).toBe(12345);
  });

  it("guarda plantilla sin Idempotency-Key y deshabilita el botón en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.crearPlantilla.mockReturnValue(diferido.promesa);
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    await botonTexto(wrapper, "Nueva plantilla").trigger("click");
    await nextTick();
    const guardar = botonTexto(wrapper, "Guardar");
    await guardar.trigger("click");

    expect(finanzasService.crearPlantilla).toHaveBeenCalledTimes(1);
    expect(finanzasService.crearPlantilla.mock.calls[0]).toHaveLength(2);
    expect(finanzasService.crearPlantilla.mock.calls[0][1]).toMatchObject({
      nombre: "",
      montoSugerido: null,
    });
    expect(guardar.attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarPlantillas.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("muestra error y campo inválido al fallar guardar plantilla", async () => {
    finanzasService.crearPlantilla.mockRejectedValue(
      errorApi({
        message: "Plantilla inválida",
        fields: [{ field: "montoSugerido", message: "Monto inválido" }],
      }),
    );
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    await botonTexto(wrapper, "Nueva plantilla").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Plantilla inválida");
    expect(wrapper.text()).toContain("Monto inválido");
    expect(wrapper.findComponent(MoneyInput).props("invalid")).toBe(true);
    expect(finanzasService.crearPlantilla.mock.calls[0]).toHaveLength(2);
  });

  it("elimina plantilla sin Idempotency-Key y deshabilita el botón en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.listarPlantillas.mockResolvedValue({ data: [plantilla] });
    finanzasService.eliminarPlantilla.mockReturnValue(diferido.promesa);
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    const fila = wrapper.find(".surface-card");
    await fila.findAll("button")[1].trigger("click");
    await nextTick();
    expect(wrapper.text()).toContain('¿Eliminar la plantilla "Luz mensual"?');

    await botonTexto(wrapper, "Eliminar").trigger("click");
    await nextTick();

    expect(finanzasService.eliminarPlantilla).toHaveBeenCalledTimes(1);
    expect(finanzasService.eliminarPlantilla.mock.calls[0]).toEqual([
      "cid-test",
      "p-1",
    ]);
    expect(fila.findAll("button")[1].attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarPlantillas.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("muestra error al fallar eliminar plantilla", async () => {
    finanzasService.listarPlantillas.mockResolvedValue({ data: [plantilla] });
    finanzasService.eliminarPlantilla.mockRejectedValue(
      errorApi({ status: 409, message: "Plantilla en uso" }),
    );
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    await wrapper.find(".surface-card").findAll("button")[1].trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Eliminar").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Plantilla en uso");
    expect(finanzasService.eliminarPlantilla.mock.calls[0]).toHaveLength(2);
  });

  it("guardar plantilla: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    const diferido = crearDiferido();
    finanzasService.crearPlantilla.mockReturnValue(diferido.promesa);
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    await botonTexto(wrapper, "Nueva plantilla").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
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

    await wrapper.findComponent(PlantillasGastoView).vm.$.setupState.guardar();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    expect(finanzasService.crearPlantilla).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("guardar plantilla: tras fallo, cerrar y reabrir conserva el contenido y permite reintentar", async () => {
    finanzasService.crearPlantilla
      .mockRejectedValueOnce(errorApi({ message: "Plantilla inválida" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(PlantillasGastoView);
    await esperar();

    await botonTexto(wrapper, "Nueva plantilla").trigger("click");
    await nextTick();
    await wrapper.findComponent(InputText).setValue("Luz mensual");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Nueva plantilla").trigger("click");
    await nextTick();
    expect(wrapper.findComponent(InputText).props("modelValue")).toBe("Luz mensual");
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(finanzasService.crearPlantilla).toHaveBeenCalledTimes(2);
    expect(finanzasService.crearPlantilla.mock.calls[1][1]).toMatchObject({ nombre: "Luz mensual" });
  });
});
