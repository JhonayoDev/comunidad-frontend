import { describe, it, expect } from "vitest";
import {
  camposError,
  codigoError,
  esErrorModuloNoContratado,
  esErrorPlan,
  leerErrorApi,
  mensajeError,
  mensajeErrorDetallado,
} from "@/utils/errores";

describe("errores", () => {
  describe("esErrorModuloNoContratado", () => {
    it("detecta el 403 por módulo no suscrito por el message del backend", () => {
      const error = {
        response: {
          status: 403,
          data: {
            message: "El condominio no tiene suscrito el módulo COMUNICACION",
          },
        },
      };
      expect(esErrorModuloNoContratado(error)).toBe(true);
    });

    it("respeta la bandera moduleNotSubscribed adjuntada por el interceptor", () => {
      expect(esErrorModuloNoContratado({ moduleNotSubscribed: true })).toBe(true);
    });

    it("NO confunde un 403 por permisos con uno por módulo", () => {
      const error = {
        response: {
          status: 403,
          data: { message: "No tienes permisos para realizar esta acción" },
        },
      };
      expect(esErrorModuloNoContratado(error)).toBe(false);
    });

    it("devuelve false ante errores sin status 403", () => {
      expect(esErrorModuloNoContratado({ response: { status: 500 } })).toBe(false);
      expect(esErrorModuloNoContratado(null)).toBe(false);
      expect(esErrorModuloNoContratado(undefined)).toBe(false);
    });
  });

  describe("esErrorPlan", () => {
    it("detecta el 409 por límite de plan", () => {
      expect(esErrorPlan({ response: { status: 409 } })).toBe(true);
    });

    it("devuelve false ante otros códigos", () => {
      expect(esErrorPlan({ response: { status: 400 } })).toBe(false);
      expect(esErrorPlan(null)).toBe(false);
    });
  });

  describe("mensajeError", () => {
    it("prioriza el message del backend", () => {
      const error = {
        response: { data: { message: "El plan permite hasta 100 unidades" } },
      };
      expect(mensajeError(error, "fallback")).toBe("El plan permite hasta 100 unidades");
    });

    it("cae al mensaje nativo y luego al fallback", () => {
      expect(mensajeError({ message: "network" }, "fb")).toBe("network");
      expect(mensajeError(null, "fb")).toBe("fb");
      expect(mensajeError({ response: { data: { message: "" } } }, "fb")).toBe("fb");
    });
  });

  describe("ErrorResponse de Finanzas", () => {
    const errorCompleto = {
      response: {
        status: 409,
        data: {
          status: 409,
          error: "Conflict",
          message: "El gasto ya está anulado.",
          timestamp: "2026-12-23T10:00:00",
          fields: [{ field: "monto", message: "debe ser mayor a 0" }],
          code: "ESTADO_INVALIDO",
          requestId: "a1b2c3d4",
        },
      },
    };

    it("lee code, fields y requestId del ErrorResponse completo", () => {
      expect(codigoError(errorCompleto)).toBe("ESTADO_INVALIDO");
      expect(camposError(errorCompleto)).toEqual([
        { field: "monto", message: "debe ser mayor a 0" },
      ]);
      expect(leerErrorApi(errorCompleto, "fb")).toEqual({
        status: 409,
        code: "ESTADO_INVALIDO",
        message: "El gasto ya está anulado. debe ser mayor a 0",
        fields: [{ field: "monto", message: "debe ser mayor a 0" }],
        requestId: "a1b2c3d4",
      });
    });

    it("distingue dos codes con el mismo status 409", () => {
      const concurrencia = {
        response: {
          status: 409,
          data: {
            message: "Conflicto de concurrencia",
            code: "CONFLICTO_CONCURRENCIA",
            fields: [],
            requestId: "0123abcd",
          },
        },
      };
      const reutilizada = {
        response: {
          status: 409,
          data: {
            message: "Clave reutilizada",
            code: "CLAVE_IDEMPOTENCIA_REUTILIZADA",
            fields: [],
            requestId: "89abcdef",
          },
        },
      };
      expect(leerErrorApi(concurrencia).status).toBe(409);
      expect(leerErrorApi(reutilizada).status).toBe(409);
      expect(leerErrorApi(concurrencia).code).toBe("CONFLICTO_CONCURRENCIA");
      expect(leerErrorApi(reutilizada).code).toBe("CLAVE_IDEMPOTENCIA_REUTILIZADA");
    });

    it("normaliza fields[] y tolera datos ausentes o no objeto", () => {
      const error = {
        response: {
          status: 400,
          data: {
            code: "DATO_INVALIDO",
            message: "Datos inválidos",
            fields: [
              { field: "monto", message: "inválido", extra: true },
              { field: "rut" },
              null,
              { field: 1, message: "no" },
            ],
          },
        },
      };
      expect(camposError(error)).toEqual([{ field: "monto", message: "inválido" }]);

      for (const data of [undefined, null, "texto", 42, ["x"]]) {
        const raro = { response: { status: 400, data } };
        expect(codigoError(raro)).toBeNull();
        expect(camposError(raro)).toEqual([]);
        expect(leerErrorApi(raro, "fb").requestId).toBeNull();
      }

      for (const code of ["   ", "\t\n", 42]) {
        const raro = { response: { status: 400, data: { code } } };
        expect(codigoError(raro)).toBeNull();
        expect(leerErrorApi(raro, "fb").code).toBeNull();
      }
    });

    it("con code null mensajeErrorDetallado coincide con mensajeError", () => {
      const casos = [
        { response: { status: 400, data: { message: "Error heredado" } } },
        { response: { status: 400, data: { message: "Con code null", code: null } } },
        { message: "network" },
        null,
        { code: "ECONNABORTED", message: "timeout of 5000ms exceeded" },
        { response: { data: "no objeto" } },
      ];
      for (const caso of casos) {
        expect(mensajeErrorDetallado(caso, "fb")).toBe(mensajeError(caso, "fb"));
      }
    });

    it("respeta timeout y fallback también con code", () => {
      const timeout = { code: "ECONNABORTED", message: "timeout of 5000ms exceeded" };
      expect(mensajeErrorDetallado(timeout, "fb")).toBe(
        "La operación está tardando más de lo esperado. Por favor, intenta nuevamente en unos segundos.",
      );
      const sinMensaje = {
        response: { status: 400, data: { code: "DATO_INVALIDO", fields: [] } },
      };
      expect(mensajeErrorDetallado(sinMensaje, "fb")).toBe("fb");
      expect(leerErrorApi(null, "fb")).toEqual({
        status: null,
        code: null,
        message: "fb",
        fields: [],
        requestId: null,
      });
    });
  });
});