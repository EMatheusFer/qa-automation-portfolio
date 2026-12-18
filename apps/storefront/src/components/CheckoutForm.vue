<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from "vue";
import type { SavedAddress } from "../account/accountApi";
import {
  ADDRESS_FIELDS,
  CHECKOUT_FIELDS,
  formatCardExpiry,
  formatCardNumber,
  isStateRequired,
  validateCheckout,
  validateCheckoutField,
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
 * Validation runs on blur once a field was visited (never while first
 * typing, and tabbing through an empty required field counts), an error only clears when the value is actually valid, and
 * a failed submit shows an error summary with links to each field and
 * moves focus to it. Card number groups in fours and expiry formats
 * MM/YY as you type (continuous digits accepted). While submitting,
 * fields become readonly (never disabled, which would drop focus
 * from the focused control to <body>) and re-submit is guarded. The full card number
 * stays in this component — the parent sends only last-4/expiry.
 * A saved address (when the parent could load one) prefills name and
 * address fields the user has not touched yet; everything stays
 * editable, edits here never write back to the saved address, and
 * the email always comes from the session, never the saved address.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    initialEmail?: string;
    initialName?: string;
    /** Saved address to prefill from; null/undefined leaves blanks. */
    initialAddress?: SavedAddress | null;
    submitting?: boolean;
    /** Order total for the CTA label ("Place order · $X"). */
    totalCents?: number;
  }>(),
  {
    locale: "en",
    initialEmail: "",
    initialName: "",
    initialAddress: null,
    submitting: false,
    totalCents: undefined,
  },
);
const emit = defineEmits<{ submit: [values: CheckoutValues] }>();

const copy = computed(() => messages[props.locale].checkout);
const values = reactive<CheckoutValues>({
  fullName: props.initialAddress?.fullName ?? props.initialName,
  email: props.initialEmail,
  addressLine: props.initialAddress?.addressLine ?? "",
  addressLine2: props.initialAddress?.addressLine2 ?? "",
  city: props.initialAddress?.city ?? "",
  state: props.initialAddress?.state ?? "",
  postalCode: props.initialAddress?.postalCode ?? "",
  country: props.initialAddress?.country ?? (props.locale === "pt-BR" ? "BR" : "US"),
  cardNumber: "",
  cardExpiry: "",
  cardCvc: "",
});
/** Fields the user typed in: late prefill must never overwrite them. */
const dirtyFields = new Set<CheckoutField>();

// The saved address is fetched without blocking checkout, so it can
// arrive after the form mounted; apply it only to untouched fields.
watch(
  () => props.initialAddress,
  (address) => {
    if (!address) return;
    const prefill: Record<string, string> = {
      ...address,
      addressLine2: address.addressLine2 ?? "",
    };
    for (const field of ADDRESS_FIELDS) {
      if (!dirtyFields.has(field)) values[field] = prefill[field] ?? "";
    }
  },
);
watch(
  () => props.initialEmail,
  (email) => {
    if (!dirtyFields.has("email")) values.email = email;
  },
);
watch(
  () => props.initialName,
  (name) => {
    if (!props.initialAddress && !dirtyFields.has("fullName")) values.fullName = name;
  },
);
const errorKeys = ref<CheckoutErrorKeys>({});
const submittedOnce = ref(false);
const summaryRef = ref<HTMLElement | null>(null);
const fieldRefs = new Map<CheckoutField, { focus: () => void }>();

function registerRef(field: CheckoutField) {
  return (instance: unknown) => {
    if (instance && typeof (instance as { focus?: unknown }).focus === "function") {
      fieldRefs.set(field, instance as { focus: () => void });
    }
  };
}

const fieldLabels = computed<Record<CheckoutField, string>>(() => ({
  fullName: copy.value.fullName,
  email: copy.value.email,
  addressLine: copy.value.addressLine,
  addressLine2: copy.value.addressLine2,
  city: copy.value.city,
  state: copy.value.state,
  postalCode: copy.value.postalCode,
  country: copy.value.country,
  cardNumber: copy.value.cardNumber,
  cardExpiry: copy.value.cardExpiry,
  cardCvc: copy.value.cardCvc,
}));

const stateRequired = computed(() => isStateRequired(values.country));
const errorSummary = computed(() =>
  CHECKOUT_FIELDS.filter((field) => errorKeys.value[field]).map((field) => ({
    field,
    label: fieldLabels.value[field],
    message: copy.value.errors[errorKeys.value[field] as keyof typeof copy.value.errors],
  })),
);
const submitLabel = computed(() => {
  if (props.submitting) return copy.value.placingOrder;
  if (props.totalCents === undefined) return copy.value.placeOrder;
  const total = new Intl.NumberFormat(props.locale, {
    style: "currency",
    currency: "USD",
  }).format(props.totalCents / 100);
  return copy.value.placeOrderWithTotal(total);
});

function errorFor(field: CheckoutField): string | undefined {
  const key = errorKeys.value[field];
  return key ? copy.value.errors[key] : undefined;
}

function setFieldError(field: CheckoutField) {
  const key = validateCheckoutField(values, field);
  const next = { ...errorKeys.value };
  if (key) next[field] = key;
  else delete next[field];
  errorKeys.value = next;
}

function onFieldInput(field: CheckoutField, raw: string) {
  dirtyFields.add(field);
  let value = raw;
  if (field === "cardNumber") value = formatCardNumber(raw);
  else if (field === "cardExpiry") {
    // Let backspace delete the auto-inserted slash instead of the
    // formatter immediately putting it back.
    value =
      raw.length < values.cardExpiry.length && values.cardExpiry.endsWith("/")
        ? raw.replace(/\D/g, "").slice(0, 1)
        : formatCardExpiry(raw);
  } else if (field === "cardCvc") value = raw.replace(/\D/g, "").slice(0, 4);
  values[field] = value;
  // An existing error only clears once the value is valid; after a
  // failed submit every field revalidates live so the summary shrinks
  // as fields are fixed.
  if (errorKeys.value[field] || submittedOnce.value) setFieldError(field);
  if (field === "country" && (errorKeys.value.state || submittedOnce.value)) {
    setFieldError("state");
  }
}

function onFieldBlur(field: CheckoutField) {
  // Touched means visited: tabbing through an empty required field
  // validates it too, not only fields the user typed in.
  setFieldError(field);
}

async function onSubmit() {
  if (props.submitting) return;
  submittedOnce.value = true;
  errorKeys.value = validateCheckout(values);
  if (Object.keys(errorKeys.value).length > 0) {
    await nextTick();
    summaryRef.value?.focus();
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
    <p class="checkout-form__required-note">{{ copy.requiredNote }}</p>

    <div
      v-if="submittedOnce && errorSummary.length"
      ref="summaryRef"
      class="checkout-form__summary"
      tabindex="-1"
      role="alert"
      data-testid="checkout-error-summary"
    >
      <p class="checkout-form__summary-title">{{ copy.errorSummaryTitle }}</p>
      <ul>
        <li v-for="item in errorSummary" :key="item.field">
          <button
            type="button"
            class="checkout-form__summary-link"
            :data-testid="`checkout-error-link-${item.field}`"
            @click="fieldRefs.get(item.field)?.focus()"
          >
            {{ item.label }}: {{ item.message }}
          </button>
        </li>
      </ul>
    </div>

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
          :readonly="submitting"
          test-id="checkout-full-name"
          @update:model-value="onFieldInput('fullName', $event)"
          @blur="onFieldBlur('fullName')"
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
          :readonly="submitting"
          test-id="checkout-email"
          @update:model-value="onFieldInput('email', $event)"
          @blur="onFieldBlur('email')"
        />
        <BaseInput
          :ref="registerRef('addressLine')"
          :model-value="values.addressLine"
          :label="copy.addressLine"
          name="addressLine"
          autocomplete="address-line1"
          required
          :error="errorFor('addressLine')"
          :readonly="submitting"
          test-id="checkout-address"
          @update:model-value="onFieldInput('addressLine', $event)"
          @blur="onFieldBlur('addressLine')"
        />
        <BaseInput
          :ref="registerRef('addressLine2')"
          :model-value="values.addressLine2"
          :label="`${copy.addressLine2} (${copy.optional})`"
          name="addressLine2"
          autocomplete="address-line2"
          :error="errorFor('addressLine2')"
          :readonly="submitting"
          test-id="checkout-address-2"
          @update:model-value="onFieldInput('addressLine2', $event)"
          @blur="onFieldBlur('addressLine2')"
        />
        <BaseInput
          :ref="registerRef('city')"
          :model-value="values.city"
          :label="copy.city"
          name="city"
          autocomplete="address-level2"
          required
          :error="errorFor('city')"
          :readonly="submitting"
          test-id="checkout-city"
          @update:model-value="onFieldInput('city', $event)"
          @blur="onFieldBlur('city')"
        />
        <BaseInput
          :ref="registerRef('state')"
          :model-value="values.state"
          :label="stateRequired ? copy.state : `${copy.state} (${copy.optional})`"
          name="state"
          autocomplete="address-level1"
          :required="stateRequired"
          :error="errorFor('state')"
          :readonly="submitting"
          test-id="checkout-state"
          @update:model-value="onFieldInput('state', $event)"
          @blur="onFieldBlur('state')"
        />
        <BaseInput
          :ref="registerRef('postalCode')"
          :model-value="values.postalCode"
          :label="copy.postalCode"
          name="postalCode"
          autocomplete="postal-code"
          required
          :error="errorFor('postalCode')"
          :readonly="submitting"
          test-id="checkout-postal-code"
          @update:model-value="onFieldInput('postalCode', $event)"
          @blur="onFieldBlur('postalCode')"
        />
        <BaseSelect
          :ref="registerRef('country')"
          :model-value="values.country"
          :label="copy.country"
          :options="countryOptions"
          name="country"
          autocomplete="country"
          required
          :error="errorFor('country')"
          :readonly="submitting"
          test-id="checkout-country"
          @update:model-value="onFieldInput('country', $event)"
          @blur="onFieldBlur('country')"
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
          :readonly="submitting"
          test-id="checkout-card-number"
          @update:model-value="onFieldInput('cardNumber', $event)"
          @blur="onFieldBlur('cardNumber')"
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
          :readonly="submitting"
          test-id="checkout-card-expiry"
          @update:model-value="onFieldInput('cardExpiry', $event)"
          @blur="onFieldBlur('cardExpiry')"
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
          :readonly="submitting"
          test-id="checkout-card-cvc"
          @update:model-value="onFieldInput('cardCvc', $event)"
          @blur="onFieldBlur('cardCvc')"
        />
      </div>
    </fieldset>

    <BaseButton type="submit" size="lg" :loading="submitting" test-id="checkout-place-order">
      {{ submitLabel }}
    </BaseButton>
  </form>
</template>

<style scoped>
.checkout-form {
  display: grid;
  gap: var(--space-6);
}
.checkout-form__required-note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.checkout-form__summary {
  padding: var(--space-4);
  border: 1px solid var(--color-danger);
  border-left-width: 4px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
}
.checkout-form__summary:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.checkout-form__summary-title {
  margin: 0 0 var(--space-2);
  font-weight: 700;
  color: var(--color-danger);
}
.checkout-form__summary ul {
  margin: 0;
  padding-left: var(--space-4);
  display: grid;
  gap: var(--space-1);
}
.checkout-form__summary-link {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-1) var(--space-2);
  border: 0;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
  text-align: left;
}
.checkout-form__summary-link:hover {
  background: var(--color-surface-elevated);
}
.checkout-form__summary-link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.checkout-form__section {
  display: grid;
  gap: var(--space-4);
  margin: 0;
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  min-width: 0;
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
