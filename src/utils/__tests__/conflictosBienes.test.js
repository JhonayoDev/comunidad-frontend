import { describe, it, expect } from "vitest";
import {
  BIEN_SIN_DUENO,
  TIPO_BIEN_BODEGA,
  TIPO_BIEN_ESTACIONAMIENTO,
  aplicarDecisionesConflictos,
  bienesDeFila,
  bienesDelCondominio,
  bienesSinDuenio,
  claveBien,
  decisionesCompletas,
  declaracionesDeBienes,
  detectarConflictosBienes,
  esBienPropio,
  resumenBienes,
  resumenBienesDeclarados,
} from "@/utils/conflictosBienes";

function fila(id, casa, extra = {}) {
  return {
    id,
    unidad: String(casa),
    nombre: `Persona ${id}`,
    estacionamientos: [],
    vehiculos: [],
    bodegas: [],
    esNuevo: true,
    ...extra,
  };
}

describe("bienesDeFila", () => {
  it("incluye standalone, estacionamiento del vehículo y bodegas", () => {
    const f = fila(1, 3, {
      estacionamientos: [{ uid: "e1", nombre: "E-3" }],
      vehiculos: [{ uid: "v1", patente: "ABC123", estacionamiento: "E-9" }],
      bodegas: [{ uid: "b1", nombre: "B-3" }],
    });
    expect(bienesDeFila(f)).toEqual([
      { tipo: TIPO_BIEN_ESTACIONAMIENTO, nombre: "E-3", fuente: "estacionamiento", vehiculoUid: null },
      { tipo: TIPO_BIEN_ESTACIONAMIENTO, nombre: "E-9", fuente: "vehiculo", vehiculoUid: "v1" },
      { tipo: TIPO_BIEN_BODEGA, nombre: "B-3", fuente: "bodega", vehiculoUid: null },
    ]);
  });

  it("ignora el estacionamiento del vehículo sin patente", () => {
    const f = fila(1, 3, {
      vehiculos: [{ uid: "v1", patente: " ", estacionamiento: "E-9" }],
    });
    expect(bienesDeFila(f)).toEqual([]);
  });

  it("excluye los vínculos de arriendo registrados (solo declara propiedad)", () => {
    const f = fila(1, 3, {
      estacionamientos: [{ uid: "e1", nombre: "E-3", __tipo: "ARRENDATARIO" }],
      bodegas: [{ uid: "b1", nombre: "B-3", __tipo: "PROPIETARIO" }],
    });
    expect(esBienPropio({ __tipo: "ARRENDATARIO" })).toBe(false);
    expect(esBienPropio({ __tipo: "PROPIETARIO" })).toBe(true);
    expect(esBienPropio({ nombre: "nuevo" })).toBe(true);
    expect(bienesDeFila(f).map((b) => b.nombre)).toEqual(["B-3"]);
  });
});

describe("detectarConflictosBienes", () => {
  it("no reporta conflicto si el bien está en una sola casa (varias personas)", () => {
    const filas = [
      fila(1, 3, { estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    expect(detectarConflictosBienes(filas)).toEqual([]);
  });

  it("detecta el mismo bien en dos casas", () => {
    const filas = [
      fila(1, 2, { estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    const [c] = detectarConflictosBienes(filas);
    expect(c.nombre).toBe("E-3");
    expect(c.tipo).toBe(TIPO_BIEN_ESTACIONAMIENTO);
    expect(c.casas).toEqual(["2", "3"]);
    expect(c.registrado).toBe(false);
  });

  it("normaliza el nombre (mayúsculas y espacios)", () => {
    const filas = [
      fila(1, 2, { estacionamientos: [{ uid: "a", nombre: " e-3 " }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    const conflictos = detectarConflictosBienes(filas);
    expect(conflictos).toHaveLength(1);
    expect(conflictos[0].clave).toBe(claveBien(TIPO_BIEN_ESTACIONAMIENTO, "E-3"));
  });

  it("no mezcla tipos: E-3 estacionamiento y E-3 bodega no chocan", () => {
    const filas = [
      fila(1, 2, { estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { bodegas: [{ uid: "b", nombre: "E-3" }] }),
    ];
    expect(detectarConflictosBienes(filas)).toEqual([]);
  });

  it("marca registrado cuando una de las casas ya lo tiene en el backend", () => {
    const filas = [
      fila(1, 2, { esNuevo: false, estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    const [c] = detectarConflictosBienes(filas);
    expect(c.registrado).toBe(true);
    expect(c.candidatos.find((x) => x.casa === "2").registrado).toBe(true);
  });

  it("ignora filas marcadas para eliminar", () => {
    const filas = [
      fila(1, 2, { marcadoEliminar: true, estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    expect(detectarConflictosBienes(filas)).toEqual([]);
  });

  it("no bloquea un conflicto preexistente entre casas ya registradas", () => {
    const filas = [
      fila(1, 2, { esNuevo: false, estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { esNuevo: false, estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    // El wizard no puede mover propiedad registrada: se corrige en Bienes.
    expect(detectarConflictosBienes(filas)).toEqual([]);
  });
});

describe("detectarConflictosBienes contra el catálogo", () => {
  const catalogo = {
    estacionamientos: [
      {
        id: "e3",
        nombre: "E-3",
        activo: true,
        propietario: { unidadNumero: "2", tipoUnidad: "CASA" },
      },
      {
        id: "ev1",
        nombre: "EV-1",
        activo: true,
        propietario: { unidadNumero: "CONDOMINIO", tipoUnidad: "CONDOMINIO" },
      },
    ],
    bodegas: [
      {
        id: "b4",
        nombre: "B-4",
        activo: true,
        propietario: { unidadNumero: "6", tipoUnidad: "CASA" },
      },
    ],
  };

  it("marca conflicto si la casa declarante no es la dueña registrada", () => {
    const filas = [fila(1, 5, { estacionamientos: [{ uid: "a", nombre: "E-3" }] })];
    const [c] = detectarConflictosBienes(filas, catalogo);
    expect(c.duenoActual).toBe("2");
    expect(c.registrado).toBe(true);
    expect(c.casas).toEqual(["2", "5"]);
    expect(c.candidatos.find((x) => x.casa === "2").registrado).toBe(true);
  });

  it("sin conflicto si la casa declarante es la dueña registrada", () => {
    const filas = [fila(1, 2, { estacionamientos: [{ uid: "a", nombre: "E-3" }] })];
    expect(detectarConflictosBienes(filas, catalogo)).toEqual([]);
  });

  it("trata los bienes del condominio (EV-*) como no asignables a casas", () => {
    const filas = [fila(1, 5, { estacionamientos: [{ uid: "a", nombre: "EV-1" }] })];
    const [c] = detectarConflictosBienes(filas, catalogo);
    expect(c.duenoActual).toBe("CONDOMINIO");
    expect(c.candidatos.find((x) => x.casa === "CONDOMINIO").condominio).toBe(true);

    aplicarDecisionesConflictos(filas, { [c.clave]: { casa: "CONDOMINIO" } }, catalogo);
    expect(filas[0].estacionamientos).toEqual([]);
    expect(detectarConflictosBienes(filas, catalogo)).toEqual([]);
  });

  it("detecta conflictos de bodegas contra el catálogo", () => {
    const filas = [fila(1, 5, { bodegas: [{ uid: "a", nombre: "B-4" }] })];
    const [c] = detectarConflictosBienes(filas, catalogo);
    expect(c.tipo).toBe(TIPO_BIEN_BODEGA);
    expect(c.duenoActual).toBe("6");
  });
});

describe("aplicarDecisionesConflictos", () => {
  it("deja el bien solo en la casa elegida y lo quita del vehículo perdedor", () => {
    const filas = [
      fila(1, 2, { estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, {
        estacionamientos: [{ uid: "b", nombre: "E-3" }],
        vehiculos: [{ uid: "v3", patente: "ABC123", estacionamiento: "E-3" }],
      }),
    ];
    const [c] = detectarConflictosBienes(filas);
    const res = aplicarDecisionesConflictos(filas, { [c.clave]: { casa: "2" } });

    expect(res.resueltos).toBe(1);
    expect(res.quitados).toBe(2);
    expect(filas[0].estacionamientos.map((e) => e.nombre)).toEqual(["E-3"]);
    expect(filas[1].estacionamientos).toEqual([]);
    expect(filas[1].vehiculos[0].estacionamiento).toBe("");
    expect(detectarConflictosBienes(filas)).toEqual([]);
  });

  it("con 'sin dueño' quita el bien de todas las casas nuevas", () => {
    const filas = [
      fila(1, 2, { bodegas: [{ uid: "a", nombre: "B-3" }] }),
      fila(2, 3, { bodegas: [{ uid: "b", nombre: "B-3" }] }),
    ];
    const [c] = detectarConflictosBienes(filas);
    aplicarDecisionesConflictos(filas, { [c.clave]: { casa: BIEN_SIN_DUENO } });
    expect(filas.every((f) => f.bodegas.length === 0)).toBe(true);
  });

  it("nunca modifica una fila ya registrada (traspaso va en Bienes)", () => {
    const filas = [
      fila(1, 2, { esNuevo: false, estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    const [c] = detectarConflictosBienes(filas);
    // La única acción posible con un dueño registrado es quitar la
    // declaración nueva (casa 3); la registrada (casa 2) se conserva.
    aplicarDecisionesConflictos(filas, { [c.clave]: { casa: "2" } });
    expect(filas[0].estacionamientos).toHaveLength(1);
    expect(filas[1].estacionamientos).toEqual([]);
  });

  it("deja pendientes los conflictos sin decisión", () => {
    const filas = [
      fila(1, 2, { estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 3, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    const [c] = detectarConflictosBienes(filas);
    const res = aplicarDecisionesConflictos(filas, {});
    expect(res.resueltos).toBe(0);
    expect(res.pendientes).toHaveLength(1);
    expect(decisionesCompletas([c], {})).toBe(false);
    expect(decisionesCompletas([c], { [c.clave]: { casa: "9" } })).toBe(false);
    expect(decisionesCompletas([c], { [c.clave]: { casa: "3" } })).toBe(true);
    expect(decisionesCompletas([c], { [c.clave]: { casa: BIEN_SIN_DUENO } })).toBe(true);
  });
});

describe("resumen de bienes", () => {
  const estacionamientos = [
    { id: "e1", nombre: "E-1", propietario: { unidadNumero: "1", tipoUnidad: "CASA" } },
    { id: "e2", nombre: "E-3", propietario: null, arrendatarioEfectivo: { unidadNumero: "3" } },
    { id: "ev1", nombre: "EV-1", propietario: { unidadNumero: "CONDOMINIO", tipoUnidad: "CONDOMINIO" } },
    { id: "e4", nombre: "E-4", propietario: null },
  ];
  const bodegas = [
    { id: "b1", nombre: "oficina", propietario: { unidadNumero: "CONDOMINIO", tipoUnidad: "CONDOMINIO" } },
  ];

  it("agrupa las declaraciones por casa en orden natural", () => {
    const filas = [
      fila(1, 10, { estacionamientos: [{ uid: "a", nombre: "E-10" }] }),
      fila(2, 2, {
        estacionamientos: [{ uid: "b", nombre: "E-2" }],
        bodegas: [{ uid: "c", nombre: "B-2" }],
      }),
    ];
    expect(resumenBienesDeclarados(filas)).toEqual([
      { casa: "2", estacionamientos: ["E-2"], bodegas: ["B-2"] },
      { casa: "10", estacionamientos: ["E-10"], bodegas: [] },
    ]);
  });

  it("lista los bienes del condominio (EV-* y oficina)", () => {
    expect(bienesDelCondominio({ estacionamientos, bodegas }).map((b) => b.nombre)).toEqual([
      "EV-1",
      "oficina",
    ]);
  });

  it("detecta los bienes sin dueño ni declaración (E-3 y E-4)", () => {
    const sinDuenio = bienesSinDuenio({ estacionamientos, bodegas }, []);
    expect(sinDuenio.map((b) => b.nombre)).toEqual(["E-3", "E-4"]);
    expect(sinDuenio[0].arrendadoA).toBe("3");
  });

  it("un bien declarado en la planilla deja de estar sin dueño", () => {
    const filas = [fila(1, 3, { estacionamientos: [{ uid: "a", nombre: "E-3" }] })];
    const sinDuenio = bienesSinDuenio({ estacionamientos, bodegas }, filas);
    expect(sinDuenio.map((b) => b.nombre)).toEqual(["E-4"]);
  });

  it("resumenBienes integra por casa, sin dueño, condominio y conflictos", () => {
    const filas = [
      fila(1, 3, { estacionamientos: [{ uid: "a", nombre: "E-3" }] }),
      fila(2, 4, { estacionamientos: [{ uid: "b", nombre: "E-3" }] }),
    ];
    const resumen = resumenBienes(filas, { estacionamientos, bodegas });
    expect(resumen.totalEstacionamientos).toBe(2);
    expect(resumen.totalBodegas).toBe(0);
    expect(resumen.sinDuenio.map((b) => b.nombre)).toEqual(["E-4"]);
    expect(resumen.delCondominio.map((b) => b.nombre)).toEqual(["EV-1", "oficina"]);
    expect(resumen.conflictos).toHaveLength(1);
  });
});
