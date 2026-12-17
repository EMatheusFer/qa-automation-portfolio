<script setup lang="ts">
import { computed, ref, useId } from "vue";

/**
 * Multi-line sibling of BaseInput (admin descriptions): same label,
 * hint, error and focus contract, so forms validate and focus it the
 * same way as a one-line field.
 */
const props = withDefaults(
  defineProps<{
    modelValue: string;
    label: string;
    rows?: number;
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    name?: string;
    testId?: string;
  }>(),
  {
    rows: 3,
    placeholder: undefined,
    hint: undefined,
    error: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    testId: undefined,
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string]; blur: [event: FocusEvent] }>();
const inputId = useId();
const inputRef = ref<HTMLTextAreaElement | null>(null);
const describedBy = computed(() => {
  const ids: string[] = [];
  if (props.hint) ids.push(`${inputId}-hint`);
  if (props.error) ids.push(`${inputId}-error`);
  return ids.length ? ids.join(" ") : undefined;
});
function focus() {
  inputRef.value?.focus();
}
defineExpose({ focus });
</script>

<template>
  <div class="base-textarea">
    <label class="base-textarea__label" :for="inputId">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <textarea
      :id="inputId"
      ref="inputRef"
      class="base-textarea__field"
      :class="{ 'base-textarea__field--error': error }"
      :rows="rows"
      :value="modelValue"
      :placeholder="placeholder"
      :name="name"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="describedBy"
      :data-testid="testId"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      @blur="emit('blur', $event)"
    />
    <p v-if="hint" :id="`${inputId}-hint`" class="base-textarea__hint">{{ hint }}</p>
    <p v-if="error" :id="`${inputId}-error`" class="base-textarea__error" role="alert">
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.base-textarea {
  display: grid;
  gap: var(--space-2);
}
.base-textarea__label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
}
.base-textarea__field {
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
  resize: vertical;
}
.base-textarea__field::placeholder {
  color: var(--color-text-muted);
}
.base-textarea__field:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 1px;
  border-color: var(--color-text);
}
.base-textarea__field:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.base-textarea__field--error {
  border-color: var(--color-danger);
}
.base-textarea__hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.base-textarea__error {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-danger);
}
</style>
