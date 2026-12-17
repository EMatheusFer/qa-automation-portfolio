<script setup lang="ts">
import { computed, useId } from "vue";
import { clampQuantity } from "../product/productDetail";

/**
 * Quantity picker bounded by stock: minus/plus buttons plus a numeric
 * input for typing. Every emitted value goes through clampQuantity, so
 * the parent can never receive 0 (while in stock), a fraction or more
 * than the available stock. `testIdPrefix` keeps testids unique when
 * several selectors share a page (cart rows pass the product slug).
 */
const props = withDefaults(
  defineProps<{
    modelValue: number;
    max: number;
    locale?: "en" | "pt-BR";
    label?: string;
    disabled?: boolean;
    testIdPrefix?: string;
  }>(),
  { locale: "en", label: undefined, disabled: false, testIdPrefix: "quantity" },
);
const emit = defineEmits<{ "update:modelValue": [value: number] }>();

const inputId = useId();
const copy = computed(() =>
  props.locale === "pt-BR"
    ? {
        label: props.label ?? "Quantidade",
        decrease: "Diminuir quantidade",
        increase: "Aumentar quantidade",
      }
    : {
        label: props.label ?? "Quantity",
        decrease: "Decrease quantity",
        increase: "Increase quantity",
      },
);
const canDecrease = computed(() => !props.disabled && props.modelValue > 1);
const canIncrease = computed(() => !props.disabled && props.modelValue < props.max);

function emitClamped(value: number) {
  emit("update:modelValue", clampQuantity(value, props.max));
}
function onInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value;
  emitClamped(raw === "" ? 1 : Number(raw));
}
</script>

<template>
  <div class="quantity-selector">
    <label class="quantity-selector__label" :for="inputId">{{ copy.label }}</label>
    <div class="quantity-selector__control">
      <button
        type="button"
        class="quantity-selector__button"
        :disabled="!canDecrease"
        :aria-label="copy.decrease"
        :data-testid="`${testIdPrefix}-decrease`"
        @click="emitClamped(modelValue - 1)"
      >
        −
      </button>
      <input
        :id="inputId"
        class="quantity-selector__input"
        type="number"
        inputmode="numeric"
        min="1"
        :max="max"
        step="1"
        :value="modelValue"
        :disabled="disabled"
        :data-testid="`${testIdPrefix}-input`"
        @change="onInput"
      />
      <button
        type="button"
        class="quantity-selector__button"
        :disabled="!canIncrease"
        :aria-label="copy.increase"
        :data-testid="`${testIdPrefix}-increase`"
        @click="emitClamped(modelValue + 1)"
      >
        +
      </button>
    </div>
  </div>
</template>

<style scoped>
.quantity-selector {
  display: grid;
  gap: var(--space-2);
}
.quantity-selector__label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
}
.quantity-selector__control {
  display: inline-flex;
  align-items: stretch;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  overflow: hidden;
  width: fit-content;
  background: var(--color-surface);
}
.quantity-selector__button {
  min-width: var(--touch-target-min);
  min-height: var(--touch-target-min);
  border: 0;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-lg);
  cursor: pointer;
}
.quantity-selector__button:hover:not(:disabled) {
  background: var(--color-surface-elevated);
}
.quantity-selector__button:disabled {
  color: var(--color-text-muted);
  cursor: not-allowed;
}
.quantity-selector__button:focus-visible,
.quantity-selector__input:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
}
.quantity-selector__input {
  width: 4rem;
  border: 0;
  border-inline: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-family: var(--font-mono);
  text-align: center;
}
.quantity-selector__input:disabled {
  color: var(--color-text-muted);
}
</style>
