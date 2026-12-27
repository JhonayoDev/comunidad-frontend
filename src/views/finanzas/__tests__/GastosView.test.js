import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { nextTick } from "vue";
import Skeleton from "primevue/skeleton";
import Message from "primevue/message";
import Tag from "primevue/tag";
import Dialog from "primevue/dialog";
import MoneyInput from "@/components/finanzas/MoneyInput.vue";
import GastosView from "@/views/finanzas/GastosView.vue";
import {
  montarVista,
  esperar,
  limpiarMontaje,
  botonTexto,
  crearDiferido,
  errorApi,
  pagina,
} from "./_helpers";

vi.mock("@/services/finanzasService", () => ({
  finanzasService: {
    listarGastos: vi.fn(),
    listarCategorias: vi.fn(),
    listarCuentas: vi.fn(),
    crearGasto: vi.fn(),
    anularGasto: vi.fn(),
  },
}));

import { finanzasService } from "@/services/finanzasService";

const gastoRegistrado = {
  id: "g-1",
  descripcion: "Luz",
  monto: 150000,
  estado: "REGISTRADO",
  fechaGasto: "2026-12-01",
  categoriaNombre: "Servicios",
  proveedorTexto: "Enel",
};

const gastoAnulado = {
  id: "g-2",
  descripcion: "Agua",
  monto: 1234,
  estado: "ANULADO",
  fechaGasto: "2026-11-01",
  categoriaNombre: "Servicios",
  proveedorTexto: "",
};

let wrapper = null;

function configurarBase() {
  finanzasService.listarGastos.mockResolvedValue(pagina([]));
  finanzasService.listarCategorias.mockResolvedValue({ data: [] });
  finanzasService.listarCuentas.mockResolvedValue({ data: [] });
}

beforeEach(() => {
  vi.resetAllMocks();
  configurarBase();
});

afterEach(() => {
  limpiarMontaje(wrapper);
  wrapper = null;
});

describe("GastosView", () => {
  it("muestra Skeleton mientras carga y luego el estado vacío", async () => {
    const diferido = crearDiferido();
    finanzasService.listarGastos.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosView);
    expect(wrapper.findComponent(Skeleton).exists()).toBe(true);
    diferido.resolver(pagina([]));
    await esperar();
    expect(wrapper.findComponent(Skeleton).exists()).toBe(false);
    expect(wrapper.text()).toContain("No hay gastos registrados");
  });

  it("muestra Message en error de carga con el detalle del backend", async () => {
    finanzasService.listarGastos.mockRejectedValue(
      errorApi({ message: "Falla al listar gastos" }),
    );
    wrapper = montarVista(GastosView);
    await esperar();
    expect(wrapper.findComponent(Message).exists()).toBe(true);
    expect(wrapper.text()).toContain("No se pudieron cargar los gastos");
    expect(wrapper.text()).toContain("Falla al listar gastos");
  });

  it("lista gastos con MoneyText, severidad REGISTRADO/ANULADO y anular solo en REGISTRADO", async () => {
    finanzasService.listarGastos.mockResolvedValue(
      pagina([gastoRegistrado, gastoAnulado]),
    );
    wrapper = montarVista(GastosView);
    await esperar();

    expect(finanzasService.listarGastos.mock.calls[0][1]).toMatchObject({
      soloActivos: true,
      page: 0,
      size: 20,
    });
    expect(wrapper.text()).toContain("$150.000");
    expect(wrapper.text()).toContain("$1.234");

    const tags = wrapper.findAllComponents(Tag);
    expect(tags[0].props("severity")).toBe("success");
    expect(tags[1].props("severity")).toBe("danger");

    const filas = wrapper.findAll(".surface-card");
    expect(filas[0].findAll("button")).toHaveLength(1);
    expect(filas[1].findAll("button")).toHaveLength(0);
  });

  it("crea gasto con Idempotency-Key, deshabilita el botón en vuelo y regenera la clave tras éxito", async () => {
    const diferido = crearDiferido();
    finanzasService.crearGasto.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosView);
    await esperar();

    await botonTexto(wrapper, "Nuevo gasto").trigger("click");
    await nextTick();
    const guardar = botonTexto(wrapper, "Guardar");
    await guardar.trigger("click");

    expect(finanzasService.crearGasto).toHaveBeenCalledTimes(1);
    const [, , config] = finanzasService.crearGasto.mock.calls[0];
    const clave1 = config.headers["Idempotency-Key"];
    expect(typeof clave1).toBe("string");
    expect(clave1.length).toBeGreaterThan(0);
    expect(guardar.attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarGastos.mock.calls.length).toBeGreaterThanOrEqual(2);

    await botonTexto(wrapper, "Nuevo gasto").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    const [, , config2] = finanzasService.crearGasto.mock.calls[1];
    expect(config2.headers["Idempotency-Key"]).not.toBe(clave1);
  });

  it("crear gasto: fallo muestra error visible y campo inválido; reintento reutiliza la misma clave", async () => {
    finanzasService.crearGasto
      .mockRejectedValueOnce(
        errorApi({
          message: "Datos del gasto inválidos",
          fields: [{ field: "monto", message: "Monto requerido" }],
        }),
      )
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(GastosView);
    await esperar();

    await botonTexto(wrapper, "Nuevo gasto").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("Datos del gasto inválidos");
    expect(wrapper.text()).toContain("Monto requerido");
    expect(wrapper.findComponent(MoneyInput).props("invalid")).toBe(true);

    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    expect(finanzasService.crearGasto).toHaveBeenCalledTimes(2);
    const clave1 =
      finanzasService.crearGasto.mock.calls[0][2].headers["Idempotency-Key"];
    const clave2 =
      finanzasService.crearGasto.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);
  });

  it("anula gasto con Idempotency-Key y botón deshabilitado en vuelo", async () => {
    const diferido = crearDiferido();
    finanzasService.listarGastos.mockResolvedValue(
      pagina([gastoRegistrado]),
    );
    finanzasService.anularGasto.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosView);
    await esperar();

    const fila = wrapper.find(".surface-card");
    await fila.find("button").trigger("click");
    await nextTick();
    expect(wrapper.text()).toContain("Anular gasto");

    await wrapper.find("textarea").setValue("Error de digitación");
    await nextTick();
    const anular = botonTexto(wrapper, "Anular");
    await anular.trigger("click");

    expect(finanzasService.anularGasto).toHaveBeenCalledTimes(1);
    const [cid, id, motivo, config] = finanzasService.anularGasto.mock.calls[0];
    expect(cid).toBe("cid-test");
    expect(id).toBe("g-1");
    expect(motivo).toBe("Error de digitación");
    expect(typeof config.headers["Idempotency-Key"]).toBe("string");
    expect(anular.attributes("disabled")).toBeDefined();

    diferido.resolver({ data: {} });
    await esperar();
    expect(finanzasService.listarGastos.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("anular gasto: fallo muestra error visible y motivo inválido, y reintento reutiliza la clave", async () => {
    finanzasService.listarGastos.mockResolvedValue(
      pagina([gastoRegistrado]),
    );
    finanzasService.anularGasto
      .mockRejectedValueOnce(
        errorApi({
          message: "No se puede anular",
          fields: [{ field: "motivo", message: "Motivo obligatorio" }],
        }),
      )
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(GastosView);
    await esperar();

    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    expect(wrapper.text()).toContain("No se puede anular");
    expect(wrapper.text()).toContain("Motivo obligatorio");
    expect(wrapper.find("textarea").classes()).toContain("p-invalid");

    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();
    const clave1 = finanzasService.anularGasto.mock.calls[0][3].headers["Idempotency-Key"];
    const clave2 = finanzasService.anularGasto.mock.calls[1][3].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);
  });

  it("crear gasto: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    const diferido = crearDiferido();
    finanzasService.crearGasto.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosView);
    await esperar();

    await botonTexto(wrapper, "Nuevo gasto").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    const dialogo = wrapper.findAllComponents(Dialog)[0];
    expect(dialogo.props("visible")).toBe(true);
    expect(dialogo.props("closable")).toBe(false);
    expect(dialogo.props("closeOnEscape")).toBe(false);
    expect(dialogo.props("dismissableMask")).toBe(false);
    const cancelar = botonTexto(wrapper, "Cancelar");
    expect(cancelar.attributes("disabled")).toBeDefined();
    await cancelar.trigger("click");
    await nextTick();
    expect(dialogo.props("visible")).toBe(true);

    await wrapper.findComponent(GastosView).vm.$.setupState.crearGasto();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    expect(finanzasService.crearGasto).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("crear gasto: tras fallo, cerrar y reabrir con el mismo contenido reutiliza la clave", async () => {
    finanzasService.crearGasto
      .mockRejectedValueOnce(errorApi({ message: "Fallo al crear" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(GastosView);
    await esperar();

    await botonTexto(wrapper, "Nuevo gasto").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();
    expect(wrapper.text()).toContain("Fallo al crear");

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await nextTick();
    expect(wrapper.findAllComponents(Dialog)[0].props("visible")).toBe(false);

    await botonTexto(wrapper, "Nuevo gasto").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Guardar").trigger("click");
    await esperar();

    expect(finanzasService.crearGasto).toHaveBeenCalledTimes(2);
    const clave1 = finanzasService.crearGasto.mock.calls[0][2].headers["Idempotency-Key"];
    const clave2 = finanzasService.crearGasto.mock.calls[1][2].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);
  });

  it("anular gasto: con la petición en vuelo bloquea cierre, Cancelar y reenvío", async () => {
    finanzasService.listarGastos.mockResolvedValue(pagina([gastoRegistrado]));
    const diferido = crearDiferido();
    finanzasService.anularGasto.mockReturnValue(diferido.promesa);
    wrapper = montarVista(GastosView);
    await esperar();

    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    await wrapper.find("textarea").setValue("Error de digitación");
    await nextTick();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    const dialogo = wrapper.findAllComponents(Dialog)[1];
    expect(dialogo.props("visible")).toBe(true);
    expect(dialogo.props("closable")).toBe(false);
    expect(dialogo.props("closeOnEscape")).toBe(false);
    expect(dialogo.props("dismissableMask")).toBe(false);
    const cancelar = botonTexto(wrapper, "Cancelar");
    expect(cancelar.attributes("disabled")).toBeDefined();
    await cancelar.trigger("click");
    await nextTick();
    expect(dialogo.props("visible")).toBe(true);

    await wrapper.findComponent(GastosView).vm.$.setupState.anularGasto();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();
    expect(finanzasService.anularGasto).toHaveBeenCalledTimes(1);

    diferido.resolver({ data: {} });
    await esperar();
    expect(dialogo.props("visible")).toBe(false);
  });

  it("anular gasto: tras fallo, cerrar y reabrir con el mismo contenido reutiliza la clave", async () => {
    finanzasService.listarGastos.mockResolvedValue(pagina([gastoRegistrado]));
    finanzasService.anularGasto
      .mockRejectedValueOnce(errorApi({ message: "No se puede anular" }))
      .mockResolvedValueOnce({ data: {} });
    wrapper = montarVista(GastosView);
    await esperar();

    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    await wrapper.find("textarea").setValue("Error de digitación");
    await nextTick();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    await botonTexto(wrapper, "Cancelar").trigger("click");
    await nextTick();
    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    expect(wrapper.find("textarea").element.value).toBe("Error de digitación");
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    expect(finanzasService.anularGasto).toHaveBeenCalledTimes(2);
    const clave1 = finanzasService.anularGasto.mock.calls[0][3].headers["Idempotency-Key"];
    const clave2 = finanzasService.anularGasto.mock.calls[1][3].headers["Idempotency-Key"];
    expect(clave2).toBe(clave1);
  });

  it("anular gasto: tras un éxito la clave se regenera sin cambiar el contenido", async () => {
    finanzasService.listarGastos.mockResolvedValue(pagina([gastoRegistrado]));
    finanzasService.anularGasto.mockResolvedValue({ data: {} });
    wrapper = montarVista(GastosView);
    await esperar();

    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    await wrapper.find(".surface-card button").trigger("click");
    await nextTick();
    await botonTexto(wrapper, "Anular").trigger("click");
    await esperar();

    expect(finanzasService.anularGasto).toHaveBeenCalledTimes(2);
    const clave1 = finanzasService.anularGasto.mock.calls[0][3].headers["Idempotency-Key"];
    const clave2 = finanzasService.anularGasto.mock.calls[1][3].headers["Idempotency-Key"];
    expect(clave2).not.toBe(clave1);
  });
});
