import { describe, it, expect } from "vitest";
import {
  esEstacionamientoVisita,
  tipoVinculoBien,
} from "@/data/planillaColumnas";

describe("tipoVinculoBien", () => {
  it("conserva PROPIETARIO y normaliza el resto a ARRENDATARIO", () => {
    expect(tipoVinculoBien("PROPIETARIO")).toBe("PROPIETARIO");
    expect(tipoVinculoBien("propietario")).toBe("PROPIETARIO");
    expect(tipoVinculoBien(" ARRENDATARIO ")).toBe("ARRENDATARIO");
    // El enum del bien no acepta RESIDENTE_ADICIONAL: ocupar la casa como
    // adicional implica que el bien acompaña al arriendo, no a la propiedad.
    expect(tipoVinculoBien("RESIDENTE_ADICIONAL")).toBe("ARRENDATARIO");
    expect(tipoVinculoBien(undefined)).toBe("ARRENDATARIO");
    expect(tipoVinculoBien("")).toBe("ARRENDATARIO");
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
