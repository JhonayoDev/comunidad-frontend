import { describe, it, expect } from "vitest";
import { cumplePermisoRuta } from "@/utils/permisosRuta";

// Réplica local de la evaluación del guard (src/router/index.js:655-668).
function guardEvaluaPermiso(meta, permisos) {
  const routePermiso = meta?.permiso;
  const routePermisos = meta?.permisos;
  const necesitaPermiso = !!(routePermiso || routePermisos?.length);
  if (!necesitaPermiso) return true;
  const userPermisos = permisos || [];
  return routePermiso
    ? userPermisos.includes(routePermiso)
    : routePermisos.some((p) => userPermisos.includes(p));
}

const MATRIZ = [
  { meta: { roles: ["ADMINISTRADOR"] }, permisos: [], esperado: true },
  { meta: { cajero: true }, permisos: ["FINANZA_VER"], esperado: true },
  { meta: undefined, permisos: ["FINANZA_VER"], esperado: true },
  { meta: null, permisos: undefined, esperado: true },
  { meta: { permisos: [] }, permisos: [], esperado: true },
  { meta: { permiso: "FINANZA_VER" }, permisos: ["FINANZA_VER"], esperado: true },
  { meta: { permiso: "FINANZA_VER" }, permisos: ["OTRO"], esperado: false },
  { meta: { permiso: "FINANZA_VER" }, permisos: [], esperado: false },
  { meta: { permiso: "FINANZA_VER" }, permisos: undefined, esperado: false },
  { meta: { permiso: "FINANZA_VER" }, permisos: null, esperado: false },
  { meta: { permisos: ["A", "B"] }, permisos: ["B"], esperado: true },
  { meta: { permisos: ["A", "B"] }, permisos: ["C"], esperado: false },
  { meta: { permisos: ["A", "B"] }, permisos: [], esperado: false },
  { meta: { permisos: ["A", "B"] }, permisos: undefined, esperado: false },
  // Precedencia de permiso sobre permisos (igual que el guard)
  {
    meta: { permiso: "A", permisos: ["B"] },
    permisos: ["B"],
    esperado: false,
  },
  {
    meta: { permiso: "A", permisos: ["B"] },
    permisos: ["A"],
    esperado: true,
  },
  {
    meta: { permiso: "A", permisos: ["A"] },
    permisos: ["A"],
    esperado: true,
  },
];

describe("cumplePermisoRuta", () => {
  it("coincide con la evaluación del guard en toda la matriz", () => {
    for (const { meta, permisos, esperado } of MATRIZ) {
      expect(cumplePermisoRuta(meta, permisos), JSON.stringify({ meta, permisos })).toBe(
        guardEvaluaPermiso(meta, permisos),
      );
      expect(cumplePermisoRuta(meta, permisos)).toBe(esperado);
    }
  });

  it("no muta meta ni permisos", () => {
    const meta = { permiso: "A", permisos: ["B"] };
    const permisos = ["B"];
    cumplePermisoRuta(meta, permisos);
    expect(meta).toEqual({ permiso: "A", permisos: ["B"] });
    expect(permisos).toEqual(["B"]);
  });
});
