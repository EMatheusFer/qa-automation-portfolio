<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import { validateNewPassword, type ValidationErrorKey } from "../../auth/validation";
import { messages, type Locale } from "../../i18n/messages";
import BaseButton from "../BaseButton.vue";
import FormAlert from "../FormAlert.vue";
import PasswordInput from "../PasswordInput.vue";
import AuthLayout from "./AuthLayout.vue";

/**
 * Presentational reset-password form. Without a token in the link
 * (`tokenMissing`) there is nothing to submit, so the form is replaced
 * by an explanation and the way to request a new link. An invalid or
 * expired token answer arrives as `formError` from the view.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    submitting?: boolean;
    formError?: string;
    passwordError?: string;
    tokenMissing?: boolean;
    forgotPasswordTo?: RouteLocationRaw;
    loginTo?: RouteLocationRaw;
  }>(),
  {
    locale: "en",
    submitting: false,
    formError: undefined,
    passwordError: undefined,
    tokenMissing: false,
    forgotPasswordTo: "/forgot-password",
    loginTo: "/login",
  },
);
const emit = defineEmits<{
  submit: [payload: { password: string }];
  "clear-field-error": [field: "password"];
}>();

const copy = computed(() => messages[props.locale]);
const password = ref("");
const error = ref<ValidationErrorKey | undefined>(undefined);
const passwordRef = ref<InstanceType<typeof PasswordInput> | null>(null);
const rootRef = ref<HTMLElement | null>(null);

function onSubmit() {
  if (props.submitting) return;
  error.value = validateNewPassword(password.value);
  if (error.value) {
    void nextTick(() => passwordRef.value?.focus());
    return;
  }
  emit("submit", { password: password.value });
}

const passwordFieldError = computed(
  () => (error.value ? copy.value.validation[error.value] : undefined) ?? props.passwordError,
);

function onPasswordInput(value: string) {
  if (error.value || props.passwordError) {
    error.value = validateNewPassword(value);
    if (!error.value && props.passwordError) emit("clear-field-error", "password");
  }
}
function onPasswordBlur() {
  error.value = validateNewPassword(password.value);
}
function focusField() {
  passwordRef.value?.focus();
}
function focusFormError() {
  rootRef.value?.querySelector<HTMLElement>('[data-testid="reset-password-form-error"]')?.focus();
}
defineExpose({ focusFormError, focusField });
</script>

<template>
  <div ref="rootRef">
    <AuthLayout
      :title="copy.resetPassword.title"
      :subtitle="copy.resetPassword.subtitle"
      test-id="reset-password-card"
      title-test-id="reset-password-title"
    >
      <FormAlert v-if="tokenMissing" variant="danger" test-id="reset-password-missing-token">
        {{ copy.resetPassword.missingToken }}
      </FormAlert>
      <FormAlert v-if="formError" variant="danger" test-id="reset-password-form-error">
        {{ formError }}
      </FormAlert>

      <form
        v-if="!tokenMissing"
        class="auth-form"
        data-testid="reset-password-form"
        novalidate
        @submit.prevent="onSubmit"
      >
        <p class="auth-required-note">{{ copy.auth.requiredNote }}</p>
        <PasswordInput
          ref="passwordRef"
          v-model="password"
          :label="copy.auth.newPassword"
          name="password"
          autocomplete="new-password"
          required
          :locale="locale"
          :hint="copy.auth.passwordHint"
          :error="passwordFieldError"
          :readonly="submitting"
          test-id="reset-password-password"
          @update:model-value="onPasswordInput"
          @blur="onPasswordBlur"
        />
        <BaseButton
          type="submit"
          class="auth-form__submit"
          size="lg"
          :loading="submitting"
          test-id="reset-password-submit"
        >
          {{ copy.resetPassword.submit }}
        </BaseButton>
      </form>

      <template #footer>
        <RouterLink
          class="auth-link"
          :to="forgotPasswordTo"
          data-testid="reset-password-request-new-link"
        >
          {{ copy.resetPassword.requestNew }}
        </RouterLink>
        <RouterLink class="auth-link" :to="loginTo" data-testid="reset-password-back-link">
          {{ copy.resetPassword.backToSignIn }}
        </RouterLink>
      </template>
    </AuthLayout>
  </div>
</template>
