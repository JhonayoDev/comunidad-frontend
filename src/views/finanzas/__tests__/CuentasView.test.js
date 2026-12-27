import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import InputText from "primevue/inputtext";
import Dialog from "primevue/dialog";
import MoneyText from "@/components/finanzas/MoneyText.vue";
import CuentasView from "@/views/finanzas/CuentasView.vue";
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
    listarCuentas: vi.fn(),
    crearCuenta: vi.fn(),
    actualizarCuenta: vi.fn(),
    desactivarCuenta: vi.fn(),
  },
}));

import { finanzasService } from "@/services/finanzasService";

let wrapper = null;

beforeEach(() => {
  vi.resetAllMocks();
  finanzasService.listarCuentas.mockResolvedValue({ data: [] });
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("CuentasView", () => {
  it("muestra Skeleton mientras carga y luego el estado vacío", async () => {
    const diferido = crearDiferido();
    finanzasService.listarCuentas.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CuentasView);
    expect(wrapper.findComponent(Skeleton).exists()).toBe(true);
    diferido.resolver({ data: [] });
    await esperar();
    expect(wrapper.findComponent(Skeleton).exists()).toBe(false);
    expect(wrapper.text()).toContain("No hay cuentas registradas");
  });

  it("muestra Message en error de carga", async () => {
    finanzasService.listarCuentas.mockRejectedValue(
      errorApi({ message: "Falla al listar cuentas" }),
    );
    wrapper = montarVista(CuentasView);
    await esperar();
    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("No se pudieron cargar las cuentas");
    expect(wrapper.text()).toContain("Falla al listar cuentas");
  });

  it("muestra los saldos con MoneyText incluidos los negativos", async () => {
    finanzasService.listarCuentas.mockResolvedValue({
      data: [
        {
          id: "cta-1",
          nombre: "Caja Chica",
          tipo: "CAJA_CHICA",
          activa: true,
          saldoActual: 50000,
        },
        {
          id: "cta-2",
          nombre: "Fondo Reserva",
          tipo: "FONDO_RESERVA",
          activa: true,
          saldoActual: -1234,
        },
      ],
    });
    wrapper = montarVista(CuentasView);
    await esperar();
    expect(wrapper.findAllComponents(MoneyText)).toHaveLength(2);
    expect(wrapper.text()).toContain("$50.000");
    expect(wrapper.text()).toContain("-$1.234");
  });

  it("guarda cuenta sin Idempotency-Key y deshabilita el botón en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.crearCuenta.mockReturnValue(diferido.promesa);
    finanzasService.listarCuentas.mockResolvedValue({ data: [] });
    wrapper = montarVista(CuentasView);
    await esperar();

    await botonTexto(wrapper, "Nueva cuenta").trigger("click");
    await nextTick();
    const guardar = botonTexto(wrapper, "Guardar");
    await guardar.trigger("click");

    expect(finanzasService.crearCuenta).toHaveBeenCalledTimes(1);
    expect(finanzasService.crearCuenta.mock.calls[0]).toHaveLength(2);
    const [, payload] = finanzasService.crearCuenta.mock.calls[0];
    expect(payload).toMatchObject({ nombre: "", tipo: null });
    expect(guardar.attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarCuentas.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("muestra error y campo inválido al fallar guardar", async () => {
    finanzasService.crearCuenta.mockRejectedValue(
      errorApi({
        message: "Cuenta inválida",
        fields: [{ field: "nombre", message: "Nombre obligatorio" }],
      }),
    );
    wrapper = montarVista(CuentasView);
    await esperar();

    await botonTexto(wrapper, "Nueva cuenta").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Cuenta inválida");
    expect(wrapper.text()).toContain("Nombre obligatorio");
    expect(wrapper.findComponent(InputText).props("invalid")).toBe(true);
    expect(finanzasService.crearCuenta.mock.calls[0]).toHaveLength(2);
  });

  it("desactiva cuenta sin Idempotency-Key y deshabilita el botón en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.listarCuentas.mockResolvedValue({
      data: [
        {
          id: "cta-1",
          nombre: "Caja Chica",
          tipo: "CAJA_CHICA",
          activa: true,
          saldoActual: 0,
        },
      ],
    });
    finanzasService.desactivarCuenta.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CuentasView);
    await esperar();

    const fila = wrapper.find(".surface-card");
    await fila.findAll("button")[1].trigger("click");
    await nextTick();
    expect(wrapper.text()).toContain('¿Desactivar la cuenta "Caja Chica"?');

    await botonTexto(wrapper, "Desactivar").trigger("click");
    await nextTick();

    expect(finanzasService.desactivarCuenta).toHaveBeenCalledTimes(1);
    expect(finanzasService.desactivarCuenta.mock.calls[0]).toEqual([
      "cid-test",
      "cta-1",
    ]);
    expect(fila.findAll("button")[1].attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarCuentas.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("muestra error al fallar desactivar cuenta", async () => {
    finanzasService.listarCuentas.mockResolvedValue({
      data: [
        {
          id: "cta-1",
          nombre: "Caja Chica",
          tipo: "CAJA_CHICA",
          activa: true,
          saldoActual: 0,
        },
      ],
    });
    finanzasService.desactivarCuenta.mockRejectedValue(
      errorApi({ status: 409, message: "Cuenta con movimientos" }),
    );
    wrapper = montarVista(CuentasView);
    await esperar();

    await wrapper.find(".surface-card").findAll("button")[1].trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Desactivar").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Cuenta con movimientos");
    expect(finanzasService.desactivarCuenta.mock.calls[0]).toHaveLength(2);
  });

  it("guardar cuenta: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    const diferido = crearDiferido();
    finanzasService.crearCuenta.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CuentasView);
    await esperar();

    await botonTexto(wrapper, "Nueva cuenta").trigger("click");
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

    await wrapper.findComponent(CuentasView).vm.$.setupState.guardar();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    expect(finanzasService.crearCuenta).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("guardar cuenta: tras fallo, cerrar y reabrir conserva el contenido y permite reintentar", async () => {
    finanzasService.crearCuenta
      .mockRejectedValueOnce(errorApi({ message: "Cuenta inválida" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(CuentasView);
    await esperar();

    await botonTexto(wrapper, "Nueva cuenta").trigger("click");
    await nextTick();
    await wrapper.findComponent(InputText).setValue("Caja nueva");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Nueva cuenta").trigger("click");
    await nextTick();
    expect(wrapper.findComponent(InputText).props("modelValue")).toBe("Caja nueva");
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(finanzasService.crearCuenta).toHaveBeenCalledTimes(2);
    expect(finanzasService.crearCuenta.mock.calls[1][1]).toMatchObject({ nombre: "Caja nueva" });
  });
});
