import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Card from "primevue/card";
import Message from "primevue/message";
import Dialog from "primevue/dialog";
import GastosComunesView from "@/views/finanzas/GastosComunesView.vue";
import MoneyInput from "@/components/finanzas/MoneyInput.vue";
import { finanzasService } from "@/services/finanzasService";
import { formatearCLP } from "@/utils/moneda";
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
    listarGastosComunes: vi.fn(),
    obtenerGastoComun: vi.fn(),
    crearGastoComun: vi.fn(),
  },
}));

const periodo = {
  id: "p1",
  periodo: "2026-12",
  estado: "ABIERTO",
  fechaVencimiento: "2027-01-10",
  montoEsperado: 100000,
  montoRecaudado: 75000,
  unidadesPagadas: 3,
  totalUnidades: 4,
  porcentajePagado: 75,
};

let wrapper;

beforeEach(() => {
  finanzasService.listarGastosComunes.mockReset();
  finanzasService.obtenerGastoComun.mockReset();
  finanzasService.crearGastoComun.mockReset();
  finanzasService.listarGastosComunes.mockResolvedValue({ data: [periodo] });
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("GastosComunesView", () => {
  it("muestra Skeleton mientras carga y luego MoneyText y porcentaje formateado", async () => {
    const diferido = crearDiferido();
    finanzasService.listarGastosComunes.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosComunesView);

    await esperar();
    expect(wrapper.find(".p-skeleton").exists()).toBe(true);

    diferido.resolver({ data: [periodo] });
    await esperar();

    const texto = wrapper.text();
    expect(texto).toContain(formatearCLP(100000));
    expect(texto).toContain(formatearCLP(75000));
    expect(texto).toContain("3/4 (75%)");
  });

  it("muestra el estado vacío cuando no hay periodos", async () => {
    finanzasService.listarGastosComunes.mockResolvedValue({ data: [] });
    wrapper = montarVista(GastosComunesView);
    await esperar();

    expect(wrapper.text()).toContain("No hay periodos registrados");
  });

  it("muestra el error de lectura en Message", async () => {
    finanzasService.listarGastosComunes.mockRejectedValue(
      errorApi({ status: 400, code: "ERROR", message: "Falla gastos comunes" }),
    );
    wrapper = montarVista(GastosComunesView);
    await esperar();

    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("Falla gastos comunes");
  });

  it("muestra el detalle con MoneyText y error visible si falla", async () => {
    finanzasService.obtenerGastoComun.mockResolvedValueOnce({
      data: {
        resumen: { periodo: "2026-12", estado: "ABIERTO" },
        cuotas: [
          {
            id: "q1",
            unidadNumero: "101",
            estadoPago: "PENDIENTE",
            monto: 25000,
          },
        ],
      },
    });
    wrapper = montarVista(GastosComunesView);
    await esperar();

    await wrapper.findComponent(Card).trigger("click");
    await esperar();
    expect(wrapper.text()).toContain(formatearCLP(25000));

    finanzasService.obtenerGastoComun.mockRejectedValueOnce(
      errorApi({ status: 400, code: "ERROR", message: "Sin detalle" }),
    );
    await wrapper.findComponent(Card).trigger("click");
    await esperar();
    expect(wrapper.text()).toContain("Sin detalle");
  });

  it("crea periodo con monto entero, Idempotency-Key, botón deshabilitado, error visible y reintento con la misma clave", async () => {
    const primera = crearDiferido();
    finanzasService.crearGastoComun.mockReturnValueOnce(primera.promesa);
    wrapper = montarVista(GastosComunesView);
    await esperar();

    await botonTexto(wrapper, "Nuevo periodo").trigger("click");
    await esperar();
    wrapper
      .findComponent(MoneyInput)
      .vm.$emit("update:modelValue", 50000);
    await esperar();

    const botonCrear = botonTexto(wrapper, "Crear");
    await botonCrear.trigger("click");
    await esperar();

    expect(finanzasService.crearGastoComun).toHaveBeenCalledTimes(1);
    const [cid, payload, config] = finanzasService.crearGastoComun.mock.calls[0];
    expect(cid).toBe("cid-test");
    expect(payload.montoBase).toBe(50000);
    expect(payload.periodo).toMatch(/^\d{4}-\d{2}$/);
    expect(payload.fechaVencimiento).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const clave1 = config.headers["Idempotency-Key"];
    expect(typeof clave1).toBe("string");
    expect(clave1.length).toBeGreaterThan(0);
    expect(botonTexto(wrapper, "Crear").attributes("disabled")).toBeDefined();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();
    expect(finanzasService.crearGastoComun).toHaveBeenCalledTimes(1);

    primera.rechazar(
      errorApi({
        message: "Monto inválido",
        fields: [{ field: "montoBase", message: "Monto requerido" }],
      }),
    );
    await esperar();

    expect(wrapper.text()).toContain("Monto inválido");
    expect(wrapper.text()).toContain("Monto requerido");
    expect(wrapper.findComponent(MoneyInput).props("invalid")).toBe(true);

    const segunda = crearDiferido();
    finanzasService.crearGastoComun.mockReturnValueOnce(segunda.promesa);
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    expect(finanzasService.crearGastoComun).toHaveBeenCalledTimes(2);
    const clave2 = finanzasService.crearGastoComun.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);

    segunda.resolver({ data: {} });
    await esperar();

    await botonTexto(wrapper, "Nuevo periodo").trigger("click");
    await esperar();
    wrapper.findComponent(MoneyInput).vm.$emit("update:modelValue", 50000);
    await esperar();
    finanzasService.crearGastoComun.mockResolvedValueOnce({ data: {} });
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    expect(finanzasService.crearGastoComun).toHaveBeenCalledTimes(3);
    const clave3 = finanzasService.crearGastoComun.mock.calls[2][2].headers["Idempotency-Key"];
    expect(clave3).not.toBe(clave1);
  });

  it("crear periodo: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    const diferido = crearDiferido();
    finanzasService.crearGastoComun.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosComunesView);
    await esperar();

    await botonTexto(wrapper, "Nuevo periodo").trigger("click");
    await esperar();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    const dialogo = wrapper.findAllComponents(Dialog)[0];
    expect(dialogo.props("visible")).toBe(true);
    expect(dialogo.props("closable")).toBe(false);
    expect(dialogo.props("closeOnEscape")).toBe(false);
    expect(dialogo.props("dismissableMask")).toBe(false);
    const cancelar = botonTexto(wrapper, "Cancelar");
    expect(cancelar.attributes("disabled")).toBeDefined();
    await cancelar.trigger("click");
    await nextTick();
    expect(dialogo.props("visible")).toBe(true);

    await wrapper.findComponent(GastosComunesView).vm.$.setupState.crearPeriodo();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();
    expect(finanzasService.crearGastoComun).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("crear periodo: tras fallo, cerrar y reabrir con el mismo contenido reutiliza la clave", async () => {
    finanzasService.crearGastoComun
      .mockRejectedValueOnce(errorApi({ message: "Periodo inválido" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(GastosComunesView);
    await esperar();

    await botonTexto(wrapper, "Nuevo periodo").trigger("click");
    await esperar();
    wrapper.findComponent(MoneyInput).vm.$emit("update:modelValue", 50000);
    await esperar();
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await esperar();
    await botonTexto(wrapper, "Nuevo periodo").trigger("click");
    await esperar();
    expect(wrapper.findComponent(MoneyInput).props("modelValue")).toBe(50000);
    await botonTexto(wrapper, "Crear").trigger("click");
    await esperar();

    expect(finanzasService.crearGastoComun).toHaveBeenCalledTimes(2);
    const clave1 = finanzasService.crearGastoComun.mock.calls[0][2].headers["Idempotency-Key"];
    const clave2 = finanzasService.crearGastoComun.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);
  });
});
