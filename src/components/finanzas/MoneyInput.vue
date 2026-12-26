<script setup>
import InputNumber from "primevue/inputnumber";

const props = defineProps({
  modelValue: { type: Number, default: null },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 9_999_999_999 },
  disabled: { type: Boolean, default: false },
  placeholder: { type: String, default: "" },
  inputId: { type: String, default: undefined },
  ariaLabel: { type: String, default: undefined },
  invalid: { type: Boolean, default: false },
});

const emit = defineEmits(["update:modelValue"]);

function normalizar(valor) {
  if (valor === null || valor === undefined || valor === "") return null;
  const numero = Math.round(Number(valor));
  if (!Number.isFinite(numero)) return null;
  const acotado = Math.min(Math.max(numero, props.min), props.max);
  return acotado === 0 ? 0 : acotado;
}
</script>

<template>
  <InputNumber
    :modelValue="modelValue"
    locale="es-CL"
    :maxFractionDigits="0"
    :min="min"
    :max="max"
    :disabled="disabled"
    :placeholder="placeholder"
    :inputId="inputId"
    :ariaLabel="ariaLabel"
    :invalid="invalid"
    @update:modelValue="emit('update:modelValue', normalizar($event))"
  />
</template>
