import { useToast } from "primevue/usetoast";
import {
  camposError,
  codigoError,
  leerErrorApi,
} from "@/utils/errores";

export function useErrorApi() {
  const toast = useToast();

  function mostrarError(error, fallback = "Error inesperado") {
    const leido = leerErrorApi(error, fallback);
    let detalle = leido.message;
    if (
      leido.requestId &&
      (leido.code === null || (leido.status !== null && leido.status >= 500))
    ) {
      detalle = `${detalle} · Ref: ${leido.requestId}`;
    }
    toast.add({ severity: "error", summary: "Error", detail: detalle, life: 8000 });
  }

  function erroresPorCampo(error) {
    const porCampo = {};
    for (const { field, message } of camposError(error)) {
      porCampo[field] = message;
    }
    return porCampo;
  }

  function codigo(error) {
    return codigoError(error);
  }

  return { mostrarError, erroresPorCampo, codigo };
}
