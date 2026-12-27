import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Message from "primevue/message";
import Textarea from "primevue/textarea";
import CargosAdicionalesView from "@/views/finanzas/CargosAdicionalesView.vue";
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
    listarCargosAdicionales: vi.fn(),
    listarCategorias: vi.fn(),
    crearCargoAdicional: vi.fn(),
    anularCargoAdicional: vi.fn(),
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

const cargo = {
  id: "c1",
  descripcion: "Multa estacionamiento",
  estado: "PENDIENTE",
  unidadNumero: "101",
  categoriaNombre: "Multa",
  monto: 12000,
};

let wrapper;

beforeEach(() => {
  finanzasService.listarCargosAdicionales.mockReset();
  finanzasService.listarCategorias.mockReset();
  finanzasService.crearCargoAdicional.mockReset();
  finanzasService.anularCargoAdicional.mockReset();
  finanzasService.listarCargosAdicionales.mockResolvedValue({ data: [cargo] });
  finanzasService.listarCategorias.mockResolvedValue({
    data: [{ id: "cat1", nombre: "Multa", activa: true }],
  });
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

function botonAnular() {
  return wrapper
    .findAll("button")
    .find((b) => b.find(".pi-ban").exists());
}

describe("CargosAdicionalesView", () => {
  it("muestra Skeleton mientras carga, luego MoneyText y estado vacío", async () => {
    const diferido = crearDiferido();
    finanzasService.listarCargosAdicionales.mockReturnValue(diferido.promesa);
    wrapper = montarVista(CargosAdicionalesView);
    await esperar();
    expect(wrapper.find(".p-skeleton").exists()).toBe(true);

    diferido.resolver({ data: [cargo] });
    await esperar();
    expect(wrapper.text()).toContain(formatearCLP(12000));
    expect(wrapper.text()).toContain("Multa estacionamiento");

    wrapper.unmount();
    finanzasService.listarCargosAdicionales.mockResolvedValue({ data: [] });
    wrapper = montarVista(CargosAdicionalesView);
    await esperar();
    expect(wrapper.text()).toContain("No hay cargos adicionales registrados");
  });

  it("muestra el error de lectura en Message", async () => {
    finanzasService.listarCargosAdicionales.mockRejectedValue(
      errorApi({ status: 400, code: "ERROR", message: "Falla cargos" }),
    );
    wrapper = montarVista(CargosAdicionalesView);
    await esperar();

    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("Falla cargos");
  });

  it("crea cargo con Idempotency-Key, botón deshabilitado, error visible y claves por reintento/éxito", async () => {
    const primera = crearDiferido();
    finanzasService.crearCargoAdicional.mockReturnValueOnce(primera.promesa);
    wrapper = montarVista(CargosAdicionalesView);
    await esperar();

    await botonTexto(wrapper, "Nuevo cargo").trigger("click");
    await esperar();
    wrapper.findComponent(MoneyInput).vm.$emit("update:modelValue", 12000);
    await esperar();

    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(finanzasService.crearCargoAdicional).toHaveBeenCalledTimes(1);
    const [cid, payload, config] = finanzasService.crearCargoAdicional.mock.calls[0];
    expect(cid).toBe("cid-test");
    expect(payload.monto).toBe(12000);
    const clave1 = config.headers["Idempotency-Key"];
    expect(typeof clave1).toBe("string");
    expect(clave1.length).toBeGreaterThan(0);
    expect(botonTexto(wrapper, "Guardar").attributes("disabled")).toBeDefined();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    expect(finanzasService.crearCargoAdicional).toHaveBeenCalledTimes(1);

    primera.rechazar(
      errorApi({
        message: "Cargo inválido",
        fields: [{ field: "monto", message: "Monto inválido" }],
      }),
    );
    await esperar();

    expect(wrapper.text()).toContain("Cargo inválido");
    expect(wrapper.text()).toContain("Monto inválido");
    expect(wrapper.findComponent(MoneyInput).props("invalid")).toBe(true);

    const segunda = crearDiferido();
    finanzasService.crearCargoAdicional.mockReturnValueOnce(segunda.promesa);
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    const clave2 = finanzasService.crearCargoAdicional.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);

    segunda.resolver({ data: {} });
    await esperar();

    await botonTexto(wrapper, "Nuevo cargo").trigger("click");
    await esperar();
    wrapper.findComponent(MoneyInput).vm.$emit("update:modelValue", 12000);
    await esperar();
    finanzasService.crearCargoAdicional.mockResolvedValueOnce({ data: {} });
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    const clave3 = finanzasService.crearCargoAdicional.mock.calls[2][2].headers["Idempotency-Key"];
    expect(clave3).not.toBe(clave1);
  });

  it("anula cargo con Idempotency-Key, botón deshabilitado, error visible y reintento con la misma clave", async () => {
    const primera = crearDiferido();
    finanzasService.anularCargoAdicional.mockReturnValueOnce(primera.promesa);
    wrapper = montarVista(CargosAdicionalesView);
    await esperar();

    await botonAnular().trigger("click");
    await esperar();
    wrapper.findComponent(Textarea).vm.$emit("update:modelValue", "Cobro duplicado");
    await esperar();

    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    expect(finanzasService.anularCargoAdicional).toHaveBeenCalledTimes(1);
    const [cid, id, motivo, config] = finanzasService.anularCargoAdicional.mock.calls[0];
    expect(cid).toBe("cid-test");
    expect(id).toBe("c1");
    expect(motivo).toBe("Cobro duplicado");
    const clave1 = config.headers["Idempotency-Key"];
    expect(typeof clave1).toBe("string");
    expect(clave1.length).toBeGreaterThan(0);
    expect(botonTexto(wrapper, "Anular").attributes("disabled")).toBeDefined();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();
    expect(finanzasService.anularCargoAdicional).toHaveBeenCalledTimes(1);

    primera.rechazar(errorApi({ message: "No se pudo anular el cargo" }));
    await esperar();
    expect(wrapper.text()).toContain("No se pudo anular el cargo");

    const segunda = crearDiferido();
    finanzasService.anularCargoAdicional.mockReturnValueOnce(segunda.promesa);
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();
    const clave2 = finanzasService.anularCargoAdicional.mock.calls[1][3].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);

    segunda.resolver({ data: {} });
    await esperar();

    await botonAnular().trigger("click");
    await esperar();
    wrapper.findComponent(Textarea).vm.$emit("update:modelValue", "Cobro duplicado");
    await esperar();
    finanzasService.anularCargoAdicional.mockResolvedValueOnce({ data: {} });
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();
    const clave3 = finanzasService.anularCargoAdicional.mock.calls[2][3].headers["Idempotency-Key"];
    expect(clave3).not.toBe(clave1);
  });
});
