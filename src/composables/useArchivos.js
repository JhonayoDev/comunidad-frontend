import { ref } from "vue";
import { useQuery, useMutation, useQueryClient } from "@tanstack/vue-query";
import { useAuthStore } from "@/stores/authStore";
import { archivosService } from "../services/archivosService";
import { mensajeErrorDetallado } from "@/utils/errores";

const MIMES_FINANZAS = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

const CATEGORIAS = ["FINANZAS", "ENCOMIENDA", "BITACORA", "DOCUMENTO", "AVATAR", "OTRO"];

const CATEGORIA_LABELS = {
  FINANZAS: "Finanzas",
  ENCOMIENDA: "Encomiendas",
  BITACORA: "Bitácora",
  DOCUMENTO: "Documentos",
  AVATAR: "Avatares",
  OTRO: "Otros",
};

export function useArchivos() {
  const auth = useAuthStore();
  const queryClient = useQueryClient();
  const error = ref(null);
  const categoriaSeleccionada = ref("DOCUMENTO");

  const archivosQuery = useQuery({
    queryKey: ["archivos", auth.condominioActualId, categoriaSeleccionada],
    queryFn: async () => {
      const cid = auth.condominioActualId;
      if (!cid) return [];
      const response = await archivosService.listar(cid, categoriaSeleccionada.value);
      return response.data;
    },
    enabled: !!auth.condominioActualId,
  });

  async function listar(categoria) {
    if (categoria) categoriaSeleccionada.value = categoria;
    await archivosQuery.refetch();
  }

  const solicitarUrlMutation = useMutation({
    mutationFn: async (data) => {
      const cid = auth.condominioActualId;
      if (!cid) throw new Error("selecciona un condominio");
      const response = await archivosService.solicitarUrl(cid, data);
      return response.data;
    },
    onError: (err) => {
      console.error("Error al solicitar URL de subida:", err);
    },
  });

  const confirmarMutation = useMutation({
    mutationFn: async (data) => {
      const cid = auth.condominioActualId;
      if (!cid) throw new Error("selecciona un condominio");
      const response = await archivosService.confirmar(cid, data);
      return response.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["archivos", auth.condominioActualId] });
    },
    onError: (err) => {
      console.error("Error al confirmar subida:", err);
    },
  });

  const driveUploadMutation = useMutation({
    mutationFn: async ({ fileId, file }) => {
      const cid = auth.condominioActualId;
      if (!cid) throw new Error("selecciona un condominio");
      const response = await archivosService.driveUpload(cid, fileId, file);
      return response.data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["archivos", auth.condominioActualId] });
    },
    onError: (err) => {
      console.error("Error en subida Drive:", err);
    },
  });

  const eliminarMutation = useMutation({
    mutationFn: async (fileId) => {
      const cid = auth.condominioActualId;
      if (!cid) throw new Error("selecciona un condominio");
      await archivosService.eliminar(cid, fileId);
    },
    onMutate: async (fileId) => {
      await queryClient.cancelQueries({ queryKey: ["archivos", auth.condominioActualId] });
      const previousData = queryClient.getQueriesData({ queryKey: ["archivos", auth.condominioActualId] });
      queryClient.setQueriesData({ queryKey: ["archivos", auth.condominioActualId] }, (old) => {
        if (!old) return old;
        return old.filter((f) => f.id !== fileId);
      });
      return { previousData };
    },
    onError: (err, fileId, context) => {
      if (context?.previousData) {
        for (const [key, data] of context.previousData) {
          queryClient.setQueryData(key, data);
        }
      }
      console.error("Error al eliminar archivo:", err);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["archivos", auth.condominioActualId] });
    },
  });

  async function subirArchivo({ archivo, categoria, recursoTipo, recursoId }) {
    error.value = null;
    const contentType = archivo.type || "application/octet-stream";
    if (categoria === "FINANZAS" && !MIMES_FINANZAS.includes(contentType)) {
      error.value = "Tipo de archivo no permitido. Usa PDF, JPG, PNG o WEBP.";
      return null;
    }
    const tamanoBytes = archivo.size > 0 ? archivo.size : undefined;
    try {
      const solicitud = await archivosService.solicitarUrl(auth.condominioActualId, {
        categoria,
        nombreArchivo: archivo.name,
        contentType,
        recursoTipo: recursoTipo || null,
        recursoId: recursoId || null,
        ...(tamanoBytes !== undefined ? { tamanoBytes } : {}),
      });
      const { fileId, uploadUrl, method, proveedor } = solicitud.data;

      if (proveedor === "GOOGLE_DRIVE") {
        await driveUploadMutation.mutateAsync({ fileId, file: archivo });
      } else {
        const response = await fetch(uploadUrl, {
          method,
          body: archivo,
          headers: { "Content-Type": contentType },
        });
        if (!response.ok) {
          throw new Error(`No se pudo subir el archivo (HTTP ${response.status})`);
        }
        try {
          await confirmarMutation.mutateAsync({
            fileId,
            ...(tamanoBytes !== undefined ? { tamanoBytes } : {}),
          });
        } catch (e) {
          error.value = `El archivo se subió, pero quedó pendiente de confirmación; no se reintentó automáticamente. ${mensajeErrorDetallado(e, "Error al confirmar archivo")}`;
          return null;
        }
      }

      return fileId;
    } catch (e) {
      error.value = mensajeErrorDetallado(e, "Error al subir archivo");
      return null;
    }
  }

  async function eliminar(fileId) {
    try {
      await eliminarMutation.mutateAsync(fileId);
      return true;
    } catch (e) {
      error.value = e.response?.data?.message || "Error al eliminar archivo";
      return false;
    }
  }

  const loading = archivosQuery.isLoading;
  const archivos = archivosQuery.data || [];

  return {
    archivos,
    loading,
    error,
    categoriaSeleccionada,
    listar,
    subirArchivo,
    eliminar,
    CATEGORIAS,
    CATEGORIA_LABELS,
  };
}
