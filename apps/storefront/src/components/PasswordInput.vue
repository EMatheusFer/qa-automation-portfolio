<script setup lang="ts">
import { computed, ref } from "vue";
import { messages, type Locale } from "../i18n/messages";
import BaseInput from "./BaseInput.vue";

/**
 * Password field with a show/hide toggle, built on BaseInput so label,
 * hint, error and aria wiring stay identical to every other field.
 * The toggle is a real 44px button with visible text ("Show"/"Hide")
 * and an accessible name starting with that text (label-in-name) that
 * changes with the state — no `aria-pressed` on top of it, since a
 * changing name plus a pressed state announces the same thing twice.
 */
const props = withDefaults(
  defineProps<{
    modelValue: string;
    label: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    name?: string;
    autocomplete?: string;
    locale?: Locale;
    defaultVisible?: boolean;
    testId?: string;
    toggleTestId?: string;
  }>(),
  {
    placeholder: undefined,
    hint: undefined,
    error: undefined,
    disabled: false,
    readonly: false,
    required: false,
    name: undefined,
    autocomplete: undefined,
    locale: "en",
    defaultVisible: false,
    testId: undefined,
    toggleTestId: undefined,
  },
);
const emit = defineEmits<{ "update:modelValue": [value: string]; blur: [] }>();

const visible = ref(props.defaultVisible);
const rootRef = ref<HTMLElement | null>(null);
const copy = computed(() => messages[props.locale].auth);
const baseInputRef = ref<InstanceType<typeof BaseInput> | null>(null);
const resolvedToggleTestId = computed(
  () => props.toggleTestId ?? (props.testId ? `${props.testId}-toggle` : undefined),
);

function focus() {
  baseInputRef.value?.focus();
}
function onToggle() {
  if (!props.readonly) visible.value = !visible.value;
}
/**
 * Moving between the input and its show/hide toggle is still inside
 * the field: it must not trigger blur validation mid-interaction
 * (tabbing to Show with an empty password is not "leaving" it).
 * Blur only fires when focus leaves the whole control.
 */
function onBlurWithin(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && rootRef.value?.contains(next)) return;
  emit("blur");
}
defineExpose({ focus });
</script>

<template>
  <div ref="rootRef">
    <BaseInput
      ref="baseInputRef"
      :model-value="modelValue"
      :label="label"
      :type="visible ? 'text' : 'password'"
      :placeholder="placeholder"
      :hint="hint"
      :error="error"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :name="name"
      :autocomplete="autocomplete"
      :test-id="testId"
      @update:model-value="emit('update:modelValue', $event)"
      @blur="onBlurWithin"
    >
      <template #action>
        <button
          type="button"
          class="password-input__toggle"
          :disabled="disabled"
          :aria-disabled="readonly || undefined"
          :aria-label="visible ? copy.hidePasswordLabel : copy.showPasswordLabel"
          :data-testid="resolvedToggleTestId"
          @click="onToggle"
          @blur="onBlurWithin"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
            <path v-if="visible" d="m4 4 16 16" />
          </svg>
          <span>{{ visible ? copy.hidePassword : copy.showPassword }}</span>
        </button>
      </template>
    </BaseInput>
  </div>
</template>

<style scoped>
.password-input__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--touch-target-min);
  min-width: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.password-input__toggle:hover:not(:disabled) {
  color: var(--color-text);
  background: var(--color-surface-elevated);
}
.password-input__toggle:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
}
.password-input__toggle:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
