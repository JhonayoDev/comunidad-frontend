import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/services/api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import api from "@/services/api";
import { finanzasService } from "@/services/finanzasService";

const CID = "condo-1";
const CONFIG = { headers: { "Idempotency-Key": "clave-1" } };

describe("finanzasService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("escrituras con config opcional", () => {
    it("crearGasto → POST con config", () => {
      const data = { monto: 1000 };
      finanzasService.crearGasto(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/gastos`,
        data,
        CONFIG,
      );
    });

    it("anularGasto → PATCH con motivo y config", () => {
      finanzasService.anularGasto(CID, "g1", "error", CONFIG);
      expect(api.patch).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/gastos/g1/anular`,
        { motivo: "error" },
        CONFIG,
      );
    });

    it("crearCuenta → POST con config", () => {
      const data = { nombre: "Caja" };
      finanzasService.crearCuenta(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/cuentas`,
        data,
        CONFIG,
      );
    });

    it("actualizarCuenta → PUT con config", () => {
      const data = { nombre: "Caja 2" };
      finanzasService.actualizarCuenta(CID, "c1", data, CONFIG);
      expect(api.put).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/cuentas/c1`,
        data,
        CONFIG,
      );
    });

    it("desactivarCuenta → PATCH sin cuerpo con config en tercera posición", () => {
      finanzasService.desactivarCuenta(CID, "c1", CONFIG);
      expect(api.patch).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/cuentas/c1/desactivar`,
        undefined,
        CONFIG,
      );
    });

    it("crearCategoria → POST con config", () => {
      const data = { nombre: "Luz" };
      finanzasService.crearCategoria(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/categorias`,
        data,
        CONFIG,
      );
    });

    it("eliminarCategoria → DELETE con config como segundo argumento", () => {
      finanzasService.eliminarCategoria(CID, "cat1", CONFIG);
      expect(api.delete).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/categorias/cat1`,
        CONFIG,
      );
    });

    it("crearGastoComun → POST con config", () => {
      const data = { monto: 5000 };
      finanzasService.crearGastoComun(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/gastos-comunes`,
        data,
        CONFIG,
      );
    });

    it("crearCargoAdicional → POST con config", () => {
      const data = { monto: 2000 };
      finanzasService.crearCargoAdicional(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/cargos-adicionales`,
        data,
        CONFIG,
      );
    });

    it("anularCargoAdicional → PATCH con motivo y config", () => {
      finanzasService.anularCargoAdicional(CID, "ca1", "error", CONFIG);
      expect(api.patch).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/cargos-adicionales/ca1/anular`,
        { motivo: "error" },
        CONFIG,
      );
    });

    it("crearPago → POST con config", () => {
      const data = { monto: 3000 };
      finanzasService.crearPago(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/pagos`,
        data,
        CONFIG,
      );
    });

    it("crearPlantilla → POST con config", () => {
      const data = { nombre: "Base" };
      finanzasService.crearPlantilla(CID, data, CONFIG);
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/plantillas-gasto`,
        data,
        CONFIG,
      );
    });

    it("actualizarPlantilla → PUT con config", () => {
      const data = { nombre: "Base 2" };
      finanzasService.actualizarPlantilla(CID, "p1", data, CONFIG);
      expect(api.put).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/plantillas-gasto/p1`,
        data,
        CONFIG,
      );
    });

    it("eliminarPlantilla → DELETE con config como segundo argumento", () => {
      finanzasService.eliminarPlantilla(CID, "p1", CONFIG);
      expect(api.delete).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/plantillas-gasto/p1`,
        CONFIG,
      );
    });

    it("las escrituras funcionan sin config", () => {
      finanzasService.crearGasto(CID, { monto: 1 });
      expect(api.post).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/gastos`,
        { monto: 1 },
        undefined,
      );
    });
  });

  describe("lecturas sin config", () => {
    it("dashboard → GET sin segundo argumento", () => {
      finanzasService.dashboard(CID);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/finanzas/dashboard`);
    });

    it("listarGastos → GET con params", () => {
      const params = { page: 1 };
      finanzasService.listarGastos(CID, params);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/finanzas/gastos`, {
        params,
      });
    });

    it("listarCuentas → GET simple", () => {
      finanzasService.listarCuentas(CID);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/finanzas/cuentas`);
    });

    it("listarCategorias → GET con params", () => {
      const params = { tipo: "EGRESO" };
      finanzasService.listarCategorias(CID, params);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/finanzas/categorias`, {
        params,
      });
    });

    it("listarLedger → GET con params", () => {
      const params = { page: 2 };
      finanzasService.listarLedger(CID, params);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/finanzas/ledger`, {
        params,
      });
    });

    it("listarGastosComunes → GET simple", () => {
      finanzasService.listarGastosComunes(CID);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/gastos-comunes`);
    });

    it("obtenerGastoComun → GET por id", () => {
      finanzasService.obtenerGastoComun(CID, "gc1");
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/gastos-comunes/gc1`);
    });

    it("listarCargosAdicionales → GET con params", () => {
      const params = { estado: "PENDIENTE" };
      finanzasService.listarCargosAdicionales(CID, params);
      expect(api.get).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/cargos-adicionales`,
        { params },
      );
    });

    it("listarPagos → GET con params", () => {
      const params = { page: 1 };
      finanzasService.listarPagos(CID, params);
      expect(api.get).toHaveBeenCalledWith(`/condominios/${CID}/finanzas/pagos`, {
        params,
      });
    });

    it("listarPlantillas → GET simple", () => {
      finanzasService.listarPlantillas(CID);
      expect(api.get).toHaveBeenCalledWith(
        `/condominios/${CID}/finanzas/plantillas-gasto`,
      );
    });
  });

  it("pagarCuota ya no existe en el servicio", () => {
    expect(finanzasService.pagarCuota).toBeUndefined();
  });
});
