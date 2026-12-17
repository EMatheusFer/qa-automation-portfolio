<script setup lang="ts">
import { computed, ref, useId } from "vue";

export interface BaseSelectOption {
  value: string;
  label: string;
}

/**
 * Native select with a visible label: the platform control gives
 * keyboard, type-ahead and screen-reader behavior for free, which a
 * custom listbox would have to reimplement (and usually gets wrong).
 */
const props = withDefaults(
  defineProps<{
    modelValue: string;
    label: string;
    options: BaseSelectOption[];
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Focusable but not changeable (native select has no readonly). */
    readonly?: boolean;
    required?: boolean;
    name?: string;
    autocomplete?: string;
    testId?: string;
  }>(),
  {
    hint: undefined,
    error: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    autocomplete: undefined,
    testId: undefined,
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string]; blur: [event: FocusEvent] }>();
const selectId = useId();
const selectRef = ref<HTMLSelectElement | null>(null);
function focus() {
  selectRef.value?.focus();
}
function onChange(event: Event) {
  const select = event.target as HTMLSelectElement;
  if (props.readonly) {
    // Keep focus and the submitted value; revert the visual change.
    select.value = props.modelValue;
    return;
  }
  emit("update:modelValue", select.value);
}
defineExpose({ focus });
const describedBy = computed(() => {
  const ids: string[] = [];
  if (props.hint) ids.push(`${selectId}-hint`);
  if (props.error) ids.push(`${selectId}-error`);
  return ids.length ? ids.join(" ") : undefined;
});
</script>

<template>
  <div class="base-select">
    <label class="base-select__label" :for="selectId">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <select
      :id="selectId"
      ref="selectRef"
      class="base-select__field"
      :class="{ 'base-select__field--error': error }"
      :value="modelValue"
      :name="name"
      :autocomplete="autocomplete"
      :disabled="disabled"
      :aria-disabled="readonly || undefined"
      :required="required"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      :data-testid="testId"
      @change="onChange"
      @blur="emit('blur', $event)"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <p v-if="hint" :id="`${selectId}-hint`" class="base-select__hint">{{ hint }}</p>
    <p v-if="error" :id="`${selectId}-error`" class="base-select__error" role="alert">
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.base-select {
  display: grid;
  gap: var(--space-2);
}
.base-select__label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
}
.base-select__field {
  min-height: var(--touch-target-min);
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-base);
  cursor: pointer;
}
.base-select__field:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 1px;
  border-color: var(--color-text);
}
.base-select__field:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.base-select__field--error {
  border-color: var(--color-danger);
}
.base-select__hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.base-select__error {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-danger);
}
</style>
