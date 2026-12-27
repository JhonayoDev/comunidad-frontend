import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Message from "primevue/message";
import LedgerView from "@/views/finanzas/LedgerView.vue";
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
    listarLedger: vi.fn(),
    listarCuentas: vi.fn(),
  },
}));

const movimientos = [
  {
    id: "m1",
    tipo: "DEBITO",
    descripcion: "Pago proveedor",
    fechaTransaccion: "2026-12-10",
    cuentaNombre: "Banco Uno",
    registradoPorNombre: "Admin",
    monto: 1234,
  },
  {
    id: "m2",
    tipo: "CREDITO",
    descripcion: "Recaudación",
    fechaTransaccion: "2026-12-11",
    cuentaNombre: "Banco Uno",
    registradoPorNombre: "Admin",
    monto: 5000,
  },
];

let wrapper;

beforeEach(() => {
  finanzasService.listarLedger.mockReset();
  finanzasService.listarCuentas.mockReset();
  finanzasService.listarCuentas.mockResolvedValue({
    data: [{ id: "cta1", nombre: "Banco Uno" }],
  });
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("LedgerView", () => {
  it("muestra Skeleton mientras carga y movimientos con signo según el tipo", async () => {
    const diferido = crearDiferido();
    finanzasService.listarLedger.mockReturnValue(diferido.promesa);
    wrapper = montarVista(LedgerView);

    await esperar();
    expect(wrapper.find(".p-skeleton").exists()).toBe(true);

    diferido.resolver(pagina(movimientos));
    await esperar();

    const texto = wrapper.text();
    expect(texto).toContain("Pago proveedor");
    expect(texto).toContain("Recaudación");
    expect(texto).toContain(formatearCLP(-1234));
    expect(texto).toContain("-$1.234");
    expect(texto).toContain(formatearCLP(5000));
    expect(texto).toContain("$5.000");
  });

  it("muestra el estado vacío cuando no hay movimientos", async () => {
    finanzasService.listarLedger.mockResolvedValue(pagina([]));
    wrapper = montarVista(LedgerView);
    await esperar();

    expect(wrapper.text()).toContain("No hay movimientos registrados");
  });

  it("muestra el error de lectura en Message", async () => {
    finanzasService.listarLedger.mockRejectedValue(
      errorApi({ status: 400, code: "ERROR", message: "Falla lectura ledger" }),
    );
    wrapper = montarVista(LedgerView);
    await esperar();

    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("Falla lectura ledger");
  });

  it("muestra el error de búsqueda en Message", async () => {
    finanzasService.listarLedger
      .mockResolvedValueOnce(pagina(movimientos))
      .mockRejectedValueOnce(
        errorApi({ status: 400, code: "ERROR", message: "Falla búsqueda ledger" }),
      );
    wrapper = montarVista(LedgerView);
    await esperar();
    expect(wrapper.text()).toContain("Pago proveedor");

    await botonTexto(wrapper, "Buscar").trigger("click");
    await esperar();

    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("Falla búsqueda ledger");
  });
});
