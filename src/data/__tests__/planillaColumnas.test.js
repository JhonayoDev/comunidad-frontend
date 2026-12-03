import { describe, it, expect } from "vitest";
import {
  TIPO_VINCULO_BIEN,
  esEstacionamientoVisita,
} from "@/data/planillaColumnas";

describe("TIPO_VINCULO_BIEN", () => {
  it("la planilla solo declara propiedad de la casa", () => {
    expect(TIPO_VINCULO_BIEN).toBe("PROPIETARIO");
  });
});

describe("esEstacionamientoVisita", () => {
  it("detecta el prefijo EV- sin distinguir mayúsculas", () => {
    expect(esEstacionamientoVisita("EV-1")).toBe(true);
    expect(esEstacionamientoVisita(" ev-10 ")).toBe(true);
    expect(esEstacionamientoVisita("E-1")).toBe(false);
    expect(esEstacionamientoVisita("")).toBe(false);
  });
});
