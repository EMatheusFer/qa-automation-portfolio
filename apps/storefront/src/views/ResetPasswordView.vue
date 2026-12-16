<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { AuthApiError, authApi } from "../auth/authApi";
import { useSession } from "../auth/useSession";
import { serverValidationFieldError } from "../auth/validation";
import ResetPasswordForm from "../components/auth/ResetPasswordForm.vue";
import { useLocale } from "../composables/useLocale";

const route = useRoute();
const router = useRouter();
const session = useSession();
const { locale, copy } = useLocale();

const token = computed(() => (typeof route.query.token === "string" ? route.query.token : ""));
const submitting = ref(false);
const formError = ref<string | undefined>(undefined);
const passwordError = ref<string | undefined>(undefined);
const formRef = ref<InstanceType<typeof ResetPasswordForm> | null>(null);

async function onSubmit(payload: { password: string }) {
  submitting.value = true;
  formError.value = undefined;
  passwordError.value = undefined;
  try {
    await authApi.resetPassword({ token: token.value, password: payload.password });
    // A reset invalidates every existing session server-side, including
    // possibly this browser's: forget the local user before signing in.
    session.clearLocal();
    await router.replace({ path: "/login", query: { reset: "success" } });
  } catch (error) {
    const fieldError = serverValidationFieldError(error, copy.value);
    if (fieldError?.field === "password") {
      passwordError.value = fieldError.message;
      await nextTick();
      formRef.value?.focusField();
      return;
    }
    if (error instanceof AuthApiError && error.code === "INVALID_RESET_TOKEN") {
      formError.value = copy.value.resetPassword.invalidToken;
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
    <ResetPasswordForm
      ref="formRef"
      :locale="locale"
      :submitting="submitting"
      :form-error="formError"
      :password-error="passwordError"
      :token-missing="!token"
      @submit="onSubmit"
      @clear-field-error="passwordError = undefined"
    />
  </div>
</template>

<style scoped>
.auth-page {
  padding: var(--space-8) var(--space-4) var(--space-16);
}
</style>
