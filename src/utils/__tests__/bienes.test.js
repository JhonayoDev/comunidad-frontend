import { describe, it, expect } from "vitest";
import {
  ESTADO_BIEN,
  casasAsignables,
  construirBienes,
  contarBienesPendientes,
  estadoBien,
  filtrarBienes,
  labelEstadoBien,
  opcionesCasaBienes,
  paginarBienes,
  pendientesBienes,
  resumenBienes,
  severityEstadoBien,
  textoDuenoBien,
  textoUsoBien,
} from "@/utils/bienes";

const unidades = [
  { id: "u1", numero: "1", tipo: "CASA", activo: true },
  { id: "u2", numero: "2", tipo: "CASA", activo: true },
  { id: "u10", numero: "10", tipo: "DEPARTAMENTO", activo: true },
  { id: "cond", numero: "CONDOMINIO", tipo: "CONDOMINIO", activo: true },
];

const vinculo = (unidadId, unidadNumero, extra = {}) => ({
  vinculoId: `v-${unidadId}`,
  unidadId,
  unidadNumero,
  tipoUnidad: "CASA",
  fechaInicio: "2026-11-25",
  fechaFin: null,
  ...extra,
});

const est = (id, nombre, extra = {}) => ({
  id,
  nombre,
  piso: null,
  sectorNombre: null,
  activo: true,
  propietario: null,
  arrendatarioEfectivo: null,
  arrendatariosFuturos: [],
  ...extra,
});

const bod = (id, nombre, extra = {}) => est(id, nombre, extra);

describe("estadoBien", () => {
  it("sin vínculos es SIN_ASIGNAR", () => {
    expect(estadoBien(est("e1", "E-1"))).toBe(ESTADO_BIEN.SIN_ASIGNAR);
  });

  it("solo ARRENDATARIO es USO_SIN_DUENO", () => {
    const bien = est("e1", "E-1", { arrendatarioEfectivo: vinculo("u2", "2") });
    expect(estadoBien(bien)).toBe(ESTADO_BIEN.USO_SIN_DUENO);
  });

  it("un arriendo futuro también deja el bien en uso sin dueño", () => {
    const bien = est("e1", "E-1", {
      arrendatariosFuturos: [vinculo("u2", "2", { fechaInicio: "2027-01-01" })],
    });
    expect(estadoBien(bien)).toBe(ESTADO_BIEN.USO_SIN_DUENO);
  });

  it("con PROPIETARIO es CON_DUENO (aunque esté arrendado)", () => {
    const bien = est("e1", "E-1", {
      propietario: vinculo("u2", "2"),
      arrendatarioEfectivo: vinculo("u1", "1"),
    });
    expect(estadoBien(bien)).toBe(ESTADO_BIEN.CON_DUENO);
  });

  it("con PROPIETARIO del condominio es CONDOMINIO", () => {
    const bien = est("ev1", "EV-1", {
      propietario: vinculo("cond", "CONDOMINIO", { tipoUnidad: "CONDOMINIO" }),
    });
    expect(estadoBien(bien)).toBe(ESTADO_BIEN.CONDOMINIO);
  });
});

describe("construirBienes", () => {
  const estacionamientos = [
    est("e1", "E-1", { propietario: vinculo("u2", "2") }),
    est("e3", "E-3", { arrendatarioEfectivo: vinculo("u2", "2") }),
    est("ev1", "EV-1"),
    est("ev2", "EV-2", {
      propietario: vinculo("cond", "CONDOMINIO", { tipoUnidad: "CONDOMINIO" }),
    }),
  ];
  const bodegas = [
    bod("b4", "B-4", { propietario: vinculo("u10", "10", { tipoUnidad: "DEPARTAMENTO" }) }),
  ];

  it("ordena por estado (pendientes primero) y tipo", () => {
    const bienes = construirBienes({ estacionamientos, bodegas, unidades });
    expect(bienes.map((b) => b.key)).toEqual([
      "ESTACIONAMIENTO:ev1",
      "ESTACIONAMIENTO:e3",
      "BODEGA:b4",
      "ESTACIONAMIENTO:e1",
      "ESTACIONAMIENTO:ev2",
    ]);
    expect(bienes.map((b) => b.estado)).toEqual([
      "SIN_ASIGNAR",
      "USO_SIN_DUENO",
      "CON_DUENO",
      "CON_DUENO",
      "CONDOMINIO",
    ]);
  });

  it("marca arrendable solo con dueño y sin ser de visitas", () => {
    const bienes = construirBienes({ estacionamientos, bodegas, unidades });
    const porNombre = Object.fromEntries(bienes.map((b) => [b.nombre, b]));

    expect(porNombre["E-1"].arrendable).toBe(true);
    expect(porNombre["E-1"].arrendado).toBe(false);
    expect(porNombre["E-3"].arrendable).toBe(false);
    expect(porNombre["E-3"].casaUso.numero).toBe("2");
    expect(porNombre["B-4"].arrendable).toBe(true);
    expect(porNombre["EV-1"].esVisita).toBe(true);
    expect(porNombre["EV-1"].arrendable).toBe(false);
    expect(porNombre["EV-2"].esCondominio).toBe(true);
    expect(porNombre["EV-2"].arrendable).toBe(false);
  });

  it("enriquece el dueño con el catálogo de unidades si el vínculo no trae tipo", () => {
    const bienes = construirBienes({
      estacionamientos: [
        est("e1", "E-1", {
          propietario: { ...vinculo("u10", "10"), tipoUnidad: null },
        }),
      ],
      unidades,
    });
    expect(bienes[0].duenoTipo).toBe("DEPARTAMENTO");
    expect(textoDuenoBien(bienes[0])).toBe("Depto 10");
  });

  it("ignora bienes inactivos", () => {
    const bienes = construirBienes({
      estacionamientos: [est("e1", "E-1", { activo: false })],
      unidades,
    });
    expect(bienes).toEqual([]);
  });
});

describe("resumen y pendientes", () => {
  const bienes = construirBienes({
    estacionamientos: [
      est("e1", "E-1", { propietario: vinculo("u2", "2") }),
      est("e2", "E-2"),
      est("e3", "E-3", { arrendatarioEfectivo: vinculo("u2", "2") }),
      est("ev1", "EV-1", {
        propietario: vinculo("cond", "CONDOMINIO", { tipoUnidad: "CONDOMINIO" }),
      }),
    ],
    bodegas: [bod("b1", "B-1", { propietario: vinculo("u1", "1") })],
    unidades,
  });

  it("cuenta los cuatro estados", () => {
    expect(resumenBienes(bienes)).toMatchObject({
      total: 5,
      sinAsignar: 1,
      usoSinDueno: 1,
      conDueno: 2,
      condominio: 1,
      pendientes: 2,
      arrendables: 2,
      arrendados: 0,
    });
  });

  it("marca arrendados a los que tienen arrendatario vigente y dueño", () => {
    const arrendado = construirBienes({
      estacionamientos: [
        est("e1", "E-1", {
          propietario: vinculo("u2", "2"),
          arrendatarioEfectivo: vinculo("u1", "1"),
        }),
      ],
    });
    expect(resumenBienes(arrendado).arrendados).toBe(1);
    expect(arrendado[0].arrendado).toBe(true);
  });

  it("pendientesBienes devuelve solo los que no tienen dueño", () => {
    expect(pendientesBienes(bienes).map((b) => b.nombre)).toEqual(["E-2", "E-3"]);
  });

  it("contarBienesPendientes sirve para el banner del dashboard", () => {
    expect(
      contarBienesPendientes({
        estacionamientos: [est("e1", "E-1"), est("e2", "E-2")],
        bodegas: [bod("b1", "B-1", { propietario: vinculo("u1", "1") })],
      }),
    ).toBe(2);
  });

  it("etiquetas y severidades de estado", () => {
    expect(labelEstadoBien("CON_DUENO")).toBe("Con dueño");
    expect(severityEstadoBien("USO_SIN_DUENO")).toBe("warn");
    expect(severityEstadoBien(undefined)).toBe("secondary");
  });
});

describe("filtros", () => {
  const bienes = construirBienes({
    estacionamientos: [
      est("e1", "E-1", {
        propietario: vinculo("u2", "2"),
        sectorNombre: "Norte",
        piso: -1,
      }),
      est("e2", "E-2"),
      est("ev1", "EV-1"),
    ],
    bodegas: [
      bod("b1", "B-1", {
        propietario: vinculo("u10", "10", { tipoUnidad: "DEPARTAMENTO" }),
      }),
    ],
    unidades,
  });

  it("filtra por estado, tipo y casa", () => {
    expect(filtrarBienes(bienes, { estado: "SIN_ASIGNAR" }).map((b) => b.nombre)).toEqual([
      "E-2",
      "EV-1",
    ]);
    expect(filtrarBienes(bienes, { tipo: "BODEGA" }).map((b) => b.nombre)).toEqual(["B-1"]);
    expect(filtrarBienes(bienes, { casa: "u10" }).map((b) => b.nombre)).toEqual(["B-1"]);
  });

  it("la casa también encuentra los bienes que esa casa usa sin dueño", () => {
    const uso = construirBienes({
      estacionamientos: [est("e3", "E-3", { arrendatarioEfectivo: vinculo("u2", "2") })],
      unidades,
    });
    expect(filtrarBienes(uso, { casa: "u2" })).toHaveLength(1);
  });

  it("busca con acentos, multi-token y por sector/piso/estado", () => {
    expect(filtrarBienes(bienes, { q: "ESTACIONAMIENTO" })).toHaveLength(3);
    expect(filtrarBienes(bienes, { q: "norte" })).toHaveLength(1);
    expect(filtrarBienes(bienes, { q: "piso -1" })).toHaveLength(1);
    expect(filtrarBienes(bienes, { q: "visitas" }).map((b) => b.nombre)).toEqual(["EV-1"]);
    expect(filtrarBienes(bienes, { q: "condominio" }).map((b) => b.nombre)).toEqual(["EV-1"]);
    expect(filtrarBienes(bienes, { q: "sin asignar" }).map((b) => b.nombre)).toEqual([
      "E-2",
      "EV-1",
    ]);
    expect(filtrarBienes(bienes, { q: "e-1 2" }).map((b) => b.nombre)).toEqual(["E-1"]);
    expect(filtrarBienes(bienes, { q: "norte e-1" })).toHaveLength(1);
    expect(filtrarBienes(bienes, { q: "bodega 10" }).map((b) => b.nombre)).toEqual(["B-1"]);
  });
});

describe("paginación", () => {
  const lista = Array.from({ length: 60 }, (_, i) => ({ nombre: `E-${i + 1}` }));

  it("pagina de 25 y acota la página al rango", () => {
    const p1 = paginarBienes(lista, 1);
    expect(p1.items).toHaveLength(25);
    expect(p1.paginas).toBe(3);
    expect(p1.first).toBe(0);

    const p3 = paginarBienes(lista, 3);
    expect(p3.items).toHaveLength(10);
    expect(p3.first).toBe(50);

    expect(paginarBienes(lista, 99).page).toBe(3);
    expect(paginarBienes([], 1).paginas).toBe(1);
  });
});

describe("casas asignables y opciones", () => {
  it("lista casas y departamentos en orden natural con el condominio al final", () => {
    const casas = casasAsignables(unidades);
    expect(casas.map((c) => c.label)).toEqual([
      "Casa 1",
      "Casa 2",
      "Depto 10",
      "Condominio (bienes comunes)",
    ]);
    expect(casas.at(-1).esCondominio).toBe(true);
  });

  it("excluye unidades inactivas y otros tipos", () => {
    const casas = casasAsignables([
      { id: "x", numero: "5", tipo: "CASA", activo: false },
      { id: "y", numero: "6", tipo: "OTRO", activo: true },
    ]);
    expect(casas).toEqual([]);
  });

  it("arma opciones de casa únicas a partir de los bienes", () => {
    const bienes = construirBienes({
      estacionamientos: [
        est("e1", "E-1", { propietario: vinculo("u2", "2") }),
        est("e2", "E-2", { propietario: vinculo("u2", "2") }),
      ],
      bodegas: [bod("b1", "B-1", { arrendatarioEfectivo: vinculo("u1", "1") })],
      unidades,
    });
    expect(opcionesCasaBienes(bienes).map((o) => o.label)).toEqual(["Casa 1", "Casa 2"]);
  });

  it("textoUsoBien resume casa y vigencia", () => {
    const bien = construirBienes({
      estacionamientos: [
        est("e1", "E-1", {
          propietario: vinculo("u2", "2"),
          arrendatarioEfectivo: vinculo("u1", "1", {
            fechaInicio: "2026-11-25",
            fechaFin: "2027-01-23",
          }),
        }),
      ],
      unidades,
    })[0];
    expect(textoUsoBien(bien)).toBe("Casa 1 · 25 nov 2026 → 23 ene 2027");
  });
});
