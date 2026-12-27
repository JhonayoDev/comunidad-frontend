import { beforeEach, describe, expect, it, vi } from "vitest";

const add = vi.fn();
vi.mock("primevue/usetoast", () => ({
  useToast: () => ({ add }),
}));

import { useErrorApi } from "@/composables/useErrorApi";

beforeEach(() => {
  add.mockClear();
});

describe("useErrorApi", () => {
  it("muestra un toast de error con el detalle de mensajeErrorDetallado", () => {
    const { mostrarError } = useErrorApi();
    mostrarError(
      {
        response: {
          status: 409,
          data: {
            message: "El gasto ya está anulado.",
            code: "ESTADO_INVALIDO",
            fields: [{ field: "monto", message: "debe ser mayor a 0" }],
            requestId: "a1b2c3d4",
          },
        },
      },
      "fb",
    );
    expect(add).toHaveBeenCalledWith({
      severity: "error",
      summary: "Error",
      detail: "El gasto ya está anulado. debe ser mayor a 0",
      life: 8000,
    });
  });

  it("agrega Ref cuando status >= 500 o no hay code", () => {
    const { mostrarError } = useErrorApi();
    mostrarError({
      response: {
        status: 500,
        data: {
          message: "Fallo interno",
          code: "DATO_INVALIDO",
          requestId: "a1b2c3d4",
        },
      },
    });
    expect(add).toHaveBeenLastCalledWith({
      severity: "error",
      summary: "Error",
      detail: "Fallo interno · Ref: a1b2c3d4",
      life: 8000,
    });

    mostrarError({
      response: {
        status: 409,
        data: { message: "Heredado", requestId: "0123abcd" },
      },
    });
    expect(add).toHaveBeenLastCalledWith({
      severity: "error",
      summary: "Error",
      detail: "Heredado · Ref: 0123abcd",
      life: 8000,
    });
  });

  it("tolera errores sin respuesta o con response.data no objeto", () => {
    const { mostrarError } = useErrorApi();
    mostrarError(new Error("Sin red"), "fallback");
    expect(add).toHaveBeenLastCalledWith({
      severity: "error",
      summary: "Error",
      detail: "Sin red",
      life: 8000,
    });

    mostrarError({ response: { status: 400, data: "texto" } }, "fallback");
    expect(add).toHaveBeenLastCalledWith({
      severity: "error",
      summary: "Error",
      detail: "fallback",
      life: 8000,
    });
  });

  it("erroresPorCampo devuelve { campo: mensaje } y gana el último repetido", () => {
    const { erroresPorCampo } = useErrorApi();
    expect(
      erroresPorCampo({
        response: {
          status: 400,
          data: {
            code: "DATO_INVALIDO",
            fields: [
              { field: "monto", message: "primero" },
              { field: "monto", message: "último" },
              { field: "rut", message: "inválido" },
            ],
          },
        },
      }),
    ).toEqual({ monto: "último", rut: "inválido" });
    expect(erroresPorCampo(new Error("red"))).toEqual({});
    expect(erroresPorCampo({ response: { data: "texto" } })).toEqual({});
  });

  it("codigo devuelve el code o null", () => {
    const { codigo } = useErrorApi();
    expect(
      codigo({
        response: {
          status: 409,
          data: { code: "CLAVE_IDEMPOTENCIA_REUTILIZADA" },
        },
      }),
    ).toBe("CLAVE_IDEMPOTENCIA_REUTILIZADA");
    expect(codigo({ response: { status: 409, data: {} } })).toBeNull();
    expect(codigo(null)).toBeNull();
  });
});
