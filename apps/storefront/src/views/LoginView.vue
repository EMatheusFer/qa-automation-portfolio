<script setup lang="ts">
import { computed, nextTick, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { AuthApiError, authApi } from "../auth/authApi";
import { safeRedirectPath } from "../auth/redirect";
import { useSession } from "../auth/useSession";
import { serverValidationFieldError } from "../auth/validation";
import LoginForm from "../components/auth/LoginForm.vue";
import { useLocale } from "../composables/useLocale";
import { formatWaitTime } from "../i18n/messages";

const route = useRoute();
const router = useRouter();
const session = useSession();
const { locale, copy } = useLocale();

const submitting = ref(false);
const formError = ref<string | undefined>(undefined);
const fieldErrors = reactive<{ email?: string; password?: string }>({});
const formRef = ref<InstanceType<typeof LoginForm> | null>(null);

const notice = computed(() => {
  if (route.query.reset === "success") {
    return { message: copy.value.login.resetSuccess, variant: "success" as const };
  }
  if (typeof route.query.redirect === "string" && route.query.redirect) {
    return { message: copy.value.login.signInToContinue, variant: "info" as const };
  }
  return undefined;
});

// Keep the destination when hopping to registration and back.
const registerTo = computed(() =>
  typeof route.query.redirect === "string" && route.query.redirect
    ? { path: "/register", query: { redirect: route.query.redirect } }
    : "/register",
);

async function onSubmit(payload: { email: string; password: string; rememberMe: boolean }) {
  submitting.value = true;
  formError.value = undefined;
  fieldErrors.email = undefined;
  fieldErrors.password = undefined;
  try {
    const user = await authApi.login(payload);
    session.signIn(user);
    await router.replace(safeRedirectPath(route.query.redirect));
  } catch (error) {
    const fieldError = serverValidationFieldError(error, copy.value, "passwordTooLong");
    if (fieldError && fieldError.field !== "name") {
      fieldErrors[fieldError.field] = fieldError.message;
      await nextTick();
      formRef.value?.focusField(fieldError.field);
      return;
    }
    if (error instanceof AuthApiError && error.status === 401) {
      // Generic on purpose: never reveal which field was wrong.
      formError.value = copy.value.login.invalidCredentials;
    } else if (error instanceof AuthApiError && error.status === 429) {
      formError.value = copy.value.login.locked(
        formatWaitTime(locale.value, error.retryAfterSeconds),
      );
    } else if (error instanceof AuthApiError && error.code === "NETWORK_ERROR") {
      formError.value = copy.value.auth.unavailable;
    } else {
      formError.value = copy.value.auth.genericError;
    }
    await nextTick();
    formRef.value?.focusFormError();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <LoginForm
      ref="formRef"
      :locale="locale"
      :submitting="submitting"
      :form-error="formError"
      :email-error="fieldErrors.email"
      :password-error="fieldErrors.password"
      :notice="notice?.message"
      :notice-variant="notice?.variant"
      :register-to="registerTo"
      @submit="onSubmit"
      @clear-field-error="fieldErrors[$event] = undefined"
    />
  </div>
</template>

<style scoped>
.auth-page {
  padding: var(--space-8) var(--space-4) var(--space-16);
}
</style>
