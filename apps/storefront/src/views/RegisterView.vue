<script setup lang="ts">
import { computed, nextTick, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { AuthApiError, authApi } from "../auth/authApi";
import { safeRedirectPath } from "../auth/redirect";
import { useSession } from "../auth/useSession";
import { serverValidationFieldError } from "../auth/validation";
import RegisterForm from "../components/auth/RegisterForm.vue";
import { useLocale } from "../composables/useLocale";

const route = useRoute();
const router = useRouter();
const session = useSession();
const { locale, copy } = useLocale();

const submitting = ref(false);
const formError = ref<string | undefined>(undefined);
const fieldErrors = reactive<{ name?: string; email?: string; password?: string }>({});
const formRef = ref<InstanceType<typeof RegisterForm> | null>(null);

const loginTo = computed(() =>
  typeof route.query.redirect === "string" && route.query.redirect
    ? { path: "/login", query: { redirect: route.query.redirect } }
    : "/login",
);

async function onSubmit(payload: { name: string; email: string; password: string }) {
  submitting.value = true;
  formError.value = undefined;
  fieldErrors.name = undefined;
  fieldErrors.email = undefined;
  fieldErrors.password = undefined;
  try {
    // Registration signs the user in immediately (201 + session cookie).
    const user = await authApi.register(payload);
    session.signIn(user);
    await router.replace(safeRedirectPath(route.query.redirect));
  } catch (error) {
    const fieldError = serverValidationFieldError(error, copy.value);
    if (error instanceof AuthApiError && error.status === 409) {
      fieldErrors.email = copy.value.register.emailTaken;
      await nextTick();
      formRef.value?.focusField("email");
    } else if (fieldError) {
      fieldErrors[fieldError.field] = fieldError.message;
      await nextTick();
      formRef.value?.focusField(fieldError.field);
    } else {
      formError.value =
        error instanceof AuthApiError && error.code === "NETWORK_ERROR"
          ? copy.value.auth.unavailable
          : copy.value.auth.genericError;
      await nextTick();
      formRef.value?.focusFormError();
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <RegisterForm
      ref="formRef"
      :locale="locale"
      :submitting="submitting"
      :form-error="formError"
      :name-error="fieldErrors.name"
      :email-error="fieldErrors.email"
      :password-error="fieldErrors.password"
      :login-to="loginTo"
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
