<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import { validateEmail, type ValidationErrorKey } from "../../auth/validation";
import { messages, type Locale } from "../../i18n/messages";
import BaseButton from "../BaseButton.vue";
import BaseInput from "../BaseInput.vue";
import FormAlert from "../FormAlert.vue";
import AuthLayout from "./AuthLayout.vue";

/**
 * Presentational forgot-password form. The success state (`sent`) shows
 * the same generic, honest message the API gives — a token was created,
 * no email was claimed — whether or not the account exists.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    submitting?: boolean;
    formError?: string;
    emailError?: string;
    sent?: boolean;
    loginTo?: RouteLocationRaw;
  }>(),
  {
    locale: "en",
    submitting: false,
    formError: undefined,
    emailError: undefined,
    sent: false,
    loginTo: "/login",
  },
);
const emit = defineEmits<{
  submit: [payload: { email: string }];
  "clear-field-error": [field: "email"];
  "change-email": [];
}>();

const copy = computed(() => messages[props.locale]);
const email = ref("");
const error = ref<ValidationErrorKey | undefined>(undefined);
const emailRef = ref<InstanceType<typeof BaseInput> | null>(null);
const rootRef = ref<HTMLElement | null>(null);

function onSubmit() {
  if (props.submitting) return;
  error.value = validateEmail(email.value);
  if (error.value) {
    void nextTick(() => emailRef.value?.focus());
    return;
  }
  emit("submit", { email: email.value.trim() });
}

const emailFieldError = computed(
  () => (error.value ? copy.value.validation[error.value] : undefined) ?? props.emailError,
);

function onEmailInput(value: string) {
  if (error.value || props.emailError) {
    error.value = validateEmail(value);
    if (!error.value && props.emailError) emit("clear-field-error", "email");
  }
}
function onEmailBlur() {
  error.value = validateEmail(email.value);
}
function focusField() {
  emailRef.value?.focus();
}
function focusFormError() {
  rootRef.value?.querySelector<HTMLElement>('[data-testid="forgot-password-form-error"]')?.focus();
}
function focusSent() {
  rootRef.value?.querySelector<HTMLElement>('[data-testid="forgot-password-sent"]')?.focus();
}
defineExpose({ focusFormError, focusSent, focusField });
</script>

<template>
  <div ref="rootRef">
    <AuthLayout
      :title="copy.forgotPassword.title"
      :subtitle="copy.forgotPassword.subtitle"
      test-id="forgot-password-card"
      title-test-id="forgot-password-title"
    >
      <FormAlert
        v-if="sent"
        variant="success"
        :title="copy.forgotPassword.sentTitle"
        test-id="forgot-password-sent"
      >
        {{ copy.forgotPassword.sent }}
      </FormAlert>
      <FormAlert v-if="formError" variant="danger" test-id="forgot-password-form-error">
        {{ formError }}
      </FormAlert>

      <BaseButton
        v-if="sent"
        variant="secondary"
        class="auth-form__submit"
        test-id="forgot-password-change-email"
        @click="emit('change-email')"
      >
        {{ copy.forgotPassword.changeEmail }}
      </BaseButton>

      <form
        v-if="!sent"
        class="auth-form"
        data-testid="forgot-password-form"
        novalidate
        @submit.prevent="onSubmit"
      >
        <p class="auth-required-note">{{ copy.auth.requiredNote }}</p>
        <BaseInput
          ref="emailRef"
          v-model="email"
          :label="copy.auth.email"
          type="email"
          name="email"
          autocomplete="email"
          required
          :placeholder="copy.auth.emailPlaceholder"
          :error="emailFieldError"
          :readonly="submitting"
          test-id="forgot-password-email"
          @update:model-value="onEmailInput"
          @blur="onEmailBlur"
        />
        <BaseButton
          type="submit"
          class="auth-form__submit"
          size="lg"
          :loading="submitting"
          test-id="forgot-password-submit"
        >
          {{ copy.forgotPassword.submit }}
        </BaseButton>
      </form>

      <template #footer>
        <RouterLink class="auth-link" :to="loginTo" data-testid="forgot-password-back-link">
          {{ copy.forgotPassword.backToSignIn }}
        </RouterLink>
      </template>
    </AuthLayout>
  </div>
</template>
