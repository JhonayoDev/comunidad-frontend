import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/authStore";
import { useNavigation } from "@/composables/useNavigation";
import {
  RUTA_NOTIFICACION_DEFAULT,
  resolverRutaNotificacion,
} from "@/utils/navegacionNotificaciones";

export function useNavegacionNotificacion() {
  const router = useRouter();
  const auth = useAuthStore();
  const { puedeAcceder } = useNavigation();

  async function navegarNotificacion({ ruta, condominioId } = {}) {
    let destino = resolverRutaNotificacion(ruta);

    if (condominioId && condominioId !== auth.condominioActualId) {
      const ok = await auth.seleccionarCondominio(condominioId);
      if (ok === false) destino = RUTA_NOTIFICACION_DEFAULT;
    }

    if (destino !== RUTA_NOTIFICACION_DEFAULT) {
      const resolved = router.resolve(destino);
      if (!resolved?.matched?.length || !puedeAcceder(resolved.name)) {
        destino = RUTA_NOTIFICACION_DEFAULT;
      }
    }

    const final = router.resolve(destino);
    if (!final?.matched?.length) return;

    await router.push(destino);
  }

  return { navegarNotificacion };
}
