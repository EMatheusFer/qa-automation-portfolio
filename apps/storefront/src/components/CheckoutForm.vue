<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import {
  firstInvalidField,
  validateCheckout,
  type CheckoutErrorKeys,
  type CheckoutField,
  type CheckoutValues,
} from "../checkout/validation";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import BaseInput from "./BaseInput.vue";
import BaseSelect from "./BaseSelect.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Checkout form: contact/shipping address + simulated card payment.
 * Validation runs field by field on submit (and clears a field's error
 * as it is fixed); errors sit next to their field in text and focus
 * moves to the first invalid field. The full card number stays in this
 * component — the parent sends only last-4/expiry to the API.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    initialEmail?: string;
    initialName?: string;
    submitting?: boolean;
  }>(),
  { locale: "en", initialEmail: "", initialName: "", submitting: false },
);
const emit = defineEmits<{ submit: [values: CheckoutValues] }>();

const copy = computed(() => messages[props.locale].checkout);
const values = reactive<CheckoutValues>({
  fullName: props.initialName,
  email: props.initialEmail,
  addressLine: "",
  city: "",
  state: "",
  postalCode: "",
  country: props.locale === "pt-BR" ? "BR" : "US",
  cardNumber: "",
  cardExpiry: "",
  cardCvc: "",
});
const errorKeys = ref<CheckoutErrorKeys>({});
const fieldRefs = new Map<CheckoutField, { focus: () => void }>();

function registerRef(field: CheckoutField) {
  return (instance: unknown) => {
    if (instance && typeof (instance as { focus?: unknown }).focus === "function") {
      fieldRefs.set(field, instance as { focus: () => void });
    }
  };
}

function errorFor(field: CheckoutField): string | undefined {
  const key = errorKeys.value[field];
  return key ? copy.value.errors[key] : undefined;
}

function onFieldInput(field: CheckoutField, value: string) {
  values[field] = value;
  if (errorKeys.value[field]) {
    const next = { ...errorKeys.value };
    delete next[field];
    errorKeys.value = next;
  }
}

function onSubmit() {
  const errors = validateCheckout(values);
  errorKeys.value = errors;
  const first = firstInvalidField(errors);
  if (first) {
    fieldRefs.get(first)?.focus();
    return;
  }
  emit("submit", { ...values });
}

const countryOptions = computed(() =>
  Object.entries(copy.value.countries).map(([value, label]) => ({ value, label })),
);
</script>

<template>
  <form class="checkout-form" data-testid="checkout-form" novalidate @submit.prevent="onSubmit">
    <fieldset class="checkout-form__section">
      <legend>{{ copy.contactSection }}</legend>
      <div class="checkout-form__grid">
        <BaseInput
          :ref="registerRef('fullName')"
          :model-value="values.fullName"
          :label="copy.fullName"
          name="fullName"
          autocomplete="name"
          required
          :error="errorFor('fullName')"
          test-id="checkout-full-name"
          @update:model-value="onFieldInput('fullName', $event)"
        />
        <BaseInput
          :ref="registerRef('email')"
          :model-value="values.email"
          :label="copy.email"
          type="email"
          name="email"
          autocomplete="email"
          required
          :error="errorFor('email')"
          test-id="checkout-email"
          @update:model-value="onFieldInput('email', $event)"
        />
        <BaseInput
          :ref="registerRef('addressLine')"
          :model-value="values.addressLine"
          :label="copy.addressLine"
          name="addressLine"
          autocomplete="street-address"
          required
          :error="errorFor('addressLine')"
          test-id="checkout-address"
          @update:model-value="onFieldInput('addressLine', $event)"
        />
        <BaseInput
          :ref="registerRef('city')"
          :model-value="values.city"
          :label="copy.city"
          name="city"
          autocomplete="address-level2"
          required
          :error="errorFor('city')"
          test-id="checkout-city"
          @update:model-value="onFieldInput('city', $event)"
        />
        <BaseInput
          :ref="registerRef('state')"
          :model-value="values.state"
          :label="copy.state"
          name="state"
          autocomplete="address-level1"
          required
          :error="errorFor('state')"
          test-id="checkout-state"
          @update:model-value="onFieldInput('state', $event)"
        />
        <BaseInput
          :ref="registerRef('postalCode')"
          :model-value="values.postalCode"
          :label="copy.postalCode"
          name="postalCode"
          autocomplete="postal-code"
          required
          :error="errorFor('postalCode')"
          test-id="checkout-postal-code"
          @update:model-value="onFieldInput('postalCode', $event)"
        />
        <BaseSelect
          :model-value="values.country"
          :label="copy.country"
          :options="countryOptions"
          name="country"
          :error="errorFor('country')"
          test-id="checkout-country"
          @update:model-value="onFieldInput('country', $event)"
        />
      </div>
    </fieldset>

    <fieldset class="checkout-form__section">
      <legend>{{ copy.paymentSection }}</legend>
      <FormAlert variant="info" test-id="checkout-payment-note">
        {{ copy.paymentNote }}
      </FormAlert>
      <div class="checkout-form__grid">
        <BaseInput
          :ref="registerRef('cardNumber')"
          :model-value="values.cardNumber"
          :label="copy.cardNumber"
          name="cardNumber"
          autocomplete="cc-number"
          input-mode="numeric"
          placeholder="4242 4242 4242 4242"
          required
          :error="errorFor('cardNumber')"
          test-id="checkout-card-number"
          @update:model-value="onFieldInput('cardNumber', $event)"
        />
        <BaseInput
          :ref="registerRef('cardExpiry')"
          :model-value="values.cardExpiry"
          :label="copy.cardExpiry"
          name="cardExpiry"
          autocomplete="cc-exp"
          input-mode="numeric"
          placeholder="12/30"
          required
          :error="errorFor('cardExpiry')"
          test-id="checkout-card-expiry"
          @update:model-value="onFieldInput('cardExpiry', $event)"
        />
        <BaseInput
          :ref="registerRef('cardCvc')"
          :model-value="values.cardCvc"
          :label="copy.cardCvc"
          name="cardCvc"
          autocomplete="cc-csc"
          input-mode="numeric"
          required
          :error="errorFor('cardCvc')"
          test-id="checkout-card-cvc"
          @update:model-value="onFieldInput('cardCvc', $event)"
        />
      </div>
    </fieldset>

    <BaseButton type="submit" size="lg" :loading="submitting" test-id="checkout-place-order">
      {{ submitting ? copy.placingOrder : copy.placeOrder }}
    </BaseButton>
  </form>
</template>

<style scoped>
.checkout-form {
  display: grid;
  gap: var(--space-8);
}
.checkout-form__section {
  display: grid;
  gap: var(--space-4);
  margin: 0;
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.checkout-form__section legend {
  padding: 0 var(--space-2);
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--color-text);
}
.checkout-form__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--space-4);
}
</style>
