<script setup lang="ts">
import { nextTick, ref } from "vue";
import { AuthApiError, authApi } from "../auth/authApi";
import { serverValidationFieldError } from "../auth/validation";
import ForgotPasswordForm from "../components/auth/ForgotPasswordForm.vue";
import { useLocale } from "../composables/useLocale";

const { locale, copy } = useLocale();

const submitting = ref(false);
const sent = ref(false);
const formError = ref<string | undefined>(undefined);
const emailError = ref<string | undefined>(undefined);
const formRef = ref<InstanceType<typeof ForgotPasswordForm> | null>(null);

async function onSubmit(payload: { email: string }) {
  submitting.value = true;
  formError.value = undefined;
  emailError.value = undefined;
  try {
    await authApi.forgotPassword(payload.email);
    // The API answers identically for registered and unknown emails;
    // the screen shows that same generic, honest message.
    sent.value = true;
    await nextTick();
    formRef.value?.focusSent();
  } catch (error) {
    const fieldError = serverValidationFieldError(error, copy.value);
    if (fieldError?.field === "email") {
      emailError.value = fieldError.message;
      await nextTick();
      formRef.value?.focusField();
      return;
    }
    formError.value =
      error instanceof AuthApiError && error.code === "NETWORK_ERROR"
        ? copy.value.auth.unavailable
        : copy.value.auth.genericError;
    await nextTick();
    formRef.value?.focusFormError();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <ForgotPasswordForm
      ref="formRef"
      :locale="locale"
      :submitting="submitting"
      :form-error="formError"
      :email-error="emailError"
      :sent="sent"
      @submit="onSubmit"
      @clear-field-error="emailError = undefined"
      @change-email="sent = false"
    />
  </div>
</template>

<style scoped>
.auth-page {
  padding: var(--space-8) var(--space-4) var(--space-16);
}
</style>
