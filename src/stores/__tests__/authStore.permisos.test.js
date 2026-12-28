import { describe, it, expect, beforeEach, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@/composables/usePushNotifications", () => ({
  usePushNotifications: () => ({
    inicializar: vi.fn(),
    destruir: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/services/permisosService", () => ({
  permisosService: { getPermisos: vi.fn() },
}));

vi.mock("@/services/condominiosService", () => ({
  condominiosService: { getCondominios: vi.fn() },
}));

vi.mock("@/services/api", () => ({
  default: { get: vi.fn() },
}));

vi.mock("@/services/authService", () => ({
  authService: { login: vi.fn(), logout: vi.fn() },
}));

vi.mock("@/utils/refreshCoordinator", () => ({
  refrescarToken: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/utils/refreshScheduler", () => ({
  scheduleProactiveRefresh: vi.fn(),
  clearProactiveRefresh: vi.fn(),
}));

vi.mock("@/utils/tokenBroadcast", () => ({
  emitirSesionCerrada: vi.fn(),
  suscribirseACierreSesion: vi.fn(),
}));

import { useAuthStore } from "@/stores/authStore";
import { permisosService } from "@/services/permisosService";
import { condominiosService } from "@/services/condominiosService";
import api from "@/services/api";

function condominio(id = "cid-1") {
  return {
    id,
    nombre: `Condominio ${id}`,
    rolAcceso: "ADMINISTRADOR",
    tiposParticipacion: [],
    cargo: null,
    cargos: [],
    rolesContextuales: [],
    rolContextual: null,
  };
}

function diferida() {
  let resolve;
  let reject;
  const promesa = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promesa, resolve, reject };
}

describe("authStore — permisos y asegurarPermisos", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.clearAllMocks();
    permisosService.getPermisos.mockReset();
  });

  it("asegurarPermisos carga una vez y cachea por condominio", async () => {
    const auth = useAuthStore();
    auth.condominioActual = condominio("cid-1");
    permisosService.getPermisos.mockResolvedValue({
      data: { permisos: ["A", "B"], rolEnCondominio: "ADMINISTRADOR" },
    });

    await expect(auth.asegurarPermisos()).resolves.toBe(true);

    expect(permisosService.getPermisos).toHaveBeenCalledTimes(1);
    expect(permisosService.getPermisos).toHaveBeenCalledWith("cid-1");
    expect(auth.permisos).toEqual(["A", "B"]);
    expect(auth.permisosRol).toBe("ADMINISTRADOR");

    await expect(auth.asegurarPermisos()).resolves.toBe(true);
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(1);
  });

  it("dos llamadas concurrentes comparten la misma promesa", async () => {
    const auth = useAuthStore();
    auth.condominioActual = condominio("cid-1");
    const d = diferida();
    permisosService.getPermisos.mockReturnValue(d.promesa);

    const p1 = auth.asegurarPermisos();
    const p2 = auth.asegurarPermisos();
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(1);

    d.resolve({ data: { permisos: ["X"], rolEnCondominio: "ADMINISTRADOR" } });
    await expect(Promise.all([p1, p2])).resolves.toEqual([true, true]);
    expect(auth.permisos).toEqual(["X"]);
  });

  it("fallo resuelve false, deja permisos vacíos y permite reintentar", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const auth = useAuthStore();
    auth.condominioActual = condominio("cid-1");
    permisosService.getPermisos.mockRejectedValueOnce(new Error("500"));

    await expect(auth.asegurarPermisos()).resolves.toBe(false);
    expect(auth.permisos).toEqual([]);
    expect(auth.permisosRol).toBeNull();

    permisosService.getPermisos.mockResolvedValueOnce({
      data: { permisos: ["P"], rolEnCondominio: "ADMINISTRADOR" },
    });
    await expect(auth.asegurarPermisos()).resolves.toBe(true);
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(2);
    expect(auth.permisos).toEqual(["P"]);
    errorSpy.mockRestore();
  });

  it("tryRestoreSession con un condominio dispara la carga y asegurarPermisos la espera", async () => {
    const d = diferida();
    permisosService.getPermisos.mockReturnValue(d.promesa);
    condominiosService.getCondominios.mockResolvedValue({
      data: [condominio("cid-1")],
    });
    api.get.mockResolvedValue({
      data: { personaId: "p1", nombre: "Ana", email: "ana@x.cl", roles: ["ADMINISTRADOR"] },
    });

    const auth = useAuthStore();
    await expect(auth.tryRestoreSession()).resolves.toBe(true);
    expect(auth.condominioActualId).toBe("cid-1");
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(1);
    expect(permisosService.getPermisos).toHaveBeenCalledWith("cid-1");

    let resuelto = false;
    const espera = auth.asegurarPermisos().then((v) => {
      resuelto = true;
      return v;
    });
    await Promise.resolve();
    expect(resuelto).toBe(false);

    d.resolve({ data: { permisos: ["X"], rolEnCondominio: "ADMINISTRADOR" } });
    await expect(espera).resolves.toBe(true);
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(1);
    expect(auth.permisos).toEqual(["X"]);
  });

  it("cambiar de condominio y clearSession invalidan la caché", async () => {
    const auth = useAuthStore();
    auth.condominios = [condominio("cid-1"), condominio("cid-2")];
    permisosService.getPermisos.mockResolvedValue({
      data: { permisos: ["A"], rolEnCondominio: "ADMINISTRADOR" },
    });

    auth.seleccionarCondominio("cid-1");
    await expect(auth.asegurarPermisos()).resolves.toBe(true);
    await expect(auth.asegurarPermisos()).resolves.toBe(true);
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(1);

    permisosService.getPermisos.mockResolvedValue({
      data: { permisos: ["B"], rolEnCondominio: "PRESIDENTE" },
    });
    auth.seleccionarCondominio("cid-2");
    await expect(auth.asegurarPermisos()).resolves.toBe(true);
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(2);
    expect(auth.permisos).toEqual(["B"]);

    auth.clearSession();
    auth.condominioActual = condominio("cid-2");
    permisosService.getPermisos.mockResolvedValue({
      data: { permisos: ["C"], rolEnCondominio: "TESORERO" },
    });
    await expect(auth.asegurarPermisos()).resolves.toBe(true);
    expect(permisosService.getPermisos).toHaveBeenCalledTimes(3);
    expect(auth.permisos).toEqual(["C"]);
  });

  it("descarta la respuesta del condominio anterior si hubo cambio en vuelo", async () => {
    const d1 = diferida();
    const d2 = diferida();
    permisosService.getPermisos
      .mockReturnValueOnce(d1.promesa)
      .mockReturnValueOnce(d2.promesa);
    const auth = useAuthStore();
    auth.condominioActual = condominio("cid-1");

    const p1 = auth.fetchPermisos("cid-1");
    auth.condominioActual = condominio("cid-2");
    const p2 = auth.fetchPermisos("cid-2");

    d2.resolve({ data: { permisos: ["NUEVO"], rolEnCondominio: "ADMINISTRADOR" } });
    await expect(p2).resolves.toBe(true);
    expect(auth.permisos).toEqual(["NUEVO"]);
    expect(auth.permisosRol).toBe("ADMINISTRADOR");

    d1.resolve({ data: { permisos: ["VIEJO"], rolEnCondominio: "PRESIDENTE" } });
    await expect(p1).resolves.toBe(false);
    expect(auth.permisos).toEqual(["NUEVO"]);
    expect(auth.permisosRol).toBe("ADMINISTRADOR");
  });

  it("descarta la respuesta que llega después de clearSession", async () => {
    const d = diferida();
    permisosService.getPermisos.mockReturnValue(d.promesa);
    const auth = useAuthStore();
    auth.condominioActual = condominio("cid-1");

    const p = auth.asegurarPermisos();
    auth.clearSession();

    d.resolve({ data: { permisos: ["VIEJO"], rolEnCondominio: "ADMINISTRADOR" } });
    await expect(p).resolves.toBe(false);
    expect(auth.permisos).toEqual([]);
    expect(auth.permisosRol).toBeNull();
  });
});
