// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import ToastService from "primevue/toastservice";
import Toast from "primevue/toast";
import App from "@/App.vue";

describe("App", () => {
  it("monta el shell y el host de Toast", () => {
    const wrapper = mount(App, {
      global: {
        plugins: [PrimeVue, ToastService],
        stubs: {
          RouterView: { template: '<main data-testid="shell">shell</main>' },
        },
      },
    });
    expect(wrapper.find('[data-testid="shell"]').exists()).toBe(true);
    expect(wrapper.findComponent(Toast).exists()).toBe(true);
  });
});
