import { describe, it, expect, vi, beforeEach } from "vitest";
import { defineComponent } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";

const auth = vi.hoisted(() => ({ condominioActualId: "cid-1" }));

vi.mock("@/stores/authStore", () => ({
  useAuthStore: () => auth,
}));

vi.mock("@/services/archivosService", () => ({
  archivosService: {
    listar: vi.fn(),
    solicitarUrl: vi.fn(),
    confirmar: vi.fn(),
    driveUpload: vi.fn(),
    eliminar: vi.fn(),
  },
}));

import { archivosService } from "@/services/archivosService";
import { useArchivos } from "@/composables/useArchivos";

function mountHost() {
  const Host = defineComponent({
    setup() {
      return { ...useArchivos() };
    },
    template: "<div />",
  });
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return mount(Host, {
    global: { plugins: [[VueQueryPlugin, { queryClient: qc }]] },
  });
}

const archivoPdf = { name: "comprobante.pdf", type: "application/pdf", size: 1234 };

describe("useArchivos.subirArchivo", () => {
  let wrapper;
  let fetchMock;

  beforeEach(() => {
    vi.clearAllMocks();
    archivosService.listar.mockResolvedValue({ data: [] });
    archivosService.solicitarUrl.mockResolvedValue({
      data: { fileId: "file-1", uploadUrl: "https://upload.test/x", method: "PUT", proveedor: "R2" },
    });
    archivosService.confirmar.mockResolvedValue({ data: {} });
    archivosService.driveUpload.mockResolvedValue({ data: {} });
    fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    wrapper = mountHost();
  });

  it("envía tamanoBytes solo si size > 0, verifica el PUT y devuelve fileId sin Idempotency-Key", async () => {
    const fileId = await wrapper.vm.subirArchivo({
      archivo: archivoPdf,
      categoria: "FINANZAS",
    });

    expect(fileId).toBe("file-1");
    expect(archivosService.solicitarUrl).toHaveBeenCalledWith("cid-1", {
      categoria: "FINANZAS",
      nombreArchivo: "comprobante.pdf",
      contentType: "application/pdf",
      recursoTipo: null,
      recursoId: null,
      tamanoBytes: 1234,
    });
    expect(archivosService.solicitarUrl.mock.calls[0]).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledWith("https://upload.test/x", {
      method: "PUT",
      body: archivoPdf,
      headers: { "Content-Type": "application/pdf" },
    });
    expect(archivosService.confirmar).toHaveBeenCalledWith("cid-1", {
      fileId: "file-1",
      tamanoBytes: 1234,
    });
  });

  it("omite tamanoBytes si size es 0 en solicitar-url y confirmar", async () => {
    const archivo = { ...archivoPdf, size: 0 };
    const fileId = await wrapper.vm.subirArchivo({ archivo, categoria: "FINANZAS" });

    expect(fileId).toBe("file-1");
    const payloadSolicitud = archivosService.solicitarUrl.mock.calls[0][1];
    expect(payloadSolicitud).not.toHaveProperty("tamanoBytes");
    const payloadConfirmar = archivosService.confirmar.mock.calls[0][1];
    expect(payloadConfirmar).toEqual({ fileId: "file-1" });
  });

  it("rechaza MIME inválido en FINANZAS antes de pedir URL", async () => {
    const fileId = await wrapper.vm.subirArchivo({
      archivo: { ...archivoPdf, type: "text/plain" },
      categoria: "FINANZAS",
    });

    expect(fileId).toBeNull();
    expect(wrapper.vm.error).toBeTruthy();
    expect(archivosService.solicitarUrl).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("si el PUT no es ok no confirma, deja el status en error y devuelve null", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    const fileId = await wrapper.vm.subirArchivo({ archivo: archivoPdf, categoria: "FINANZAS" });

    expect(fileId).toBeNull();
    expect(archivosService.confirmar).not.toHaveBeenCalled();
    expect(wrapper.vm.error).toContain("500");
  });

  it("si el PUT es ok y falla confirmar, indica pendiente de confirmación y no reintenta", async () => {
    archivosService.confirmar.mockRejectedValue({
      response: { status: 500, data: { code: "ERROR_INTERNO", message: "Fallo al confirmar" } },
    });
    const fileId = await wrapper.vm.subirArchivo({ archivo: archivoPdf, categoria: "FINANZAS" });
    await flushPromises();

    expect(fileId).toBeNull();
    expect(wrapper.vm.error).toContain("pendiente de confirmación");
    expect(wrapper.vm.error).toContain("no se reintentó automáticamente");
    expect(archivosService.confirmar).toHaveBeenCalledTimes(1);
    expect(archivosService.solicitarUrl).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("GOOGLE_DRIVE sube por driveUpload, no confirma y devuelve fileId", async () => {
    archivosService.solicitarUrl.mockResolvedValue({
      data: { fileId: "drive-1", uploadUrl: null, method: "POST", proveedor: "GOOGLE_DRIVE" },
    });
    const fileId = await wrapper.vm.subirArchivo({ archivo: archivoPdf, categoria: "DOCUMENTO" });

    expect(fileId).toBe("drive-1");
    expect(archivosService.driveUpload).toHaveBeenCalledWith("cid-1", "drive-1", archivoPdf);
    expect(archivosService.confirmar).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("error de backend deja el detalle en error y devuelve null", async () => {
    archivosService.solicitarUrl.mockRejectedValue({
      response: {
        status: 400,
        data: {
          code: "ARCHIVO_INVALIDO",
          message: "Archivo inválido",
          fields: [{ field: "contentType", message: "MIME no permitido" }],
        },
      },
    });
    const fileId = await wrapper.vm.subirArchivo({ archivo: archivoPdf, categoria: "FINANZAS" });
    await flushPromises();

    expect(fileId).toBeNull();
    expect(wrapper.vm.error).toContain("Archivo inválido");
    expect(wrapper.vm.error).toContain("MIME no permitido");
  });
});
