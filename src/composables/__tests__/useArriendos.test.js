import { describe, it, expect, beforeEach, vi } from "vitest";
import { useArriendos } from "@/composables/useArriendos";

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

const vinculo = (unidadId, unidadNumero, vinculoId, extra = {}) => ({
  vinculoId,
  unidadId,
  unidadNumero,
  tipoUnidad: "CASA",
  fechaInicio: "2026-11-25",
  fechaFin: null,
  ...extra,
});

const estacionamiento = (id, extra = {}) => ({
  id,
  nombre: "E-1",
  piso: null,
  sectorNombre: null,
  activo: true,
  propietario: vinculo("u2", "2", "vp1"),
  arrendatarioEfectivo: null,
  arrendatariosFuturos: [],
  ...extra,
});

function prepararListados() {
  unidadesService.getUnidades.mockResolvedValue(ok(unidades));
  estacionamientosService.getEstacionamientos.mockResolvedValue(
    ok([estacionamiento("e1")]),
  );
  bodegasService.getBodegas.mockResolvedValue(ok([]));
}

beforeEach(() => {
  permisos = ["UNIDAD_VER", "UNIDAD_EDITAR"];
  vi.clearAllMocks();
  prepararListados();
});

describe("useArriendos · carga", () => {
  it("carga unidades y bienes en paralelo y arma los tratos", async () => {
    estacionamientosService.getEstacionamientos.mockResolvedValue(
      ok([
        estacionamiento("e1", {
          arrendatarioEfectivo: vinculo("u1", "1", "va1", {
            fechaInicio: "2026-01-01",
            fechaFin: "2026-12-31",
          }),
        }),
      ]),
    );

    const a = useArriendos();
    await a.cargar();

    expect(a.cargando.value).toBe(false);
    expect(a.errorCarga.value).toBeNull();
    expect(a.tratos.value).toHaveLength(1);
    expect(a.tratos.value[0]).toMatchObject({
      recursoNombre: "E-1",
      duenoNumero: "2",
      arrendatarioNumero: "1",
    });
    expect(a.resumen.value).toMatchObject({ tratos: 1, bienes: 1, vigentes: 1 });
    expect(a.casas.value.map((c) => c.numero)).toEqual(["2"]);
    expect(a.unidadesVivienda.value.map((u) => u.numero)).toEqual(["1", "2"]);
  });

  it("separa los tratos sin dueño y no los cuenta como contratos", async () => {
    estacionamientosService.getEstacionamientos.mockResolvedValue(
      ok([
        estacionamiento("e2", {
          nombre: "E-2",
          propietario: null,
          arrendatarioEfectivo: vinculo("u1", "1", "va2"),
        }),
      ]),
    );

    const a = useArriendos();
    await a.cargar();

    expect(a.tratos.value).toHaveLength(1);
    expect(a.tratosValidos.value).toHaveLength(0);
    expect(a.tratosSinDueno.value).toHaveLength(1);
    expect(a.tratosSinDueno.value[0].sinDueno).toBe(true);
    expect(a.resumen.value.tratos).toBe(0);
    expect(a.resumen.value.sinPropietario).toBe(1);
    expect(a.bienesSinPropietario.value.map((b) => b.nombre)).toEqual(["E-2"]);
  });

  it("degrada con aviso si falla un listado auxiliar", async () => {
    estacionamientosService.getEstacionamientos.mockRejectedValue(
      new Error("403"),
    );
    const a = useArriendos();
    await a.cargar();

    expect(a.errorCarga.value).toBeNull();
    expect(a.advertencias.value).toHaveLength(1);
    expect(a.advertencias.value[0]).toContain("estacionamientos");
    expect(a.tratos.value).toHaveLength(0);
  });

  it("corta la carga si fallan las unidades (listado crítico)", async () => {
    unidadesService.getUnidades.mockRejectedValue(
      Object.assign(new Error("No autorizado"), {
        response: { status: 403, data: { message: "Sin permiso" } },
      }),
    );
    const a = useArriendos();
    await a.cargar();

    expect(a.errorCarga.value).toBe("Sin permiso");
    expect(a.cargando.value).toBe(false);
  });
});

describe("useArriendos · registrar", () => {
  it("rechaza arrendar un bien sin dueño sin llamar al backend", async () => {
    estacionamientosService.getEstacionamientos.mockResolvedValue(
      ok([estacionamiento("e1", { propietario: null })]),
    );
    const a = useArriendos();
    await a.cargar();

    await expect(
      a.registrar({
        tipo: "ESTACIONAMIENTO",
        recursoId: "e1",
        unidadId: "u1",
        fechaInicio: "2026-12-01",
        fechaFin: null,
      }),
    ).rejects.toThrow(/dueño/);
    expect(estacionamientosService.vincular).not.toHaveBeenCalled();
  });

  it("envía ARRENDATARIO y refresca solo el bien afectado", async () => {
    const a = useArriendos();
    await a.cargar();

    const actualizado = estacionamiento("e1", {
      arrendatarioEfectivo: vinculo("u1", "1", "va1", {
        fechaInicio: "2026-12-01",
        fechaFin: "2027-01-30",
      }),
    });
    estacionamientosService.vincular.mockResolvedValue(ok({ id: "va1" }));
    estacionamientosService.getEstacionamiento.mockResolvedValue(ok(actualizado));

    await a.registrar({
      tipo: "ESTACIONAMIENTO",
      recursoId: "e1",
      unidadId: "u1",
      fechaInicio: "2026-12-01",
      fechaFin: "2027-01-30",
    });

    expect(estacionamientosService.vincular).toHaveBeenCalledWith("cid-1", "e1", {
      tipo: "ARRENDATARIO",
      unidadId: "u1",
      fechaInicio: "2026-12-01",
      fechaFin: "2027-01-30",
    });
    expect(estacionamientosService.getEstacionamiento).toHaveBeenCalledTimes(1);
    expect(estacionamientosService.getEstacionamientos).toHaveBeenCalledTimes(1);
    expect(a.tratos.value[0].vinculoId).toBe("va1");
  });

  it("registra en bodegas con el servicio correcto y sin término", async () => {
    bodegasService.getBodegas.mockResolvedValue(
      ok([
        {
          ...estacionamiento("b1"),
          nombre: "B-1",
        },
      ]),
    );
    const a = useArriendos();
    await a.cargar();

    bodegasService.vincular.mockResolvedValue(ok({ id: "vb1" }));
    bodegasService.getBodega.mockResolvedValue(ok({ ...estacionamiento("b1"), nombre: "B-1" }));

    await a.registrar({
      tipo: "BODEGA",
      recursoId: "b1",
      unidadId: "u1",
      fechaInicio: "2026-12-01",
      fechaFin: null,
    });

    expect(bodegasService.vincular).toHaveBeenCalledWith("cid-1", "b1", {
      tipo: "ARRENDATARIO",
      unidadId: "u1",
      fechaInicio: "2026-12-01",
      fechaFin: null,
    });
    expect(estacionamientosService.vincular).not.toHaveBeenCalled();
  });

  it("si el refresco falla conserva la lista y no propaga el error", async () => {
    estacionamientosService.getEstacionamientos.mockResolvedValue(
      ok([
        estacionamiento("e1", {
          arrendatarioEfectivo: vinculo("u1", "1", "va0"),
        }),
      ]),
    );
    const a = useArriendos();
    await a.cargar();
    expect(a.tratos.value).toHaveLength(1);
    estacionamientosService.vincular.mockResolvedValue(ok({ id: "va1" }));
    estacionamientosService.getEstacionamiento.mockRejectedValue(
      new Error("timeout"),
    );

    await expect(
      a.registrar({
        tipo: "ESTACIONAMIENTO",
        recursoId: "e1",
        unidadId: "u1",
        fechaInicio: "2026-12-01",
        fechaFin: null,
      }),
    ).resolves.toBeTruthy();
    expect(a.tratos.value).toHaveLength(1);
  });
});

describe("useArriendos · terminar e historial", () => {
  it("desactiva el vínculo y refresca el bien", async () => {
    estacionamientosService.getEstacionamientos.mockResolvedValue(
      ok([
        estacionamiento("e1", {
          arrendatarioEfectivo: vinculo("u1", "1", "va1"),
        }),
      ]),
    );
    const a = useArriendos();
    await a.cargar();
    const trato = a.tratos.value[0];

    estacionamientosService.desvincular.mockResolvedValue(ok(null));
    estacionamientosService.getEstacionamiento.mockResolvedValue(ok(estacionamiento("e1")));

    await a.terminar(trato);

    expect(estacionamientosService.desvincular).toHaveBeenCalledWith(
      "cid-1",
      "e1",
      "va1",
    );
    expect(a.tratos.value).toHaveLength(0);
  });

  it("devuelve el timeline del bien", async () => {
    const a = useArriendos();
    await a.cargar();
    estacionamientosService.vinculos.mockResolvedValue(
      ok([{ id: "va1", tipo: "ARRENDATARIO", unidadNumero: "1" }]),
    );

    const timeline = await a.historial({
      tipo: "ESTACIONAMIENTO",
      recursoId: "e1",
    });

    expect(estacionamientosService.vinculos).toHaveBeenCalledWith("cid-1", "e1");
    expect(timeline).toHaveLength(1);
  });
});

describe("useArriendos · permisos", () => {
  it("sin UNIDAD_EDITAR la vista es solo lectura", async () => {
    permisos = ["UNIDAD_VER"];
    const a = useArriendos();
    await a.cargar();
    expect(a.puedeVer.value).toBe(true);
    expect(a.puedeEditar.value).toBe(false);
  });

  it("sin UNIDAD_VER no hace peticiones y avisa del permiso faltante", async () => {
    permisos = [];
    const a = useArriendos();
    await a.cargar();

    expect(a.puedeVer.value).toBe(false);
    expect(a.errorCarga.value).toContain("no tiene permiso");
    expect(unidadesService.getUnidades).not.toHaveBeenCalled();
    expect(estacionamientosService.getEstacionamientos).not.toHaveBeenCalled();
    expect(bodegasService.getBodegas).not.toHaveBeenCalled();
  });
});
