import { afterEach, describe, expect, it, vi } from "vitest";
import { reactive, ref } from "vue";
import { useIdempotencia } from "@/composables/useIdempotencia";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useIdempotencia", () => {
  it("genera una clave UUID no vacía al crear la instancia", () => {
    const { clave, enCurso } = useIdempotencia();
    expect(typeof clave.value).toBe("string");
    expect(clave.value.length).toBeGreaterThan(0);
    expect(enCurso.value).toBe(false);
  });

  it("reutiliza la misma clave en reintentos fallidos", async () => {
    const { clave, ejecutar } = useIdempotencia();
    const inicial = clave.value;
    const usadas = [];
    const fallo = new Error("red");
    await expect(
      ejecutar((k) => {
        usadas.push(k);
        throw fallo;
      }),
    ).rejects.toBe(fallo);
    expect(clave.value).toBe(inicial);
    await expect(
      ejecutar((k) => {
        usadas.push(k);
        throw new Error("otra vez");
      }),
    ).rejects.toThrow("otra vez");
    expect(usadas).toEqual([inicial, inicial]);
    expect(clave.value).toBe(inicial);
  });

  it("regenera la clave tras éxito", async () => {
    const { clave, ejecutar } = useIdempotencia();
    const inicial = clave.value;
    const resultado = await ejecutar((k) => {
      expect(k).toBe(inicial);
      return 42;
    });
    expect(resultado).toBe(42);
    expect(clave.value).not.toBe(inicial);
  });

  it("regenera la clave ante CLAVE_IDEMPOTENCIA_REUTILIZADA", async () => {
    const { clave, ejecutar } = useIdempotencia();
    const inicial = clave.value;
    const error = {
      response: {
        status: 409,
        data: { code: "CLAVE_IDEMPOTENCIA_REUTILIZADA", message: "reutilizada" },
      },
    };
    await expect(ejecutar(() => Promise.reject(error))).rejects.toBe(error);
    expect(clave.value).not.toBe(inicial);
  });

  it("conserva la clave ante CONFLICTO_CONCURRENCIA y errores de red", async () => {
    const { clave, ejecutar } = useIdempotencia();
    const inicial = clave.value;
    const concurrencia = {
      response: {
        status: 409,
        data: { code: "CONFLICTO_CONCURRENCIA", message: "concurrencia" },
      },
    };
    await expect(ejecutar(() => Promise.reject(concurrencia))).rejects.toBe(concurrencia);
    expect(clave.value).toBe(inicial);
    await expect(ejecutar(() => Promise.reject(new Error("sin red")))).rejects.toThrow(
      "sin red",
    );
    expect(clave.value).toBe(inicial);
  });

  it("regenera al cambiar la huella y con reiniciar()", async () => {
    const huella = ref({ monto: 100 });
    const { clave, reiniciar } = useIdempotencia(huella);
    const inicial = clave.value;
    huella.value.monto = 200;
    const trasHuella = clave.value;
    expect(trasHuella).not.toBe(inicial);
    reiniciar();
    expect(clave.value).not.toBe(trasHuella);

    const observable = reactive({ valor: "a" });
    const otra = useIdempotencia(() => observable);
    const base = otra.clave.value;
    observable.valor = "b";
    expect(otra.clave.value).not.toBe(base);

    const directa = reactive({ monto: 100 });
    const tercera = useIdempotencia(directa);
    const baseDirecta = tercera.clave.value;
    directa.monto = 200;
    expect(tercera.clave.value).not.toBe(baseDirecta);
  });

  it("conserva la clave nueva si la huella cambia mientras hay una petición en vuelo", async () => {
    const huella = reactive({ monto: 100 });
    const { clave, ejecutar } = useIdempotencia(huella);
    let resolver;
    let claveUsada;
    const promesa = ejecutar((k) => {
      claveUsada = k;
      return new Promise((resolve) => {
        resolver = resolve;
      });
    });

    await Promise.resolve();
    huella.monto = 200;
    const claveNueva = clave.value;
    expect(claveNueva).not.toBe(claveUsada);

    resolver("ok");
    await expect(promesa).resolves.toBe("ok");
    expect(clave.value).toBe(claveNueva);
  });

  it("enCurso bloquea llamada concurrente y devuelve la misma promesa", async () => {
    const { clave, enCurso, ejecutar } = useIdempotencia();
    let resolver;
    const fn = vi.fn(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );
    const p1 = ejecutar(fn);
    const p2 = ejecutar(fn);
    expect(p1).toBe(p2);
    expect(enCurso.value).toBe(true);
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(clave.value);
    resolver("ok");
    await expect(p1).resolves.toBe("ok");
    expect(enCurso.value).toBe(false);
  });

  it("reiniciar() no cambia la clave mientras hay una ejecución en curso", async () => {
    const { clave, ejecutar, reiniciar } = useIdempotencia();
    const inicial = clave.value;
    let resolver;
    const promesa = ejecutar(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );
    await Promise.resolve();
    reiniciar();
    expect(clave.value).toBe(inicial);
    resolver("ok");
    await expect(promesa).resolves.toBe("ok");
  });

  it("tras terminar la ejecución, reiniciar() sí regenera la clave", async () => {
    const { clave, ejecutar, reiniciar } = useIdempotencia();
    const error = new Error("red");
    await expect(ejecutar(() => Promise.reject(error))).rejects.toBe(error);
    const trasFallo = clave.value;
    reiniciar();
    expect(clave.value).not.toBe(trasFallo);
  });

  it("libera enCurso en finally aunque fn falle", async () => {
    const { enCurso, ejecutar } = useIdempotencia();
    const error = new Error("fallo");
    await expect(ejecutar(() => Promise.reject(error))).rejects.toBe(error);
    expect(enCurso.value).toBe(false);
  });

  it("usa getRandomValues como respaldo UUID v4 sin randomUUID", () => {
    const getRandomValues = (arr) => {
      for (let i = 0; i < arr.length; i++) arr[i] = i;
      return arr;
    };
    vi.stubGlobal("crypto", { getRandomValues });
    const { clave } = useIdempotencia();
    expect(clave.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});
