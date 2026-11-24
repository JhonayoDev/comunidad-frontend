import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import CeldaPersonas from "@/components/unidades/CeldaPersonas.vue";

const UNIDAD = { id: "u1", numero: "12", tipo: "CASA" };

const VINCULOS = [
  { id: "v1", personaId: "p1", personaNombre: "Bea Arrendataria", tipo: "ARRENDATARIO" },
  { id: "v2", personaId: "p2", personaNombre: "Ana Propietaria", tipo: "PROPIETARIO" },
];

function montar(props = {}) {
  return mount(CeldaPersonas, {
    props: {
      unidad: UNIDAD,
      puedeVer: true,
      detalleId: "detalle-unidad-u1",
      ...props,
    },
  });
}

describe("CeldaPersonas", () => {
  it("muestra un guion sin permiso para ver vínculos", () => {
    const wrapper = montar({ puedeVer: false, vinculos: VINCULOS });
    expect(wrapper.find("button").exists()).toBe(false);
    expect(wrapper.text()).toBe("—");
  });

  it("invita con 'Ver personas' cuando no hay datos cargados", () => {
    const wrapper = montar();
    const boton = wrapper.find("button");

    expect(boton.exists()).toBe(true);
    expect(wrapper.text()).toContain("Ver personas");
    expect(boton.attributes("aria-expanded")).toBe("false");
    // El panel de detalle no existe mientras está contraída.
    expect(boton.attributes("aria-controls")).toBeUndefined();
    expect(wrapper.find(".pi-chevron-down").exists()).toBe(true);
  });

  it("emite toggle con la unidad al hacer click", async () => {
    const wrapper = montar();
    await wrapper.find("button").trigger("click");

    expect(wrapper.emitted("toggle")).toHaveLength(1);
    expect(wrapper.emitted("toggle")[0][0]).toEqual(UNIDAD);
  });

  it("muestra carga en curso con spinner", () => {
    const wrapper = montar({ cargando: true });
    expect(wrapper.text()).toContain("Cargando…");
    expect(wrapper.find(".pi-spinner").exists()).toBe(true);
  });

  it("muestra conteo y persona principal cuando hay vínculos", () => {
    const wrapper = montar({ vinculos: VINCULOS });

    expect(wrapper.text()).toContain("2 personas");
    expect(wrapper.text()).toContain("Ana Propietaria");
    expect(wrapper.text()).not.toContain("Ver personas");
  });

  it("usa singular con una sola persona", () => {
    const wrapper = montar({ vinculos: [VINCULOS[0]] });
    expect(wrapper.text()).toContain("1 persona");
  });

  it("al expandir expone aria-controls, chevron arriba y 'Sin personas'", () => {
    const wrapper = montar({ expandida: true });
    const boton = wrapper.find("button");

    expect(boton.attributes("aria-expanded")).toBe("true");
    expect(boton.attributes("aria-controls")).toBe("detalle-unidad-u1");
    expect(wrapper.find(".pi-chevron-up").exists()).toBe(true);
    expect(wrapper.text()).toContain("Sin personas");
    expect(boton.attributes("aria-label")).toContain("Ocultar");
  });

  it("muestra el error de carga y ofrece reintentar al pulsar", async () => {
    const wrapper = montar({ error: "No se pudo leer", expandida: true });
    const boton = wrapper.find("button");

    expect(wrapper.text()).toContain("No se pudo cargar");
    expect(wrapper.text()).toContain("Pulsa para reintentar");
    expect(boton.attributes("title")).toContain("No se pudo leer");
    expect(boton.attributes("aria-label")).toContain("Reintentar");

    await boton.trigger("click");
    expect(wrapper.emitted("toggle")).toHaveLength(1);
  });

  it("en variante tarjeta resume conteo y persona en una línea", () => {
    const wrapper = montar({ variante: "tarjeta", vinculos: VINCULOS });
    const boton = wrapper.find("button");

    expect(wrapper.text()).toContain("2 · Ana Propietaria");
    expect(boton.classes()).toContain("w-full");
  });
});
