import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import InputNumber from "primevue/inputnumber";
import MoneyInput from "@/components/finanzas/MoneyInput.vue";

function montar(props = {}) {
  return mount(MoneyInput, {
    props,
    global: { plugins: [PrimeVue] },
  });
}

describe("MoneyInput", () => {
  it("envía a InputNumber las props del contrato", () => {
    const wrapper = montar({
      modelValue: 1000,
      min: 10,
      max: 5000,
      disabled: true,
      placeholder: "Monto",
      inputId: "monto-input",
      ariaLabel: "Monto en pesos",
      invalid: true,
    });
    const inputNumber = wrapper.findComponent(InputNumber);

    expect(inputNumber.exists()).toBe(true);
    expect(inputNumber.props("locale")).toBe("es-CL");
    expect(inputNumber.props("maxFractionDigits")).toBe(0);
    expect(inputNumber.props("min")).toBe(10);
    expect(inputNumber.props("max")).toBe(5000);
    expect(inputNumber.props("disabled")).toBe(true);
    expect(inputNumber.props("placeholder")).toBe("Monto");
    expect(inputNumber.props("inputId")).toBe("monto-input");
    expect(inputNumber.props("ariaLabel")).toBe("Monto en pesos");
    expect(inputNumber.props("invalid")).toBe(true);
  });

  it("usa min 0 y max 9_999_999_999 por defecto", () => {
    const wrapper = montar({ modelValue: null });
    const inputNumber = wrapper.findComponent(InputNumber);

    expect(inputNumber.props("min")).toBe(0);
    expect(inputNumber.props("max")).toBe(9_999_999_999);
  });

  it("redondea decimales a entero al actualizar", async () => {
    const wrapper = montar({ modelValue: null });

    wrapper.findComponent(InputNumber).vm.$emit("update:modelValue", 100.5);
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("update:modelValue")).toEqual([[101]]);
  });

  it("emite null cuando el campo queda vacío", async () => {
    const wrapper = montar({ modelValue: 1000 });

    wrapper.findComponent(InputNumber).vm.$emit("update:modelValue", null);
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("update:modelValue")).toEqual([[null]]);
  });

  it("acota por debajo de min y por encima de max", async () => {
    const wrapper = montar({ modelValue: null, min: 10, max: 5000 });

    wrapper.findComponent(InputNumber).vm.$emit("update:modelValue", -5);
    wrapper.findComponent(InputNumber).vm.$emit("update:modelValue", 9999);
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("update:modelValue")).toEqual([[10], [5000]]);
  });

  it("nunca emite -0", async () => {
    const wrapper = montar({ modelValue: null, min: -100, max: 100 });

    wrapper.findComponent(InputNumber).vm.$emit("update:modelValue", -0.2);
    await wrapper.vm.$nextTick();

    expect(Object.is(wrapper.emitted("update:modelValue")[0][0], 0)).toBe(true);
  });

  it("renderiza el valor con formato es-CL y modo numérico", () => {
    const wrapper = montar({ modelValue: 1234567 });
    const input = wrapper.find("input");

    expect(input.element.value).toBe("1.234.567");
    expect(input.attributes("inputmode")).toBe("numeric");
  });
});
