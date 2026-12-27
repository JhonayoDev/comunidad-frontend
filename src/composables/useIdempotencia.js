import { ref, watch } from "vue";
import { codigoError } from "@/utils/errores";

function generarClave() {
  const cripto = globalThis.crypto;
  if (cripto && typeof cripto.randomUUID === "function") {
    return cripto.randomUUID();
  }
  if (cripto && typeof cripto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cripto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error("No hay fuente criptográfica disponible para la clave de idempotencia");
}

export function useIdempotencia(huella) {
  const clave = ref(generarClave());
  const enCurso = ref(false);
  let promesaEnCurso = null;

  /**
   * Regenera la clave de idempotencia.
   * No hace nada mientras hay una ejecución en curso (`enCurso`) para no
   * generar una clave nueva mientras la petición anterior sigue en vuelo.
   */
  function reiniciar() {
    if (enCurso.value) return;
    clave.value = generarClave();
  }

  if (huella !== undefined) {
    watch(
      huella,
      () => {
        clave.value = generarClave();
      },
      { deep: true, flush: "sync" },
    );
  }

  function ejecutar(fn) {
    if (promesaEnCurso) return promesaEnCurso;
    enCurso.value = true;
    const claveUsada = clave.value;
    const promesa = (async () => {
      try {
        const resultado = await Promise.resolve().then(() => fn(claveUsada));
        if (clave.value === claveUsada) clave.value = generarClave();
        return resultado;
      } catch (error) {
        if (
          codigoError(error) === "CLAVE_IDEMPOTENCIA_REUTILIZADA" &&
          clave.value === claveUsada
        ) {
          clave.value = generarClave();
        }
        throw error;
      } finally {
        enCurso.value = false;
        promesaEnCurso = null;
      }
    })();
    promesaEnCurso = promesa;
    return promesa;
  }

  return { clave, enCurso, ejecutar, reiniciar };
}
