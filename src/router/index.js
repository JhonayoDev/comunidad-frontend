import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../stores/authStore";
import {
  RUTAS_COMPARTIDAS,
  contextosDeRuta,
} from "../composables/useNavigation";
import AuthLayout from "../layouts/AuthLayout.vue";

const routes = [
  // Rutas públicas — con AuthLayout como layout compartido
  {
    path: "",
    component: AuthLayout,
    meta: { public: true },
    children: [
      { path: "",                    redirect: "/login" },
      { path: "/login",              name: "Login",          alias: "/auth/login",              component: () => import("../views/auth/LoginView.vue") },
      { path: "/recuperar-password", name: "ForgotPassword",  alias: "/auth/recuperar-password", component: () => import("../views/auth/ForgotPasswordView.vue") },
      { path: "/reset-password",     name: "ResetPassword",   alias: "/auth/reset-password",     component: () => import("../views/auth/ResetPasswordView.vue") },
      { path: "/setup-password",     name: "SetupPassword",   alias: "/auth/setup-password",     component: () => import("../views/auth/SetupPasswordView.vue") },
      { path: "/confirmar-cambio-email", name: "ConfirmarCambioEmail", alias: "/auth/confirmar-cambio-email", component: () => import("../views/auth/ConfirmarCambioEmailView.vue") },
      { path: "/me/verificar-email", name: "VerificarCambioEmail", component: () => import("../views/auth/VerificarCambioEmailView.vue") },
    ],
  },

  // Rutas privadas — con layout principal
  {
    path: "/",
    component: () => import("../layouts/MainLayout.vue"),
    meta: { public: false },
    children: [
      {
        path: "superadmin",
        name: "SuperAdminDashboard",
        component: () =>
          import("../views/superadmin/SuperAdminDashboardView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/planes",
        name: "SaasPlanes",
        component: () => import("../views/superadmin/SaasPlanesView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/auditoria",
        name: "SaasAuditoria",
        component: () => import("../views/superadmin/SaasAuditoriaView.vue"),
        meta: { roles: ["SUPER_ADMIN", "SOPORTE"] },
      },
      {
        path: "superadmin/plantillas",
        name: "SaasPlantillas",
        component: () => import("../views/superadmin/SaasPlantillasView.vue"),
        meta: { roles: ["SUPER_ADMIN", "SOPORTE"] },
      },
      {
        path: "superadmin/reglas-notificacion",
        name: "SaasReglasNotificacion",
        component: () => import("../views/superadmin/SaasReglasNotificacionView.vue"),
        meta: { roles: ["SUPER_ADMIN", "SOPORTE"] },
      },
      {
        path: "superadmin/condominios",
        name: "SaasCondominios",
        component: () => import("../views/superadmin/SaasCondominiosView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/nuevo",
        name: "SaasCrearCondominio",
        component: () => import("../views/superadmin/SaasCrearCondominioView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/:id",
        name: "SaasCondominioDetail",
        component: () => import("../views/superadmin/SaasCondominioDetailView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/:id/setup",
        name: "SaasCondominioSetup",
        component: () => import("../views/superadmin/SaasCondominioSetupView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/:id/usuarios",
        name: "SaasUsuarios",
        component: () => import("../views/superadmin/SaasUsuariosView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/:id/suscripcion",
        name: "SaasSuscripcion",
        component: () => import("../views/superadmin/SaasSuscripcionView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/:id/modulos",
        name: "SaasModulos",
        component: () => import("../views/superadmin/SaasModulosView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      {
        path: "superadmin/condominios/:id/email",
        name: "SaasEmailConfig",
        component: () => import("../views/superadmin/SaasEmailConfigView.vue"),
        meta: { roles: ["SUPER_ADMIN", "SOPORTE"] },
      },
      {
        path: "superadmin/almacenamiento",
        name: "SaasAlmacenamiento",
        component: () => import("../views/superadmin/SaasAlmacenamientoView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      // ── Permisos por cargo (SUPER_ADMIN) ──────────
      {
        path: "superadmin/permisos/cargos",
        name: "CargosPermisos",
        component: () => import("../modules/permisos/views/CargosPermisosView.vue"),
        meta: { roles: ["SUPER_ADMIN"] },
      },
      // ── Compartidas ──────────────────────────────
      {
        path: "notificaciones",
        name: "Notificaciones",
        component: () =>
          import("../views/notificaciones/NotificacionesView.vue"),
      },
      {
        path: "menu",
        name: "Menu",
        component: () => import("../views/menu/MenuView.vue"),
      },
      {
        path: "perfil",
        name: "Perfil",
        component: () => import("../views/residente/PerfilView.vue"),
        meta: {
          roles: [
            "RESIDENTE",
            "ADMINISTRADOR",
            "GUARDIA",
            "TRABAJADOR",
            "PROVEEDOR",
          ],
        },
      },
      {
        path: "permisos",
        name: "MisPermisos",
        component: () => import("../views/admin/permisos/MisPermisosView.vue"),
      },
      // ── Guardia / Admin ───────────────────────────
      {
        path: "encomiendas",
        name: "Encomiendas",
        component: () => import("../views/encomiendas/EncomiendasView.vue"),
        meta: { roles: ["GUARDIA", "ADMINISTRADOR"], cargos: ["ADMINISTRADOR"] },
      },

      // ── Admin ─────────────────────────────────────
      {
        path: "dashboard",
        name: "Dashboard",
        component: () => import("../views/dashboard/AdminDashboardView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "DELEGADO", "ADMINISTRADOR"],
        },
      },
      {
        path: "solicitudes-admin",
        name: "SolicitudesAdmin",
        component: () => import("../views/admin/SolicitudesAdminView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      {
        path: "personas",
        name: "Personas",
        component: () => import("../views/admin/PersonasView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      {
        path: "unidades",
        name: "Unidades",
        component: () => import("../views/admin/UnidadesView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      {
        path: "arriendos",
        name: "Arriendos",
        component: () => import("../views/admin/ArriendosView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      {
        path: "bienes",
        name: "Bienes",
        component: () => import("../views/admin/BienesView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      // ── Wizard de configuración del condominio (admin) ─────────────
      {
        path: "setup",
        name: "Setup",
        redirect: () => ({ name: "SetupUnidades" }),
        component: () => import("../views/setup/SetupLayout.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
        children: [
          {
            path: "unidades",
            name: "SetupUnidades",
            component: () => import("../views/setup/SetupUnidadesView.vue"),
          },
          {
            path: "sectores",
            name: "SetupSectores",
            component: () => import("../views/setup/SetupSectoresView.vue"),
          },
          {
            path: "pisos",
            name: "SetupPisos",
            component: () => import("../views/setup/SetupPisosView.vue"),
          },
          {
            path: "estacionamientos",
            name: "SetupEstacionamientos",
            component: () => import("../views/setup/SetupEntidadesView.vue"),
            props: { entidad: "estacionamiento" },
          },
          {
            path: "bodegas",
            name: "SetupBodegas",
            component: () => import("../views/setup/SetupEntidadesView.vue"),
            props: { entidad: "bodega" },
          },
          {
            path: "planilla",
            name: "SetupPlanilla",
            component: () => import("../views/setup/SetupPlanillaView.vue"),
          },
          {
            path: "accesos",
            name: "SetupAccesos",
            component: () => import("../views/setup/SetupAccesosView.vue"),
          },
          {
            path: "areas-comunes",
            name: "SetupAreasComunes",
            component: () => import("../views/setup/SetupAreasComunesView.vue"),
          },
        ],
      },
      // ── Finanzas (rol/cargo + permiso) ─────────────
      {
        path: "finanzas",
        name: "FinanzasDashboard",
        component: () => import("../views/finanzas/FinanzasDashboardView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "DASHBOARD_TESORERO" },
      },
      {
        path: "finanzas/gastos",
        name: "Gastos",
        component: () => import("../views/finanzas/GastosView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "GASTO_VER" },
      },
      {
        path: "finanzas/cuentas",
        name: "Cuentas",
        component: () => import("../views/finanzas/CuentasView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "CUENTA_VER" },
      },
      {
        path: "gastos-comunes",
        name: "GastosComunes",
        component: () => import("../views/finanzas/GastosComunesView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "FINANZA_VER" },
      },
      {
        path: "finanzas/cargos",
        name: "CargosAdicionales",
        component: () => import("../views/finanzas/CargosAdicionalesView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "CARGO_ADICIONAL_VER" },
      },
      {
        path: "finanzas/ledger",
        name: "Ledger",
        component: () => import("../views/finanzas/LedgerView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "LEDGER_VER" },
      },
      {
        path: "finanzas/pagos",
        name: "Pagos",
        component: () => import("../views/finanzas/PagosView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "PAGO_RESIDENTE_VER" },
      },
      {
        path: "finanzas/plantillas",
        name: "PlantillasGasto",
        component: () => import("../views/finanzas/PlantillasGastoView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "PLANTILLA_GASTO_VER" },
      },
      {
        path: "finanzas/categorias",
        name: "Categorias",
        component: () => import("../views/finanzas/CategoriasView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "TESORERO", "ADMINISTRADOR"], permiso: "CATEGORIA_VER" },
      },
      // ── Gestión (cargos) ──────────────────────────
      {
        path: "miembros",
        name: "Miembros",
        component: () => import("../views/gestion/MiembrosView.vue"),
        meta: { cargos: ["PRESIDENTE", "SECRETARIO"] },
      },
      {
        path: "anuncios",
        name: "Anuncios",
        component: () => import("../views/gestion/AnunciosView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      {
        path: "notificaciones/plantillas",
        name: "PlantillasNotificacion",
        component: () =>
          import("../views/admin/PlantillasNotificacionView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["ADMINISTRADOR"] },
      },
      {
        path: "casos-admin",
        name: "CasosAdmin",
        component: () => import("../views/gestion/CasosAdminView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      // ── Personal ────────────────────────────────────
      {
        path: "personal",
        name: "Personal",
        component: () => import("../views/admin/PersonalView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"] },
      },
      // ── Reglas de Notificación ──────────────────────
      {
        path: "notificaciones/reglas",
        name: "ReglasNotificacion",
        component: () => import("../views/gestion/ReglasNotificacionView.vue"),
        meta: { roles: ["ADMINISTRADOR"], cargos: ["ADMINISTRADOR"] },
      },
      // ── Almacenamiento (Admin Config) ──────────────
      {
        path: "configuracion-almacenamiento",
        name: "ConfiguracionAlmacenamiento",
        component: () => import("../views/admin/ConfiguracionAlmacenamientoView.vue"),
        meta: { roles: ["ADMINISTRADOR", "SUPER_ADMIN"], cargos: ["ADMINISTRADOR"], permiso: "ALMACENAMIENTO_CONFIGURAR" },
      },
      // ── Archivos ───────────────────────────────────
      {
        path: "archivos",
        name: "Archivos",
        component: () => import("../views/storage/ArchivosView.vue"),
        meta: {
          roles: ["ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "TESORERO", "ADMINISTRADOR"],
        },
      },
      // ── Guardia ───────────────────────────────────
      {
        path: "guardia",
        name: "GuardiaDashboard",
        component: () => import("../views/dashboard/GuardiaDashboardView.vue"),
        meta: { roles: ["GUARDIA"] },
      },
      {
        path: "porton",
        name: "Porton",
        component: () => import("../views/visitas/PortonView.vue"),
        meta: { roles: ["GUARDIA", "ADMINISTRADOR"], cargos: ["PRESIDENTE", "ADMINISTRADOR"] },
      },
      {
        path: "visitas",
        name: "Visitas",
        component: () => import("../views/visitas/VisitasView.vue"),
        meta: { roles: ["GUARDIA", "ADMINISTRADOR"], cargos: ["PRESIDENTE", "ADMINISTRADOR"] },
      },
      {
        path: "visitas/busqueda",
        name: "BusquedaDetalle",
        component: () => import("../views/visitas/BusquedaDetalleView.vue"),
        meta: { roles: ["GUARDIA", "ADMINISTRADOR"], cargos: ["PRESIDENTE", "ADMINISTRADOR"] },
      },
      {
        path: "visitas/nueva",
        name: "RegistrarVisita",
        component: () => import("../views/visitas/RegistrarVisitaView.vue"),
        meta: { roles: ["GUARDIA", "ADMINISTRADOR"], cargos: ["PRESIDENTE", "ADMINISTRADOR"] },
      },
      {
        path: "solicitudes",
        name: "Solicitudes",
        component: () => import("../views/common/EnConstruccionView.vue"),
        props: { modulo: "Solicitudes" },
        meta: { roles: ["GUARDIA"] },
      },
      {
        path: "escanear",
        name: "Escanear",
        component: () => import("../views/common/EnConstruccionView.vue"),
        props: { modulo: "Escanear" },
        meta: { roles: ["GUARDIA"] },
      },
      {
        path: "bitacora",
        name: "Bitacora",
        component: () => import("../views/guardia/BitacoraView.vue"),
        meta: {
          roles: ["GUARDIA", "ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "DELEGADO", "ADMINISTRADOR"],
        },
      },
      {
        path: "bitacora/checklist",
        name: "ChecklistTemplates",
        component: () => import("../views/guardia/ChecklistTemplatesView.vue"),
        meta: {
          roles: ["GUARDIA", "ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      {
        path: "autorizaciones",
        name: "Autorizaciones",
        component: () => import("../views/guardia/AutorizacionesView.vue"),
        meta: {
          roles: ["GUARDIA", "ADMINISTRADOR"],
          cargos: ["PRESIDENTE", "SECRETARIO", "ADMINISTRADOR"],
        },
      },
      // ── Portales contextuales (rol por condominio) ─
      {
        path: "trabajador",
        name: "TrabajadorDashboard",
        component: () =>
          import("../views/dashboard/TrabajadorDashboardView.vue"),
        meta: { roles: ["TRABAJADOR"] },
      },
      {
        path: "proveedor",
        name: "ProveedorDashboard",
        component: () =>
          import("../views/dashboard/ProveedorDashboardView.vue"),
        meta: { roles: ["PROVEEDOR"] },
      },
      // ── Residente ─────────────────────────────────
      {
        path: "inicio",
        name: "Inicio",
        component: () => import("../views/residente/InicioView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "mi-unidad",
        name: "MiUnidad",
        component: () => import("../views/dashboard/ResidenteDashboardView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "gestiones",
        name: "Gestiones",
        component: () => import("../views/residente/GestionesView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "mis-encomiendas",
        name: "MisEncomiendas",
        component: () => import("../views/encomiendas/MisEncomiendasView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "mis-autorizaciones",
        name: "MisAutorizaciones",
        component: () => import("../views/residente/MisAutorizacionesView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "mis-deudas",
        name: "MisDeudas",
        component: () => import("../views/residente/MisDeudasView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "mis-solicitudes",
        name: "MisSolicitudes",
        component: () => import("../views/residente/MisSolicitudesView.vue"),
        meta: { roles: ["RESIDENTE"] },
      },
      {
        path: "configuracion",
        name: "Configuracion",
        component: () => import("../views/residente/ConfiguracionView.vue"),
        meta: { roles: ["RESIDENTE", "ADMINISTRADOR", "GUARDIA"] },
      },
    ],
  },

  // ── UI Lab (SOLO desarrollo: no entra al build de producción) ──
  ...(import.meta.env.DEV
    ? [
        {
          path: "/dev/ui-lab",
          name: "UiLab",
          meta: { public: true },
          component: () => import("../dev/ui-lab/UiLabView.vue"),
        },
      ]
    : []),

  { path: "/:pathMatch(.*)*", redirect: "/" },
];

let sessionRestoreAttempted = false;

const router = createRouter({
  history: createWebHistory(),
  routes,
});

function rutaInicial(auth) {
  const rolesGlobales = auth.user?.roles || [];

  if (rolesGlobales.includes("SUPER_ADMIN")) {
    return { name: "SuperAdminDashboard" };
  }
  if (rolesGlobales.includes("SOPORTE")) {
    return { name: "SaasAuditoria" };
  }

  const rol = auth.condominioActualRol || rolesGlobales[0];
  if (rol === "ADMINISTRADOR") return { name: "Dashboard" };
  if (rol === "GUARDIA") return { name: "GuardiaDashboard" };
  if (rol === "TRABAJADOR") return { name: "TrabajadorDashboard" };
  if (rol === "PROVEEDOR") return { name: "ProveedorDashboard" };
  if (rol === "RESIDENTE") {
    // Un residente puede tener además un cargo operativo: sin participación
    // residencial el portal inicial es el de trabajador/proveedor.
    const contextual = auth.condominioActualRolContextual;
    if (contextual === "TRABAJADOR" && !auth.esParticipacionResidencial) {
      return { name: "TrabajadorDashboard" };
    }
    if (contextual === "PROVEEDOR" && !auth.esParticipacionResidencial) {
      return { name: "ProveedorDashboard" };
    }
    return { name: auth.contextDashboard };
  }
  // Fallback seguro: Menu es accesible por todos los autenticados
  return { name: "Menu" };
}

function mismoDestino(to, destino) {
  if (!destino) return false;
  if (destino.name && to.name) return destino.name === to.name;
  if (destino.path && to.path) return destino.path === to.path;
  return false;
}

// Evita que un guard redirija siempre a la misma ruta (Vue Router aborta
// tras 30 redirecciones encadenadas). Menu no tiene restricciones, por lo
// que es el fallback seguro cuando el destino inicial ya es el actual.
function redirigirInicio(auth, to) {
  const inicio = rutaInicial(auth);
  if (!mismoDestino(to, inicio)) return inicio;
  return to.name === "Menu" ? undefined : { name: "Menu" };
}

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  // Intenta restaurar la sesión UNA sola vez al inicio
  // usando la cookie httpOnly del browser
  if (!sessionRestoreAttempted) {
    sessionRestoreAttempted = true;

    if (!auth.isAuthenticated) {
      try {
        await auth.tryRestoreSession();
      } catch (error) {
        console.warn("No fue posible restaurar la sesión", error);
      }
    }
  }

  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: "Login" };
  }

  if (to.name === "Login" && auth.isAuthenticated) {
    return redirigirInicio(auth, to);
  }

  if (to.path === "/" && auth.isAuthenticated) {
    return redirigirInicio(auth, to);
  }

  // Si está autenticado pero sin datos de usuario (ej: sesión restaurada
  // via cookie), mostrar menú como fallback seguro
  if (auth.isAuthenticated && !auth.user?.roles?.length && !to.meta.public) {
    return to.name === "Menu" ? undefined : { name: "Menu" };
  }

  // Espacios de trabajo separados (rol base RESIDENTE con cargo): con un
  // contexto activo solo se accede a las rutas de ese contexto. Perfil,
  // Notificaciones, MisPermisos y Menu quedan compartidos para no perder
  // comunicaciones al cambiar de espacio.
  if (
    auth.condominioActualRol === "RESIDENTE" &&
    !RUTAS_COMPARTIDAS.has(to.name)
  ) {
    const contextosRuta = contextosDeRuta(to.name);
    const contextoActivo = auth.activeContext || "residente";
    if (contextosRuta.length && !contextosRuta.includes(contextoActivo)) {
      return redirigirInicio(auth, to);
    }
  }

  const userRoles = auth.user?.roles || [];
  const routeRoles = to.meta.roles;
  const routeCargos = to.meta.cargos;
  const routePermiso = to.meta.permiso;
  const routePermisos = to.meta.permisos;

  const necesitaRol = routeRoles?.length > 0;
  const necesitaCargo = routeCargos?.length > 0;
  const necesitaPermiso = !!(routePermiso || routePermisos?.length);

  if (!necesitaRol && !necesitaCargo && !necesitaPermiso) return;

  if (necesitaPermiso) {
    await auth.asegurarPermisos();
    const userPermisos = auth.permisos || [];
    const hasPermiso = routePermiso
      ? userPermisos.includes(routePermiso)
      : routePermisos.some((p) => userPermisos.includes(p));
    if (!hasPermiso) return redirigirInicio(auth, to);
    if (!necesitaRol && !necesitaCargo) return;
  }

  const cumpleRol =
    necesitaRol &&
    (routeRoles.some((r) => userRoles.includes(r)) ||
      routeRoles.includes(auth.condominioActualRol) ||
      routeRoles.includes(auth.condominioActualRolContextual) ||
      routeRoles.includes((auth.activeContext || "").toUpperCase()));

  const cumpleCargo =
    necesitaCargo && routeCargos.includes(auth.condominioActualCargo);

  if (cumpleCargo) return;
  if (cumpleRol) return;

  return redirigirInicio(auth, to);
});

export default router;
