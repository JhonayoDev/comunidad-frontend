/**
 * Semántica de `meta.permiso`/`meta.permisos` replicada del guard del router
 * (`src/router/index.js:655-668`). `meta.permiso` tiene precedencia sobre
 * `meta.permisos`; sin meta de permiso la ruta no exige permisos.
 */
export function cumplePermisoRuta(meta, permisos) {
  const routePermiso = meta?.permiso;
  const routePermisos = meta?.permisos;
  const necesitaPermiso = !!(routePermiso || routePermisos?.length);
  if (!necesitaPermiso) return true;
  const userPermisos = permisos || [];
  return routePermiso
    ? userPermisos.includes(routePermiso)
    : routePermisos.some((p) => userPermisos.includes(p));
}
