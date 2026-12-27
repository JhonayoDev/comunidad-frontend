import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Message from "primevue/message";
import Select from "primevue/select";
import Textarea from "primevue/textarea";
import Dialog from "primevue/dialog";
import PagosView from "@/views/finanzas/PagosView.vue";
import { finanzasService } from "@/services/finanzasService";
import { formatearCLP } from "@/utils/moneda";
import {
  montarVista,
  esperar,
  limpiarMontaje,
  botonTexto,
  crearDiferido,
  errorApi,
  pagina,
} from "./_helpers";

vi.mock("@/services/finanzasService", () => ({
  finanzasService: {
    listarPagos: vi.fn(),
    listarCuentas: vi.fn(),
    listarGastosComunes: vi.fn(),
    obtenerGastoComun: vi.fn(),
    listarCargosAdicionales: vi.fn(),
    crearPago: vi.fn(),
  },
}));

vi.mock("@/composables/useUnidades", async () => {
  const { ref } = await import("vue");
  return {
    useUnidades: () => ({
      unidades: ref([{ id: "u1", numero: "101" }]),
      cargarUnidades: vi.fn(),
    }),
  };
});

const pago = {
  id: "pay1",
  unidadNumero: "101",
  fechaPago: "2026-12-12",
  cuentaDestinoNombre: "Banco Uno",
  numeroOperacion: "12345",
  observacion: "Transferencia",
  monto: 30000,
};

let wrapper;

beforeEach(() => {
  finanzasService.listarPagos.mockReset();
  finanzasService.listarCuentas.mockReset();
  finanzasService.listarGastosComunes.mockReset();
  finanzasService.obtenerGastoComun.mockReset();
  finanzasService.listarCargosAdicionales.mockReset();
  finanzasService.crearPago.mockReset();
  finanzasService.listarPagos.mockResolvedValue(pagina([pago]));
  finanzasService.listarCuentas.mockResolvedValue({
    data: [{ id: "cta1", nombre: "Banco Uno" }],
  });
  finanzasService.listarGastosComunes.mockResolvedValue({
    data: [{ id: "gc1", periodo: "2026-12", estado: "ABIERTO" }],
  });
  finanzasService.obtenerGastoComun.mockResolvedValue({
    data: {
      cuotas: [
        {
          id: "q1",
          unidadNumero: "101",
          estadoPago: "PENDIENTE",
          monto: 15000,
        },
      ],
    },
  });
  finanzasService.listarCargosAdicionales.mockResolvedValue({
    data: [
      {
        id: "ca1",
        unidadNumero: "101",
        descripcion: "Multa",
        categoriaNombre: "Multa",
        estado: "PENDIENTE",
        monto: 5000,
      },
    ],
  });
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

function botonesRegistrarPago() {
  return wrapper
    .findAll("button")
    .filter((b) => b.text().trim() === "Registrar pago");
}

async function prepararPagoConDeudas() {
  await botonTexto(wrapper, "Registrar pago").trigger("click");
  await esperar();

  wrapper.findAllComponents(Select)[1].vm.$emit("update:modelValue", "u1");
  await esperar();

  const filaCuota = wrapper
    .findAll("div")
    .find((d) => d.classes("cursor-pointer") && d.text().includes("2026-12"));
  const filaCargo = wrapper
    .findAll("div")
    .find((d) => d.classes("cursor-pointer") && d.text().includes("Multa"));
  await filaCuota.trigger("click");
  await filaCargo.trigger("click");
  await esperar();

  wrapper.findAllComponents(Select)[2].vm.$emit("update:modelValue", "cta1");
  await esperar();
}

describe("PagosView", () => {
  it("muestra Skeleton mientras carga y luego pago con MoneyText", async () => {
    const diferido = crearDiferido();
    finanzasService.listarPagos.mockReturnValue(diferido.promesa);
    wrapper = montarVista(PagosView);

    await esperar();
    expect(wrapper.find(".p-skeleton").exists()).toBe(true);

    diferido.resolver(pagina([pago]));
    await esperar();

    expect(wrapper.text()).toContain(formatearCLP(30000));
    expect(wrapper.text()).toContain("Unidad 101");
  });

  it("muestra el estado vacío y el error de lectura en Message", async () => {
    finanzasService.listarPagos.mockResolvedValue(pagina([]));
    wrapper = montarVista(PagosView);
    await esperar();
    expect(wrapper.text()).toContain("No hay pagos registrados");

    wrapper.unmount();
    finanzasService.listarPagos.mockRejectedValue(
      errorApi({ status: 400, code: "ERROR", message: "Falla pagos" }),
    );
    wrapper = montarVista(PagosView);
    await esperar();
    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("Falla pagos");
  });

  it("calcula totalCalculado con MoneyText y registra pago con Idempotency-Key, comprobanteUrl intacto, botón deshabilitado y error visible", async () => {
    const primera = crearDiferido();
    finanzasService.crearPago.mockReturnValueOnce(primera.promesa);
    wrapper = montarVista(PagosView);
    await esperar();

    await prepararPagoConDeudas();
    expect(wrapper.text()).toContain("Total seleccionado");
    expect(wrapper.text()).toContain(formatearCLP(20000));

    const submit1 = botonesRegistrarPago()[1];
    await submit1.trigger("click");
    await esperar();

    expect(finanzasService.crearPago).toHaveBeenCalledTimes(1);
    const [cid, payload, config] = finanzasService.crearPago.mock.calls[0];
    expect(cid).toBe("cid-test");
    expect(payload.monto).toBe(20000);
    expect(payload.comprobanteUrl).toBe("");
    expect(payload.cuotasGastoComunIds).toEqual(["q1"]);
    expect(payload.cargosAdicionalesIds).toEqual(["ca1"]);
    expect(payload.fechaPago).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const clave1 = config.headers["Idempotency-Key"];
    expect(typeof clave1).toBe("string");
    expect(clave1.length).toBeGreaterThan(0);
    expect(botonesRegistrarPago()[1].attributes("disabled")).toBeDefined();
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();
    expect(finanzasService.crearPago).toHaveBeenCalledTimes(1);

    primera.rechazar(
      errorApi({
        message: "Pago rechazado",
        fields: [{ field: "numeroOperacion", message: "Operación duplicada" }],
      }),
    );
    await esperar();

    expect(wrapper.text()).toContain("Pago rechazado");
    expect(wrapper.text()).toContain("Operación duplicada");

    const segunda = crearDiferido();
    finanzasService.crearPago.mockReturnValueOnce(segunda.promesa);
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();
    expect(finanzasService.crearPago).toHaveBeenCalledTimes(2);
    const clave2 = finanzasService.crearPago.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);

    segunda.rechazar(errorApi({ message: "Pago rechazado" }));
    await esperar();

    wrapper.findComponent(Textarea).vm.$emit("update:modelValue", "Otra observación");
    await esperar();
    finanzasService.crearPago.mockResolvedValueOnce({ data: {} });
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();

    expect(finanzasService.crearPago).toHaveBeenCalledTimes(3);
    const clave3 = finanzasService.crearPago.mock.calls[2][2].headers["Idempotency-Key"];
    expect(clave3).not.toBe(clave1);

    await prepararPagoConDeudas();
    wrapper.findComponent(Textarea).vm.$emit("update:modelValue", "Otra observación");
    await esperar();
    finanzasService.crearPago.mockResolvedValueOnce({ data: {} });
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();
    expect(finanzasService.crearPago).toHaveBeenCalledTimes(4);
    const clave4 = finanzasService.crearPago.mock.calls[3][2].headers["Idempotency-Key"];
    expect(clave4).not.toBe(clave3);
  });

  it("registrar pago: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    const diferido = crearDiferido();
    finanzasService.crearPago.mockReturnValueOnce(diferido.promesa);
    wrapper = montarVista(PagosView);
    await esperar();

    await prepararPagoConDeudas();
    await botonesRegistrarPago()[1].trigger("click");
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

    await wrapper.findComponent(PagosView).vm.$.setupState.crearPago();
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();
    expect(finanzasService.crearPago).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("registrar pago: tras fallo, cerrar y reabrir con el mismo contenido reutiliza la clave", async () => {
    finanzasService.crearPago
      .mockRejectedValueOnce(errorApi({ message: "Pago rechazado" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(PagosView);
    await esperar();

    await prepararPagoConDeudas();
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();
    expect(wrapper.text()).toContain("Pago rechazado");

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await esperar();
    await botonTexto(wrapper, "Registrar pago").trigger("click");
    await esperar();
    expect(wrapper.text()).toContain("Total seleccionado");
    await botonesRegistrarPago()[1].trigger("click");
    await esperar();

    expect(finanzasService.crearPago).toHaveBeenCalledTimes(2);
    const clave1 = finanzasService.crearPago.mock.calls[0][2].headers["Idempotency-Key"];
    const clave2 = finanzasService.crearPago.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);
  });
});
