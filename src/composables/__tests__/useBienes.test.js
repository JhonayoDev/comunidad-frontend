import { describe, it, expect, beforeEach, vi } from "vitest";
import { useBienes } from "@/composables/useBienes";

let permisos = ["UNIDAD_VER", "UNIDAD_EDITAR"];

vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => ({
    condominioActualId: "cid-1",
    permisos,
  }),
}));

vi.mock("@/services/unidadesService", () => ({
  unidadesService: { getUnidades: vi.fn() },
}));
vi.mock("@/services/estacionamientosService", () => ({
  estacionamientosService: {
    getEstacionamientos: vi.fn(),
    getEstacionamiento: vi.fn(),
    vinculos: vi.fn(),
    vincular: vi.fn(),
    desvincular: vi.fn(),
  },
}));
vi.mock("@/services/bodegasService", () => ({
  bodegasService: {
    getBodegas: vi.fn(),
    getBodega: vi.fn(),
    vinculos: vi.fn(),
    vincular: vi.fn(),
    desvincular: vi.fn(),
  },
}));

import { unidadesService } from "@/services/unidadesService";
import { estacionamientosService } from "@/services/estacionamientosService";
import { bodegasService } from "@/services/bodegasService";

const ok = (data) => ({ data });

const unidades = [
  { id: "u1", numero: "1", tipo: "CASA", activo: true },
  { id: "u2", numero: "2", tipo: "CASA", activo: true },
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

const estacionamiento = (id, extra = {}) => ({
  id,
  nombre: `E-${id}`,
  piso: null,
  sectorNombre: null,
  activo: true,
  propietario: null,
  arrendatarioEfectivo: null,
  arrendatariosFuturos: [],
  ...extra,
});

function prepararListados() {
  unidadesService.getUnidades.mockResolvedValue(ok(unidades));
  estacionamientosService.getEstacionamientos.mockResolvedValue(
    ok([
      estacionamiento("1", { propietario: vinculo("u2", "2") }),
      estacionamiento("2"),
      estacionamiento("3", { arrendatarioEfectivo: vinculo("u2", "2") }),
    ]),
  );
  bodegasService.getBodegas.mockResolvedValue(
    ok([estacionamiento("4", { nombre: "B-4" })]),
  );
}

beforeEach(() => {
  permisos = ["UNIDAD_VER", "UNIDAD_EDITAR"];
  vi.clearAllMocks();
  prepararListados();
  estacionamientosService.vincular.mockResolvedValue(ok({ ok: true }));
  bodegasService.vincular.mockResolvedValue(ok({ ok: true }));
  estacionamientosService.desvincular.mockResolvedValue(ok({ ok: true }));
  bodegasService.desvincular.mockResolvedValue(ok({ ok: true }));
  estacionamientosService.getEstacionamiento.mockImplementation((cid, id) =>
    Promise.resolve(ok(estacionamiento(id))),
  );
  bodegasService.getBodega.mockImplementation((cid, id) =>
    Promise.resolve(ok(estacionamiento(id, { nombre: "B-4" }))),
  );
});

const bienPorNombre = (p, nombre) =>
  p.bienes.value.find((b) => b.nombre === nombre);

describe("useBienes - carga", () => {
  it("carga unidades, estacionamientos y bodegas y calcula el resumen", async () => {
    const p = useBienes();
    await p.cargar();

    expect(unidadesService.getUnidades).toHaveBeenCalledWith("cid-1");
    expect(estacionamientosService.getEstacionamientos).toHaveBeenCalledWith("cid-1");
    expect(bodegasService.getBodegas).toHaveBeenCalledWith("cid-1");
    expect(p.cargando.value).toBe(false);
    expect(p.resumen.value).toMatchObject({
      total: 4,
      sinAsignar: 2,
      usoSinDueno: 1,
      conDueno: 1,
      pendientes: 3,
    });
    expect(p.pendientes.value).toHaveLength(3);
  });

  it("sin UNIDAD_VER no consulta y muestra el aviso", async () => {
    permisos = [];
    const p = useBienes();
    await p.cargar();

    expect(unidadesService.getUnidades).not.toHaveBeenCalled();
    expect(p.puedeVer.value).toBe(false);
    expect(p.puedeEditar.value).toBe(false);
    expect(p.errorCarga.value).toContain("no tiene permiso");
  });

  it("degrada si falla un listado auxiliar", async () => {
    bodegasService.getBodegas.mockRejectedValueOnce(new Error("403"));
    const p = useBienes();
    await p.cargar();

    expect(p.errorCarga.value).toBeNull();
    expect(p.advertencias.value).toHaveLength(1);
    expect(p.advertencias.value[0]).toContain("bodegas");
    expect(p.bienes.value).toHaveLength(3);
  });

  it("expone casas asignables con el condominio al final y la unidad CONDOMINIO", async () => {
    const p = useBienes();
    await p.cargar();

    expect(p.casas.value.map((c) => c.label)).toEqual([
      "Casa 1",
      "Casa 2",
      "Condominio (bienes comunes)",
    ]);
    expect(p.unidadCondominio.value.id).toBe("cond");
  });
});

describe("useBienes - asignar y traspasar", () => {
  it("asigna dueño con PROPIETARIO desde hoy y refresca el bien", async () => {
    const p = useBienes();
    await p.cargar();
    const bien = bienPorNombre(p, "E-2");

    await p.asignarDuenio(bien, "u1", "2026-12-03");

    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "2",
      {
        tipo: "PROPIETARIO",
        unidadId: "u1",
        fechaInicio: "2026-12-03",
        fechaFin: null,
      },
    );
    expect(estacionamientosService.getEstacionamiento).toHaveBeenCalledWith(
      "cid-1",
      "2",
    );
  });

  it("exige una casa dueña", async () => {
    const p = useBienes();
    await p.cargar();
    await expect(p.asignarDuenio(bienPorNombre(p, "E-2"), null)).rejects.toThrow(
      "casa dueña",
    );
    expect(estacionamientosService.vincular).not.toHaveBeenCalled();
  });

  it("traspasa declarando el nuevo PROPIETARIO (el backend cierra al anterior)", async () => {
    const p = useBienes();
    await p.cargar();

    await p.traspasarDuenio(bienPorNombre(p, "E-1"), "u1", "2026-12-03");

    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "1",
      {
        tipo: "PROPIETARIO",
        unidadId: "u1",
        fechaInicio: "2026-12-03",
        fechaFin: null,
      },
    );
  });

  it("marca el bien como del condominio con la unidad CONDOMINIO", async () => {
    const p = useBienes();
    await p.cargar();

    await p.marcarCondominio(bienPorNombre(p, "E-2"), "2026-12-03");

    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "2",
      {
        tipo: "PROPIETARIO",
        unidadId: "cond",
        fechaInicio: "2026-12-03",
        fechaFin: null,
      },
    );
  });

  it("error claro si el condominio no tiene unidad de bienes comunes", async () => {
    unidadesService.getUnidades.mockResolvedValue(ok([unidades[0], unidades[1]]));
    const p = useBienes();
    await p.cargar();

    await expect(p.marcarCondominio(bienPorNombre(p, "E-2"))).rejects.toThrow(
      "bienes comunes",
    );
  });
});

describe("useBienes - convertir uso en propiedad", () => {
  it("desactiva el arrendatario y declara dueño desde el inicio del uso", async () => {
    const p = useBienes();
    await p.cargar();
    const bien = bienPorNombre(p, "E-3");

    await p.convertirEnPropiedad(bien);

    expect(estacionamientosService.desvincular).toHaveBeenCalledWith(
      "cid-1",
      "3",
      "v-u2",
    );
    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "3",
      {
        tipo: "PROPIETARIO",
        unidadId: "u2",
        fechaInicio: "2026-11-25",
        fechaFin: null,
      },
    );
  });

  it("permite elegir otra casa dueña", async () => {
    const p = useBienes();
    await p.cargar();
    const bien = bienPorNombre(p, "E-3");

    await p.convertirEnPropiedad(bien, {
      unidadId: "u1",
      fechaInicio: "2026-12-03",
    });

    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "3",
      {
        tipo: "PROPIETARIO",
        unidadId: "u1",
        fechaInicio: "2026-12-03",
        fechaFin: null,
      },
    );
  });

  it("también desactiva arriendos futuros", async () => {
    const p = useBienes();
    p.estacionamientos.value = [
      estacionamiento("9", {
        arrendatariosFuturos: [
          vinculo("u1", "1", { vinculoId: "vf-1", fechaInicio: "2027-01-01" }),
          vinculo("u2", "2", { vinculoId: "vf-2", fechaInicio: "2027-02-01" }),
        ],
      }),
    ];
    p.unidades.value = unidades;

    const bien = bienPorNombre(p, "E-9");
    await p.convertirEnPropiedad(bien, { unidadId: "u2" });

    expect(estacionamientosService.desvincular).toHaveBeenCalledWith(
      "cid-1",
      "9",
      "vf-1",
    );
    expect(estacionamientosService.desvincular).toHaveBeenCalledWith(
      "cid-1",
      "9",
      "vf-2",
    );
    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "9",
      expect.objectContaining({ tipo: "PROPIETARIO", unidadId: "u2" }),
    );
  });
});

describe("useBienes - acciones en masa", () => {
  it("convierte varios y reporta el que falla sin abortar", async () => {
    const p = useBienes();
    await p.cargar();
    const lista = p.conEstado(p.bienes.value, "USO_SIN_DUENO");
    expect(lista).toHaveLength(1);

    // Segundo bien en uso sin dueño que fallará al declarar propiedad.
    const extra = estacionamiento("10", {
      arrendatarioEfectivo: vinculo("u1", "1"),
    });
    p.estacionamientos.value = [...p.estacionamientos.value, extra];
    const blancos = p.conEstado(p.bienes.value, "USO_SIN_DUENO");
    estacionamientosService.vincular
      .mockResolvedValueOnce(ok({ ok: true }))
      .mockRejectedValueOnce({
        response: { data: { message: "El bien ya tiene dueño" } },
      });

    const resultado = await p.convertirEnPropiedadMasivo(blancos);

    expect(resultado.ok).toHaveLength(1);
    expect(resultado.errores).toHaveLength(1);
    expect(resultado.errores[0].mensaje).toContain("ya tiene dueño");
    expect(p.procesando.value).toBe(false);
  });

  it("asigna la misma casa a varios bienes sin vínculo", async () => {
    const p = useBienes();
    await p.cargar();
    const lista = p.conEstado(p.bienes.value, "SIN_ASIGNAR");

    const resultado = await p.asignarDuenioMasivo(lista, "u1", "2026-12-03");

    expect(resultado.ok).toHaveLength(2);
    expect(resultado.errores).toHaveLength(0);
    expect(estacionamientosService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "2",
      expect.objectContaining({ unidadId: "u1", fechaInicio: "2026-12-03" }),
    );
    expect(bodegasService.vincular).toHaveBeenCalledWith(
      "cid-1",
      "4",
      expect.objectContaining({ unidadId: "u1", fechaInicio: "2026-12-03" }),
    );
  });

  it("el historial pide los vínculos del bien correcto", async () => {
    estacionamientosService.vinculos.mockResolvedValue(ok([{ id: "v1" }]));
    const p = useBienes();
    await p.cargar();

    const historial = await p.historial(bienPorNombre(p, "E-1"));

    expect(estacionamientosService.vinculos).toHaveBeenCalledWith("cid-1", "1");
    expect(historial).toEqual([{ id: "v1" }]);
  });
});
