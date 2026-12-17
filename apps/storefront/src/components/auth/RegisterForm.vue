<script setup lang="ts">
import { computed, nextTick, reactive, ref } from "vue";
import { RouterLink, type RouteLocationRaw } from "vue-router";
import {
  validateEmail,
  validateName,
  validateNewPassword,
  type ValidationErrorKey,
} from "../../auth/validation";
import { messages, type Locale } from "../../i18n/messages";
import BaseButton from "../BaseButton.vue";
import BaseInput from "../BaseInput.vue";
import FormAlert from "../FormAlert.vue";
import PasswordInput from "../PasswordInput.vue";
import AuthLayout from "./AuthLayout.vue";

/**
 * Presentational registration form. The duplicate-email answer (409)
 * arrives as `emailError` from the view and is shown on the email field
 * itself, where the user can fix it; other server failures are a
 * form-level alert.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    submitting?: boolean;
    formError?: string;
    nameError?: string;
    emailError?: string;
    passwordError?: string;
    loginTo?: RouteLocationRaw;
  }>(),
  {
    locale: "en",
    submitting: false,
    formError: undefined,
    nameError: undefined,
    emailError: undefined,
    passwordError: undefined,
    loginTo: "/login",
  },
);
const emit = defineEmits<{
  submit: [payload: { name: string; email: string; password: string }];
  "clear-field-error": [field: "name" | "email" | "password"];
}>();

const copy = computed(() => messages[props.locale]);
const name = ref("");
const email = ref("");
const password = ref("");
const errors = reactive<{
  name?: ValidationErrorKey;
  email?: ValidationErrorKey;
  password?: ValidationErrorKey;
}>({});
const nameRef = ref<InstanceType<typeof BaseInput> | null>(null);
const emailRef = ref<InstanceType<typeof BaseInput> | null>(null);
const passwordRef = ref<InstanceType<typeof PasswordInput> | null>(null);
const rootRef = ref<HTMLElement | null>(null);

const nameFieldError = computed(
  () => (errors.name ? copy.value.validation[errors.name] : undefined) ?? props.nameError,
);
const emailFieldError = computed(
  () => (errors.email ? copy.value.validation[errors.email] : undefined) ?? props.emailError,
);
const passwordFieldError = computed(
  () =>
    (errors.password ? copy.value.validation[errors.password] : undefined) ?? props.passwordError,
);

function onSubmit() {
  if (props.submitting) return;
  errors.name = validateName(name.value);
  errors.email = validateEmail(email.value);
  errors.password = validateNewPassword(password.value);
  const firstInvalid = errors.name
    ? nameRef.value
    : errors.email
      ? emailRef.value
      : errors.password
        ? passwordRef.value
        : null;
  if (firstInvalid) {
    void nextTick(() => firstInvalid.focus());
    return;
  }
  emit("submit", {
    name: name.value.trim(),
    email: email.value.trim(),
    password: password.value,
  });
}

const validators = {
  name: validateName,
  email: validateEmail,
  password: validateNewPassword,
} as const;
const values = { name, email, password };
function onFieldInput(field: "name" | "email" | "password", value: string) {
  const serverError =
    field === "name" ? props.nameError : field === "email" ? props.emailError : props.passwordError;
  if (errors[field] || serverError) {
    errors[field] = validators[field](value);
    if (!errors[field] && serverError) emit("clear-field-error", field);
  }
}
function onFieldBlur(field: "name" | "email" | "password") {
  // Touched means visited: tabbing through empty validates too.
  errors[field] = validators[field](values[field].value);
}

/** Focus helpers for server answers mapped back onto the form. */
function focusField(field: "name" | "email" | "password") {
  const refs = { name: nameRef, email: emailRef, password: passwordRef };
  refs[field].value?.focus();
}
function focusFormError() {
  rootRef.value?.querySelector<HTMLElement>('[data-testid="register-form-error"]')?.focus();
}
defineExpose({ focusField, focusFormError });
</script>

<template>
  <div ref="rootRef">
    <AuthLayout
      :title="copy.register.title"
      :subtitle="copy.register.subtitle"
      test-id="register-card"
      title-test-id="register-title"
    >
      <FormAlert v-if="formError" variant="danger" test-id="register-form-error">
        {{ formError }}
      </FormAlert>

      <form class="auth-form" data-testid="register-form" novalidate @submit.prevent="onSubmit">
        <p class="auth-required-note">{{ copy.auth.requiredNote }}</p>
        <BaseInput
          ref="nameRef"
          v-model="name"
          :label="copy.auth.name"
          type="text"
          name="name"
          autocomplete="name"
          required
          :placeholder="copy.auth.namePlaceholder"
          :error="nameFieldError"
          :readonly="submitting"
          test-id="register-name"
          @update:model-value="onFieldInput('name', $event)"
          @blur="onFieldBlur('name')"
        />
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
          test-id="register-email"
          @update:model-value="onFieldInput('email', $event)"
          @blur="onFieldBlur('email')"
        />
        <PasswordInput
          ref="passwordRef"
          v-model="password"
          :label="copy.auth.password"
          name="password"
          autocomplete="new-password"
          required
          :locale="locale"
          :hint="copy.auth.passwordHint"
          :error="passwordFieldError"
          :readonly="submitting"
          test-id="register-password"
          @update:model-value="onFieldInput('password', $event)"
          @blur="onFieldBlur('password')"
        />
        <BaseButton
          type="submit"
          class="auth-form__submit"
          size="lg"
          :loading="submitting"
          test-id="register-submit"
        >
          {{ copy.register.submit }}
        </BaseButton>
      </form>

      <template #footer>
        {{ copy.register.haveAccount }}
        <RouterLink class="auth-link" :to="loginTo" data-testid="register-login-link">
          {{ copy.register.signIn }}
        </RouterLink>
      </template>
    </AuthLayout>
  </div>
</template>
