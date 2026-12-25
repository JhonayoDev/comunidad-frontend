import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import MoneyText from "@/components/finanzas/MoneyText.vue";

describe("MoneyText", () => {
  it("renderiza CLP positivo", () => {
    const wrapper = mount(MoneyText, { props: { monto: 1234 } });
    expect(wrapper.element.tagName).toBe("SPAN");
    expect(wrapper.text()).toBe("$1.234");
  });

  it("renderiza CLP negativo", () => {
    const wrapper = mount(MoneyText, { props: { monto: -1234 } });
    expect(wrapper.text()).toBe("-$1.234");
  });

  it("renderiza $0 para monto nulo", () => {
    const wrapper = mount(MoneyText, { props: { monto: null } });
    expect(wrapper.text()).toBe("$0");
  });

  it("reenvía clase y atributos al span", () => {
    const wrapper = mount(MoneyText, {
      props: { monto: 500 },
      attrs: { class: "font-bold", "data-testid": "monto" },
    });
    expect(wrapper.classes()).toContain("font-bold");
    expect(wrapper.attributes("data-testid")).toBe("monto");
  });
});
