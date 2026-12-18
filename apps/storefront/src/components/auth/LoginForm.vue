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

// Blur validates once visited (tabbing through empty counts); typing
// only clears an error when the
// new value is actually valid (server field errors included).
function onEmailInput(value: string) {
  if (errors.email || props.emailError) {
    errors.email = validateEmail(value);
    if (!errors.email && props.emailError) emit("clear-field-error", "email");
  }
}
function onPasswordInput(value: string) {
  if (errors.password || props.passwordError) {
    errors.password = validateLoginPassword(value);
    if (!errors.password && props.passwordError) emit("clear-field-error", "password");
  }
}
function onEmailBlur() {
  errors.email = validateEmail(email.value);
}
function onPasswordBlur() {
  errors.password = validateLoginPassword(password.value);
}

function onSubmit() {
  if (props.submitting) return;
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
          test-id="login-email"
          @update:model-value="onEmailInput"
          @blur="onEmailBlur"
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
          :readonly="submitting"
          test-id="login-password"
          @update:model-value="onPasswordInput"
          @blur="onPasswordBlur"
        />
        <div class="auth-form__row">
          <BaseCheckbox
            v-model="rememberMe"
            :label="copy.login.rememberMe"
            name="rememberMe"
            :readonly="submitting"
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
        <!-- The header offers only Sign in, so account creation is the
             clear secondary action here, not a quiet text link. -->
        <span class="auth-footer-note">{{ copy.login.noAccount }}</span>
        <RouterLink
          class="auth-link auth-link--secondary"
          :to="registerTo"
          data-testid="login-register-link"
        >
          {{ copy.login.createAccount }}
        </RouterLink>
      </template>
    </AuthLayout>
  </div>
</template>
