import { describe, it, expect } from "vitest";
import {
  aISOFecha,
  bienesSinPropietario,
  casasDuenas,
  construirTratos,
  desdeISOFecha,
  diasEntre,
  disponibilidadBien,
  estadoTrato,
  etiquetaUnidad,
  filtrarTratos,
  finDesdeDuracion,
  formatearFechaCorta,
  formatearRango,
  paginarTratos,
  recursosArrendablesDeUnidad,
  resumenArriendos,
  separarTratos,
  solapeCon,
  sumarDias,
  unidadesArrendatarias,
  validarTrato,
} from "@/utils/arriendos";

const HOY = "2026-11-25";

const unidad = (numero, extra = {}) => ({
  id: `u-${numero}`,
  numero: String(numero),
  tipo: "CASA",
  activo: true,
  ...extra,
});

const vinculoBien = (numero, vinculoId, extra = {}) => ({
  vinculoId,
  unidadId: `u-${numero}`,
  unidadNumero: String(numero),
  tipoUnidad: "CASA",
  fechaInicio: HOY,
  fechaFin: null,
  ...extra,
});

const estacionamiento = (id, nombre, extra = {}) => ({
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

describe("fechas de arriendos", () => {
  it("convierte sin corrimiento de zona horaria", () => {
    const fecha = desdeISOFecha("2026-11-25");
    expect(fecha.getFullYear()).toBe(2026);
    expect(fecha.getMonth()).toBe(10);
    expect(fecha.getDate()).toBe(25);
    expect(aISOFecha(fecha)).toBe("2026-11-25");
    expect(formatearFechaCorta("2026-11-25")).toBe("25 nov 2026");
  });

  it("suma días y calcula duraciones inclusivas", () => {
    expect(sumarDias("2026-11-25", 1)).toBe("2026-11-26");
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(diasEntre("2026-11-25", "2026-11-25")).toBe(1);
    expect(diasEntre("2026-11-25", "2026-11-26")).toBe(2);
    expect(diasEntre("2026-11-25", null)).toBeNull();
  });

  it("calcula el término de una duración en días (60 días)", () => {
    expect(finDesdeDuracion("2026-11-25", 60)).toBe("2027-01-23");
    expect(diasEntre("2026-11-25", "2027-01-23")).toBe(60);
    expect(finDesdeDuracion("2026-11-25", 1)).toBe("2026-11-25");
    expect(finDesdeDuracion("2026-11-25", 0)).toBeNull();
  });

  it("formatea el rango con y sin término", () => {
    expect(formatearRango("2026-11-25", "2027-01-23")).toBe(
      "25 nov 2026 → 23 ene 2027",
    );
    expect(formatearRango("2026-11-25", null)).toBe("25 nov 2026 · indefinido");
    expect(formatearRango(null, null)).toBe("—");
  });
});

describe("estadoTrato", () => {
  it("distingue vigente, programado y finalizado", () => {
    expect(estadoTrato({ fechaInicio: "2026-11-25", fechaFin: null }, HOY)).toBe(
      "VIGENTE",
    );
    expect(estadoTrato({ fechaInicio: "2026-11-26", fechaFin: null }, HOY)).toBe(
      "PROGRAMADO",
    );
    expect(estadoTrato({ fechaInicio: "2026-11-01", fechaFin: "2026-11-20" }, HOY)).toBe(
      "FINALIZADO",
    );
    expect(estadoTrato({ fechaInicio: "2026-11-01", fechaFin: HOY }, HOY)).toBe(
      "VIGENTE",
    );
  });
});

describe("construirTratos", () => {
  const unidades = [unidad(1), unidad(2), unidad(3)];

  it("una fila por arriendo con casa dueña, arrendataria y fechas", () => {
    const tratos = construirTratos({
      unidades,
      hoy: HOY,
      estacionamientos: [
        estacionamiento("e1", "E-1", {
          propietario: vinculoBien(2, "vp1"),
          arrendatarioEfectivo: vinculoBien(1, "va1"),
        }),
        estacionamiento("e2", "E-2", {
          propietario: vinculoBien(3, "vp2"),
          arrendatariosFuturos: [vinculoBien(1, "va2", { fechaInicio: "2026-12-01" })],
        }),
      ],
      bodegas: [
        { ...estacionamiento("b1", "B-1", {
          propietario: vinculoBien(2, "vp3"),
          arrendatarioEfectivo: vinculoBien(3, "va3", { fechaFin: "2026-12-31" }),
        }) },
      ],
    });

    expect(tratos).toHaveLength(3);
    expect(tratos.map((t) => t.estado)).toEqual([
      "VIGENTE",
      "VIGENTE",
      "PROGRAMADO",
    ]);
    const e1 = tratos.find((t) => t.recursoNombre === "E-1");
    expect(e1).toMatchObject({
      tipo: "ESTACIONAMIENTO",
      tipoLabel: "Estacionamiento",
      duenoNumero: "2",
      arrendatarioNumero: "1",
      vinculoId: "va1",
    });
    const b1 = tratos.find((t) => t.recursoNombre === "B-1");
    expect(b1.tipo).toBe("BODEGA");
    expect(b1.dias).toBe(diasEntre(HOY, "2026-12-31"));
  });

  it("ignora bienes inactivos y vínculos duplicados", () => {
    const efectivo = vinculoBien(1, "va1");
    const tratos = construirTratos({
      unidades,
      hoy: HOY,
      estacionamientos: [
        estacionamiento("e1", "E-1", {
          propietario: vinculoBien(2, "vp1"),
          arrendatarioEfectivo: efectivo,
          arrendatariosFuturos: [efectivo],
        }),
        estacionamiento("e2", "E-2", {
          activo: false,
          propietario: vinculoBien(2, "vp2"),
          arrendatarioEfectivo: vinculoBien(1, "va2"),
        }),
      ],
    });
    expect(tratos).toHaveLength(1);
    expect(tratos[0].recursoNombre).toBe("E-1");
  });

  it("muestra 'Sin propietario' cuando el bien no tiene casa dueña", () => {
    const [trato] = construirTratos({
      unidades,
      hoy: HOY,
      bodegas: [
        {
          ...estacionamiento("b1", "B-1", {
            arrendatarioEfectivo: vinculoBien(1, "va1"),
          }),
        },
      ],
    });
    expect(trato.duenoId).toBeNull();
    expect(trato.duenoNumero).toBeNull();
    expect(trato.textoDueno).toBe("");
  });
});

describe("separarTratos y bienesSinPropietario", () => {
  const unidades = [unidad(1), unidad(2)];

  it("separa los tratos con casa dueña de los usos legacy sin dueño", () => {
    const tratos = construirTratos({
      unidades,
      hoy: HOY,
      estacionamientos: [
        estacionamiento("e1", "E-1", {
          propietario: vinculoBien(2, "vp1"),
          arrendatarioEfectivo: vinculoBien(1, "va1"),
        }),
        estacionamiento("e2", "E-2", {
          arrendatarioEfectivo: vinculoBien(1, "va2"),
        }),
      ],
    });

    const { validos, sinDueno } = separarTratos(tratos);
    expect(validos).toHaveLength(1);
    expect(validos[0]).toMatchObject({
      recursoNombre: "E-1",
      sinDueno: false,
      duenoNumero: "2",
    });
    expect(sinDueno).toHaveLength(1);
    expect(sinDueno[0]).toMatchObject({
      recursoNombre: "E-2",
      sinDueno: true,
      duenoId: null,
    });
  });

  it("lista bienes activos sin dueño, excluyendo EV-* y los que ya tienen propietario", () => {
    const pendientes = bienesSinPropietario({
      unidades,
      estacionamientos: [
        estacionamiento("e1", "E-1", {
          propietario: vinculoBien(2, "vp1"),
        }),
        estacionamiento("ev1", "EV-1"),
        estacionamiento("e2", "E-2", {
          arrendatarioEfectivo: vinculoBien(1, "va1", {
            fechaInicio: "2026-12-01",
          }),
        }),
        estacionamiento("e3", "E-3", { activo: false }),
      ],
      bodegas: [estacionamiento("b1", "B-1")],
    });

    expect(pendientes.map((b) => b.nombre)).toEqual(["B-1", "E-2"]);
    expect(pendientes.find((b) => b.nombre === "E-2")).toMatchObject({
      tipo: "ESTACIONAMIENTO",
      sinDueno: true,
      textoUso: "En uso por casa 1",
    });
  });
});

describe("solapeCon", () => {
  const trato = {
    vinculoId: "va1",
    arrendatarioNumero: "1",
    fechaInicio: "2026-11-25",
    fechaFin: "2026-12-25",
    estado: "VIGENTE",
  };

  it("detecta rangos inclusivos", () => {
    expect(solapeCon([trato], { fechaInicio: "2026-12-25", fechaFin: "2027-01-10" })).toBe(
      trato,
    );
    expect(solapeCon([trato], { fechaInicio: "2026-12-26", fechaFin: "2027-01-10" })).toBeNull();
  });

  it("un trato sin término ocupa hasta el infinito", () => {
    const abierto = { ...trato, fechaFin: null };
    expect(
      solapeCon([abierto], { fechaInicio: "2030-01-01", fechaFin: "2030-02-01" }),
    ).toBe(abierto);
  });

  it("puede ignorar el vínculo que se está editando", () => {
    expect(
      solapeCon([trato], {
        fechaInicio: "2026-11-25",
        fechaFin: "2026-12-25",
        ignorarVinculoId: "va1",
      }),
    ).toBeNull();
  });
});

describe("validarTrato", () => {
  const casas = [unidad(1), unidad(2), unidad(3, { tipo: "DEPARTAMENTO" })];
  const base = {
    duenoId: "u-2",
    tipo: "ESTACIONAMIENTO",
    recursoId: "e1",
    arrendatarioId: "u-1",
    fechaInicio: HOY,
    fechaFin: null,
    casas,
  };

  it("acepta un trato válido", () => {
    expect(validarTrato(base)).toEqual({ valido: true, errores: {} });
  });

  it("exige casa dueña, bien, arrendataria e inicio", () => {
    const { valido, errores } = validarTrato({ casas });
    expect(valido).toBe(false);
    expect(errores.dueno).toBeTruthy();
    expect(errores.recurso).toBeTruthy();
    expect(errores.arrendatario).toBeTruthy();
    expect(errores.fechaInicio).toBeTruthy();
  });

  it("rechaza arrendarse a sí misma y una unidad no residencial", () => {
    expect(
      validarTrato({ ...base, arrendatarioId: "u-2" }).errores.arrendatario,
    ).toContain("sí misma");
    expect(
      validarTrato({
        ...base,
        arrendatarioId: "u-cond",
        casas: [...casas, unidad("cond", { tipo: "CONDOMINIO" })],
      }).errores.arrendatario,
    ).toContain("casas o departamentos");
  });

  it("rechaza un término anterior al inicio", () => {
    expect(
      validarTrato({ ...base, fechaFin: "2026-11-24" }).errores.fechaFin,
    ).toBeTruthy();
  });

  it("rechaza el solape con otro arriendo del mismo bien", () => {
    const { valido, errores } = validarTrato({
      ...base,
      tratosDelBien: [
        {
          vinculoId: "va1",
          arrendatarioNumero: "3",
          fechaInicio: "2026-11-01",
          fechaFin: "2026-12-31",
          estado: "VIGENTE",
        },
      ],
    });
    expect(valido).toBe(false);
    expect(errores.solape).toContain("casa 3");
  });
});

describe("filtrarTratos y paginarTratos", () => {
  const tratos = construirTratos({
    unidades: [unidad(1), unidad(2), unidad(3)],
    hoy: HOY,
    estacionamientos: [
      estacionamiento("e1", "E-1", {
        propietario: vinculoBien(2, "vp1"),
        arrendatarioEfectivo: vinculoBien(1, "va1"),
      }),
      estacionamiento("e2", "E-10", {
        propietario: vinculoBien(3, "vp2"),
        arrendatariosFuturos: [vinculoBien(2, "va2", { fechaInicio: "2026-12-01" })],
      }),
    ],
  });

  it("busca por bien, casa dueña o arrendataria sin acentos", () => {
    expect(filtrarTratos(tratos, { q: "e-10" })).toHaveLength(1);
    expect(filtrarTratos(tratos, { q: "casa 3" })).toHaveLength(1);
    expect(filtrarTratos(tratos, { q: "2" })).toHaveLength(2);
    expect(filtrarTratos(tratos, { q: "noexiste" })).toHaveLength(0);
  });

  it("filtra por estado, tipo y casa dueña", () => {
    expect(filtrarTratos(tratos, { estado: "VIGENTE" })).toHaveLength(1);
    expect(filtrarTratos(tratos, { estado: "PROGRAMADO" })).toHaveLength(1);
    expect(filtrarTratos(tratos, { tipo: "BODEGA" })).toHaveLength(0);
    expect(filtrarTratos(tratos, { duena: "u-2" })).toHaveLength(1);
  });

  it("pagina en cliente", () => {
    const pagina = paginarTratos(tratos, 1, 1);
    expect(pagina.items).toHaveLength(1);
    expect(pagina.total).toBe(2);
    expect(pagina.paginas).toBe(2);
    expect(paginarTratos(tratos, 9, 1).page).toBe(2);
  });
});

describe("casas y bienes arrendables", () => {
  const unidades = [unidad(1), unidad(2), unidad(3, { tipo: "DEPARTAMENTO" })];

  it("solo considera casas con bienes propios y excluye EV-*", () => {
    const casas = casasDuenas({
      unidades,
      estacionamientos: [
        estacionamiento("e1", "E-1", { propietario: vinculoBien(2, "vp1") }),
        estacionamiento("ev1", "EV-1", { propietario: vinculoBien(3, "vp2") }),
        estacionamiento("e2", "E-2"),
      ],
      bodegas: [
        estacionamiento("b1", "B-1", { propietario: vinculoBien(1, "vp3") }),
      ],
    });
    expect(casas.map((c) => c.numero)).toEqual(["1", "2"]);
    expect(casas.find((c) => c.numero === "2").bienes).toBe(1);
  });

  it("los recursos arrendables de una casa excluyen visitas y ajenos", () => {
    const recursos = recursosArrendablesDeUnidad("u-2", {
      estacionamientos: [
        estacionamiento("e1", "E-1", { propietario: vinculoBien(2, "vp1") }),
        estacionamiento("ev1", "EV-9", { propietario: vinculoBien(2, "vp2") }),
        estacionamiento("e2", "E-2", { propietario: vinculoBien(1, "vp3") }),
      ],
      bodegas: [
        { ...estacionamiento("b1", "B-1", { propietario: vinculoBien(2, "vp4") }) },
      ],
    });
    expect(recursos.map((r) => r.nombre)).toEqual(["B-1", "E-1"]);
    expect(recursos.map((r) => r.key)).toEqual(["BODEGA:b1", "ESTACIONAMIENTO:e1"]);
  });

  it("las casas arrendatarias son viviendas activas distintas de la dueña", () => {
    const opciones = unidadesArrendatarias(
      [...unidades, unidad(4, { activo: false }), unidad(5, { tipo: "BODEGA" })],
      "u-2",
    );
    expect(opciones.map((u) => u.numero)).toEqual(["1", "3"]);
  });
});

describe("resumen y disponibilidad", () => {
  it("resume tratos, bienes y arriendos vigentes", () => {
    const tratos = construirTratos({
      unidades: [unidad(1), unidad(2)],
      hoy: HOY,
      estacionamientos: [
        estacionamiento("e1", "E-1", {
          propietario: vinculoBien(2, "vp1"),
          arrendatarioEfectivo: vinculoBien(1, "va1"),
        }),
      ],
      bodegas: [
        { ...estacionamiento("b1", "B-1", { propietario: vinculoBien(2, "vp2") }) },
        { ...estacionamiento("b2", "B-2") },
      ],
    });
    expect(resumenArriendos({ tratos, estacionamientos: [], bodegas: [] }).tratos).toBe(1);
    const resumen = resumenArriendos({
      tratos,
      estacionamientos: [
        estacionamiento("e1", "E-1", {
          propietario: vinculoBien(2, "vp1"),
          arrendatarioEfectivo: vinculoBien(1, "va1"),
        }),
      ],
      bodegas: [
        { ...estacionamiento("b1", "B-1", { propietario: vinculoBien(2, "vp2") }) },
        { ...estacionamiento("b2", "B-2") },
      ],
    });
    expect(resumen).toMatchObject({
      tratos: 1,
      vigentes: 1,
      programados: 0,
      bienes: 3,
      sinPropietario: 1,
      arrendados: 1,
    });
  });

  it("no cuenta los estacionamientos de visitas EV-* como bienes arrendables", () => {
    const resumen = resumenArriendos({
      estacionamientos: [
        estacionamiento("e1", "E-1", { propietario: vinculoBien(2, "vp1") }),
        estacionamiento("ev1", "EV-1"),
        estacionamiento("ev2", "EV-2"),
      ],
      bodegas: [{ ...estacionamiento("b1", "B-1") }],
    });
    expect(resumen).toMatchObject({
      estacionamientos: 1,
      bodegas: 1,
      bienes: 2,
      sinPropietario: 1,
    });
  });

  it("describe la disponibilidad del bien para un trato nuevo", () => {
    const arrendado = {
      arrendatarioEfectivo: vinculoBien(1, "va1", { fechaFin: "2026-12-10" }),
      arrendatariosFuturos: [],
    };
    const disponible = disponibilidadBien(arrendado, HOY);
    expect(disponible.estado).toBe("ARRENDADO");
    expect(disponible.libreDesde).toBe("2026-12-11");

    const libre = disponibilidadBien({}, HOY);
    expect(libre.estado).toBe("LIBRE");
    expect(libre.libreDesde).toBe(HOY);

    const programado = disponibilidadBien(
      {
        arrendatarioEfectivo: null,
        arrendatariosFuturos: [vinculoBien(1, "va2", { fechaInicio: "2026-12-01" })],
      },
      HOY,
    );
    expect(programado.estado).toBe("PROGRAMADO");
    expect(programado.libreDesde).toBeNull();
    expect(programado.texto).toContain("sin fecha de término");

    const programadoConFin = disponibilidadBien(
      {
        arrendatarioEfectivo: null,
        arrendatariosFuturos: [
          vinculoBien(1, "va3", {
            fechaInicio: "2026-12-01",
            fechaFin: "2026-12-31",
          }),
        ],
      },
      HOY,
    );
    expect(programadoConFin.estado).toBe("PROGRAMADO");
    expect(programadoConFin.libreDesde).toBe("2027-01-01");
    expect(programadoConFin.texto).toContain("hasta el 31 dic 2026");
  });

  it("etiqueta casas y departamentos según su tipo", () => {
    expect(etiquetaUnidad("DEPARTAMENTO")).toBe("Depto");
    expect(etiquetaUnidad("CASA")).toBe("Casa");
    expect(etiquetaUnidad(null)).toBe("Casa");
  });
});
