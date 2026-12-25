<script setup>
import { formatearCLP } from "@/utils/moneda";

defineProps({
  monto: { type: Number, default: null },
});
</script>

<template>
  <span>{{ formatearCLP(monto) }}</span>
</template>
