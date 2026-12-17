<script setup lang="ts">
import { computed, ref, useId, useSlots } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    label: string;
    type?: "text" | "email" | "password" | "search" | "number";
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Focusable but not editable (e.g. while submitting). */
    readonly?: boolean;
    required?: boolean;
    name?: string;
    autocomplete?: string;
    inputMode?: "text" | "decimal" | "numeric" | "search" | "email";
    testId?: string;
  }>(),
  {
    type: "text",
    placeholder: undefined,
    hint: undefined,
    error: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    autocomplete: undefined,
    inputMode: undefined,
    testId: undefined,
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string]; blur: [event: FocusEvent] }>();
const slots = useSlots();
const inputId = useId();
const inputRef = ref<HTMLInputElement | null>(null);
const hasAction = computed(() => Boolean(slots.action));
const describedBy = computed(() => {
  const ids: string[] = [];
  if (props.hint) ids.push(`${inputId}-hint`);
  if (props.error) ids.push(`${inputId}-error`);
  return ids.length ? ids.join(" ") : undefined;
});

/** Lets forms move focus to the first invalid field after a submit. */
function focus() {
  inputRef.value?.focus();
}
defineExpose({ focus });
</script>

<template>
  <div class="base-input">
    <label class="base-input__label" :for="inputId">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <div class="base-input__control">
      <input
        :id="inputId"
        ref="inputRef"
        class="base-input__field"
        :class="{
          'base-input__field--error': error,
          'base-input__field--with-action': hasAction,
        }"
        :type="type"
        :value="modelValue"
        :placeholder="placeholder"
        :name="name"
        :autocomplete="autocomplete"
        :inputmode="inputMode"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="describedBy"
        :data-testid="testId"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @blur="emit('blur', $event)"
      />
      <!-- Optional inline action (for example the password show/hide toggle). -->
      <div v-if="hasAction" class="base-input__action">
        <slot name="action" />
      </div>
    </div>
    <p v-if="hint" :id="`${inputId}-hint`" class="base-input__hint">{{ hint }}</p>
    <p v-if="error" :id="`${inputId}-error`" class="base-input__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.base-input {
  display: grid;
  gap: var(--space-2);
}
.base-input__label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
}
.base-input__control {
  position: relative;
}
.base-input__field {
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
}
/* Room for the inline action so typed text never slides under it. */
.base-input__field--with-action {
  padding-right: 7rem;
}
.base-input__action {
  position: absolute;
  top: 0;
  right: 0;
  height: 100%;
  display: flex;
  align-items: center;
}
.base-input__field::placeholder {
  color: var(--color-text-muted);
}
.base-input__field:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 1px;
  border-color: var(--color-text);
}
.base-input__field:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.base-input__field--error {
  border-color: var(--color-danger);
}
.base-input__hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.base-input__error {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-danger);
}
</style>
