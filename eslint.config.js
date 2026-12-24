import pluginVue from "eslint-plugin-vue";
import globals from "globals";

export default [
  ...pluginVue.configs["flat/recommended"],
  {
    languageOptions: {
      globals: globals.browser,
      ecmaVersion: "latest",
      sourceType: "module",
    },
    rules: {
      // El código usa props camelCase de PrimeVue (optionLabel, totalRecords...) en plantillas.
      "vue/attribute-hyphenation": "off",
      "vue/v-on-event-hyphenation": "off",
      // Permitir comillas simples en atributos cuyo valor contiene comillas dobles (placeholder JSON).
      "vue/html-quotes": ["error", "double", { avoidEscape: true }],
      // Los archivos .vue usan nombres de componente de una palabra (ej. InicioView) a propósito.
      "vue/multi-word-component-names": "off",
      // No es un error funcional y el proyecto no tiene prettier para normalizar.
      "vue/max-attributes-per-line": "off",
      "vue/singleline-html-element-content-newline": "off",
      "vue/multiline-html-element-content-newline": "off",
      "vue/html-self-closing": "off",
      "vue/html-indent": "off",
      "vue/attributes-order": "off",
      "vue/first-attribute-linebreak": "off",
      "vue/html-closing-bracket-newline": "off",
    },
  },
  {
    ignores: ["dist/**", "dev-dist/**", "node_modules/**", ".agents/**", "public/**", "nueva-implementacion/**", "audit/**"],
  },
];
