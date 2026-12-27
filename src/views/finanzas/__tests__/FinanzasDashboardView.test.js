import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Message from "primevue/message";
import FinanzasDashboardView from "@/views/finanzas/FinanzasDashboardView.vue";
import { finanzasService } from "@/services/finanzasService";
import { formatearCLP } from "@/utils/moneda";
import {
  montarVista,
  esperar,
  limpiarMontaje,
  crearDiferido,
  errorApi,
} from "./_helpers";

vi.mock("@/services/finanzasService", () => ({
  finanzasService: {
    dashboard: vi.fn(),
  },
}));

const dashboardData = {
  mesActual: {
    periodo: "2026-12",
    totalIngresos: 100000,
    totalEgresos: 150000,
    resultado: -50000,
  },
  mesAnterior: {
    periodo: "2026-11",
    totalIngresos: 80000,
    totalEgresos: 60000,
    resultado: 20000,
  },
  morosidad: {
    totalUnidades: 10,
    unidadesPagadas: 7,
    unidadesPendientes: 3,
    totalMoroso: 25000,
  },
  saldosCuentas: [
    {
      cuentaId: "c1",
      cuentaNombre: "Cuenta corriente",
      cuentaTipo: "CORRIENTE",
      banco: "Banco Uno",
      numeroCuenta: "123",
      saldoActual: -4000,
    },
  ],
};

let wrapper;

beforeEach(() => {
  finanzasService.dashboard.mockReset();
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("FinanzasDashboardView", () => {
  it("muestra Skeleton mientras carga y luego los montos con MoneyText incluidos negativos", async () => {
    const diferido = crearDiferido();
    finanzasService.dashboard.mockReturnValue(diferido.promesa);
    wrapper = montarVista(FinanzasDashboardView);

    await esperar();
    expect(wrapper.find(".p-skeleton").exists()).toBe(true);

    diferido.resolver({ data: dashboardData });
    await esperar();

    const texto = wrapper.text();
    expect(texto).toContain("2026-12");
    expect(texto).toContain(formatearCLP(100000));
    expect(texto).toContain(formatearCLP(150000));
    expect(texto).toContain(formatearCLP(-50000));
    expect(texto).toContain("-$50.000");
    expect(texto).toContain(formatearCLP(25000));
    expect(texto).toContain(formatearCLP(-4000));
    expect(texto).toContain("-$4.000");
    expect(wrapper.find(".p-skeleton").exists()).toBe(false);
  });

  it("muestra el estado vacío cuando no hay cuentas", async () => {
    finanzasService.dashboard.mockResolvedValue({
      data: { ...dashboardData, saldosCuentas: [] },
    });
    wrapper = montarVista(FinanzasDashboardView);
    await esperar();

    expect(wrapper.text()).toContain("No hay cuentas registradas");
  });

  it("muestra el error de lectura en Message", async () => {
    finanzasService.dashboard.mockRejectedValue(
      errorApi({ status: 400, code: "ERROR", message: "Falla lectura dashboard" }),
    );
    wrapper = montarVista(FinanzasDashboardView);
    await nextTick();
    await esperar();

    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("Falla lectura dashboard");
  });
});
