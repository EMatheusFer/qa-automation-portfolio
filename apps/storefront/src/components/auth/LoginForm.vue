<script setup lang="ts">
import { computed, nextTick, reactive, ref } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import {
  validateEmail,
  validateLoginPassword,
  type ValidationErrorKey,
} from "../../auth/validation";
import { messages, type Locale } from "../../i18n/messages";
import BaseButton from "../BaseButton.vue";
import BaseCheckbox from "../BaseCheckbox.vue";
import BaseInput from "../BaseInput.vue";
import FormAlert from "../FormAlert.vue";
import PasswordInput from "../PasswordInput.vue";
import AuthLayout from "./AuthLayout.vue";

/**
 * Presentational login form: owns field state and client validation,
 * emits a clean payload, and renders server answers passed by the view
 * (generic credential error, lockout wait, connection failure) as a
 * form-level alert — never attached to one field, so it cannot reveal
 * whether the email or the password was wrong.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    submitting?: boolean;
    formError?: string;
    emailError?: string;
    passwordError?: string;
    notice?: string;
    noticeVariant?: "success" | "info";
    registerTo?: RouteLocationRaw;
    forgotPasswordTo?: RouteLocationRaw;
  }>(),
  {
    locale: "en",
    submitting: false,
    formError: undefined,
    emailError: undefined,
    passwordError: undefined,
    notice: undefined,
    noticeVariant: "info",
    registerTo: "/register",
    forgotPasswordTo: "/forgot-password",
  },
);
const emit = defineEmits<{
  submit: [payload: { email: string; password: string; rememberMe: boolean }];
  "clear-field-error": [field: "email" | "password"];
}>();

const copy = computed(() => messages[props.locale]);
const email = ref("");
const password = ref("");
const rememberMe = ref(false);
const errors = reactive<{ email?: ValidationErrorKey; password?: ValidationErrorKey }>({});
const emailRef = ref<InstanceType<typeof BaseInput> | null>(null);
const passwordRef = ref<InstanceType<typeof PasswordInput> | null>(null);
const rootRef = ref<HTMLElement | null>(null);

function fieldError(key: ValidationErrorKey | undefined): string | undefined {
  return key ? copy.value.validation[key] : undefined;
}
const emailFieldError = computed(() => fieldError(errors.email) ?? props.emailError);
const passwordFieldError = computed(() => fieldError(errors.password) ?? props.passwordError);

function onEmailInput() {
  errors.email = undefined;
  if (props.emailError) emit("clear-field-error", "email");
}
function onPasswordInput() {
  errors.password = undefined;
  if (props.passwordError) emit("clear-field-error", "password");
}

function onSubmit() {
  errors.email = validateEmail(email.value);
  errors.password = validateLoginPassword(password.value);
  if (errors.email || errors.password) {
    // Focus the first invalid field so keyboard and screen-reader users
    // land on the problem, not at the top of the form.
    void nextTick(() => (errors.email ? emailRef.value : passwordRef.value)?.focus());
    return;
  }
  emit("submit", {
    email: email.value.trim(),
    password: password.value,
    rememberMe: rememberMe.value,
  });
}

/** Move focus to the form-level error after a failed server attempt. */
function focusFormError() {
  rootRef.value?.querySelector<HTMLElement>('[data-testid="login-form-error"]')?.focus();
}
function focusField(field: "email" | "password") {
  (field === "email" ? emailRef.value : passwordRef.value)?.focus();
}
defineExpose({ focusFormError, focusField });
</script>

<template>
  <div ref="rootRef">
    <AuthLayout
      :title="copy.login.title"
      :subtitle="copy.login.subtitle"
      test-id="login-card"
      title-test-id="login-title"
    >
      <FormAlert v-if="notice" :variant="noticeVariant" test-id="login-notice">
        {{ notice }}
      </FormAlert>
      <FormAlert v-if="formError" variant="danger" test-id="login-form-error">
        {{ formError }}
      </FormAlert>

      <form class="auth-form" data-testid="login-form" novalidate @submit.prevent="onSubmit">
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
          :disabled="submitting"
          test-id="login-email"
          @update:model-value="onEmailInput"
        />
        <PasswordInput
          ref="passwordRef"
          v-model="password"
          :label="copy.auth.password"
          name="password"
          autocomplete="current-password"
          required
          :locale="locale"
          :error="passwordFieldError"
          :disabled="submitting"
          test-id="login-password"
          @update:model-value="onPasswordInput"
        />
        <div class="auth-form__row">
          <BaseCheckbox
            v-model="rememberMe"
            :label="copy.login.rememberMe"
            name="rememberMe"
            :disabled="submitting"
            test-id="login-remember-me"
          />
          <RouterLink
            class="auth-link"
            :to="forgotPasswordTo"
            data-testid="login-forgot-password-link"
          >
            {{ copy.login.forgotPassword }}
          </RouterLink>
        </div>
        <BaseButton
          type="submit"
          class="auth-form__submit"
          size="lg"
          :loading="submitting"
          test-id="login-submit"
        >
          {{ copy.login.submit }}
        </BaseButton>
      </form>

      <template #footer>
        {{ copy.login.noAccount }}
        <RouterLink class="auth-link" :to="registerTo" data-testid="login-register-link">
          {{ copy.login.createAccount }}
        </RouterLink>
      </template>
    </AuthLayout>
  </div>
</template>
