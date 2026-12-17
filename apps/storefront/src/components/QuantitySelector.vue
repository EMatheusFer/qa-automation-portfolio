<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";
import { messages, type Locale } from "../i18n/messages";
import { clampQuantity } from "../product/productDetail";

/**
 * Quantity picker bounded by stock: minus/plus buttons plus a typed
 * value. The input is `type="text"` with `inputmode="numeric"` — no
 * native spinners (tiny, inconsistent targets) while mobile still
 * gets a number pad. In the cart (`allowZero`) typing 0 or stepping
 * down from 1 removes the line (the cart offers undo); on the product
 * page the floor stays 1. Every emitted value is clamped to stock.
 * `testIdPrefix` keeps testids unique when several selectors share a
 * page (cart rows pass the product slug).
 */
const props = withDefaults(
  defineProps<{
    modelValue: number;
    max: number;
    locale?: Locale;
    /** Short visible label; defaults to "Quantity" / "Quantidade" (the
     *  product name lives in the accessible name, not the visible one). */
    label?: string;
    /** Product name, so the input/buttons name what they change. */
    itemName?: string;
    disabled?: boolean;
    /** An update for this line is in flight. */
    pending?: boolean;
    allowZero?: boolean;
    /** Explanatory text (e.g. stock ceiling) shown under the control. */
    hint?: string;
    /** Id of external explanatory text associated with the input. */
    describedBy?: string;
    testIdPrefix?: string;
  }>(),
  {
    locale: "en",
    label: undefined,
    itemName: undefined,
    disabled: false,
    pending: false,
    allowZero: false,
    hint: undefined,
    describedBy: undefined,
    testIdPrefix: "quantity",
  },
);
const emit = defineEmits<{ "update:modelValue": [value: number] }>();

const inputId = useId();
const hintId = `${inputId}-hint`;
const copy = computed(() => messages[props.locale].quantity);
const visibleLabel = computed(() => props.label ?? copy.value.label);
const inputLabel = computed(() =>
  props.itemName ? `${copy.value.label}: ${props.itemName}` : copy.value.label,
);
const decreaseLabel = computed(() =>
  props.itemName ? copy.value.decreaseNamed(props.itemName) : copy.value.decrease,
);
const increaseLabel = computed(() =>
  props.itemName ? copy.value.increaseNamed(props.itemName) : copy.value.increase,
);
const floor = computed(() => (props.allowZero ? 0 : 1));
const locked = computed(() => props.disabled || props.pending);
const canDecrease = computed(() => !locked.value && props.modelValue > floor.value);
const canIncrease = computed(() => !locked.value && props.modelValue < props.max);
const describedByIds = computed(() => {
  const ids = [props.describedBy, props.hint ? hintId : undefined].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
});

// Local draft so typing (including clearing the field) never fights
// the controlled value; it commits on change/blur and resyncs when
// the parent value moves (buttons, server truth, undo).
const draft = ref(String(props.modelValue));
watch(
  () => props.modelValue,
  (value) => {
    draft.value = String(value);
  },
);

function onDecrease() {
  if (canDecrease.value) emitClamped(props.modelValue - 1);
}
function onIncrease() {
  if (canIncrease.value) emitClamped(props.modelValue + 1);
}
function emitClamped(value: number) {
  if (locked.value) return;
  if (props.allowZero && value <= 0) {
    emit("update:modelValue", 0);
    return;
  }
  emit("update:modelValue", clampQuantity(value, props.max));
}
function onInput(event: Event) {
  if (locked.value) return;
  draft.value = (event.target as HTMLInputElement).value.replace(/[^\d]/g, "");
}
function onCommit() {
  if (locked.value) {
    draft.value = String(props.modelValue);
    return;
  }
  if (draft.value === "") {
    draft.value = String(props.modelValue);
    return;
  }
  const parsed = Number(draft.value);
  if (!Number.isInteger(parsed)) {
    draft.value = String(props.modelValue);
    return;
  }
  emitClamped(parsed);
  // If the parent keeps the same value (already at the cap), the
  // watcher will not fire; resync the draft to the clamped truth.
  draft.value = String(props.allowZero && parsed <= 0 ? 0 : clampQuantity(parsed, props.max));
}
</script>

<template>
  <div class="quantity-selector">
    <label class="quantity-selector__label" :for="inputId">{{ visibleLabel }}</label>
    <!-- Pending and at-boundary states use aria-disabled + guards,
         never native disabled: disabling the focused stepper/input
         mid-update (or on reaching the stock cap) drops focus to
         <body>. Native disabled is only for a permanently disabled
         selector (out-of-stock / removed cart line). -->
    <div class="quantity-selector__control" :aria-busy="pending || undefined">
      <button
        type="button"
        class="quantity-selector__button"
        :disabled="disabled"
        :aria-disabled="!canDecrease || undefined"
        :aria-label="decreaseLabel"
        :data-testid="`${testIdPrefix}-decrease`"
        @click="onDecrease"
      >
        −
      </button>
      <input
        :id="inputId"
        class="quantity-selector__input"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        autocomplete="off"
        :value="draft"
        :disabled="disabled"
        :readonly="pending"
        :aria-label="inputLabel"
        :aria-describedby="describedByIds"
        :data-testid="`${testIdPrefix}-input`"
        @input="onInput"
        @change="onCommit"
        @blur="onCommit"
      />
      <button
        type="button"
        class="quantity-selector__button"
        :disabled="disabled"
        :aria-disabled="!canIncrease || undefined"
        :aria-label="increaseLabel"
        :data-testid="`${testIdPrefix}-increase`"
        @click="onIncrease"
      >
        +
      </button>
    </div>
    <p v-if="hint" :id="hintId" class="quantity-selector__hint">{{ hint }}</p>
    <!-- The pending announcement lives in a region mounted empty from
         the start: a live region inserted together with its text is
         not reliably announced. The visible hint is not live, so the
         update is announced exactly once. -->
    <span class="sr-only" role="status" :data-testid="`${testIdPrefix}-pending-live`">{{
      pending ? messages[locale].cart.updating : ""
    }}</span>
    <p v-if="pending" class="quantity-selector__hint">
      {{ messages[locale].cart.updating }}
    </p>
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
.quantity-selector__button:hover:not(:disabled):not([aria-disabled="true"]) {
  background: var(--color-surface-elevated);
}
.quantity-selector__button:disabled,
.quantity-selector__button[aria-disabled="true"] {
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
  min-height: var(--touch-target-min);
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
.quantity-selector__hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
</style>
