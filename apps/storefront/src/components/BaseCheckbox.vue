<script setup lang="ts">
import { computed, useId } from "vue";

/**
 * Checkbox with a 44px label target: the whole row is clickable, the
 * native input keeps keyboard/screen-reader behavior, and hint/error
 * are wired with aria-describedby exactly like BaseInput.
 */
const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    label: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Focusable but not toggleable (e.g. while submitting). */
    readonly?: boolean;
    required?: boolean;
    name?: string;
    testId?: string;
  }>(),
  {
    hint: undefined,
    error: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    testId: undefined,
  },
);
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();
function onChange(event: Event) {
  const input = event.target as HTMLInputElement;
  if (props.readonly) {
    input.checked = props.modelValue;
    return;
  }
  emit("update:modelValue", input.checked);
}
const inputId = useId();
const describedBy = computed(() => {
  const ids: string[] = [];
  if (props.hint) ids.push(`${inputId}-hint`);
  if (props.error) ids.push(`${inputId}-error`);
  return ids.length ? ids.join(" ") : undefined;
});
</script>

<template>
  <div class="base-checkbox">
    <label class="base-checkbox__row" :for="inputId">
      <input
        :id="inputId"
        class="base-checkbox__input"
        type="checkbox"
        :checked="modelValue"
        :name="name"
        :disabled="disabled"
        :aria-disabled="readonly || undefined"
        :required="required"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="describedBy"
        :data-testid="testId"
        @change="onChange"
      />
      <span class="base-checkbox__label">{{ label }}</span>
    </label>
    <p v-if="hint" :id="`${inputId}-hint`" class="base-checkbox__hint">{{ hint }}</p>
    <p v-if="error" :id="`${inputId}-error`" class="base-checkbox__error" role="alert">
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.base-checkbox {
  display: grid;
  gap: var(--space-1);
}
.base-checkbox__row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--touch-target-min);
  cursor: pointer;
}
.base-checkbox__input {
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  flex: none;
  accent-color: var(--color-primary);
  cursor: pointer;
}
.base-checkbox__input:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.base-checkbox__input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.base-checkbox__label {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text);
}
.base-checkbox__hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.base-checkbox__error {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-danger);
}
</style>
