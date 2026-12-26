import { describe, it, expect } from "vitest";
import {
  formatearCLP,
  esMontoCLPValido,
  formatearPorcentaje,
} from "@/utils/moneda";

describe("formatearCLP", () => {
  it("agrupa miles es-CL sin decimales", () => {
    expect(formatearCLP(999)).toBe("$999");
    expect(formatearCLP(1234)).toBe("$1.234");
    expect(formatearCLP(12345)).toBe("$12.345");
    expect(formatearCLP(1234567)).toBe("$1.234.567");
  });

  it("formatea negativos con el signo antes del símbolo", () => {
    expect(formatearCLP(-1234)).toBe("-$1.234");
    expect(formatearCLP(-1234567)).toBe("-$1.234.567");
  });

  it("devuelve $0 para cero, null, undefined, NaN y -0", () => {
    expect(formatearCLP(0)).toBe("$0");
    expect(formatearCLP(null)).toBe("$0");
    expect(formatearCLP(undefined)).toBe("$0");
    expect(formatearCLP(NaN)).toBe("$0");
    expect(formatearCLP(-0)).toBe("$0");
  });

  it("redondea decimales a entero", () => {
    expect(formatearCLP(1234.4)).toBe("$1.234");
    expect(formatearCLP(1234.6)).toBe("$1.235");
    expect(formatearCLP(-1234.4)).toBe("-$1.234");
    expect(formatearCLP(-1234.6)).toBe("-$1.235");
    expect(formatearCLP(0.4)).toBe("$0");
  });
});

describe("esMontoCLPValido", () => {
  it("acepta enteros seguros no negativos hasta el máximo", () => {
    expect(esMontoCLPValido(0)).toBe(true);
    expect(esMontoCLPValido(1234)).toBe(true);
    expect(esMontoCLPValido(9_999_999_999)).toBe(true);
    expect(esMontoCLPValido(500, 500)).toBe(true);
  });

  it("rechaza sobre el máximo, negativos, decimales, strings y no finitos", () => {
    expect(esMontoCLPValido(10_000_000_000)).toBe(false);
    expect(esMontoCLPValido(501, 500)).toBe(false);
    expect(esMontoCLPValido(-1)).toBe(false);
    expect(esMontoCLPValido(1234.5)).toBe(false);
    expect(esMontoCLPValido("1234")).toBe(false);
    expect(esMontoCLPValido(null)).toBe(false);
    expect(esMontoCLPValido(undefined)).toBe(false);
    expect(esMontoCLPValido(NaN)).toBe(false);
    expect(esMontoCLPValido(Infinity)).toBe(false);
    expect(esMontoCLPValido(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
  });
});

describe("formatearPorcentaje", () => {
  it("formatea en escala 0-100 sin decimales por defecto", () => {
    expect(formatearPorcentaje(75)).toBe("75%");
    expect(formatearPorcentaje(66.67)).toBe("67%");
    expect(formatearPorcentaje(100)).toBe("100%");
    expect(formatearPorcentaje(0)).toBe("0%");
  });

  it("respeta decimales con coma es-CL", () => {
    expect(formatearPorcentaje(33.333, 1)).toBe("33,3%");
    expect(formatearPorcentaje(0.5, 1)).toBe("0,5%");
  });

  it("devuelve 0% para null, undefined y NaN", () => {
    expect(formatearPorcentaje(null)).toBe("0%");
    expect(formatearPorcentaje(undefined)).toBe("0%");
    expect(formatearPorcentaje(NaN)).toBe("0%");
  });
});
