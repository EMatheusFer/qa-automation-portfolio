<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from "vue";
import type { SavedAddress, SavedAddressPayload } from "../account/accountApi";
import {
  ADDRESS_FIELDS,
  firstInvalidAddressField,
  isStateRequired,
  toAddressPayload,
  validateAddress,
  validateAddressField,
  type AddressErrorKeys,
  type AddressField,
  type AddressValues,
} from "../checkout/validation";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import BaseInput from "./BaseInput.vue";
import BaseSelect from "./BaseSelect.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Saved-address section of My account (one address per user): loading,
 * empty, formatted summary, add/edit form and two-step inline delete
 * confirmation. The form reuses the checkout address fields and rule
 * set verbatim; a failed submit focuses the first invalid field.
 * The parent owns the API calls and reports outcomes through
 * success/error nonces, so typed values survive a failed save and
 * focus lands on the next logical control after save/delete instead
 * of dropping to <body> when the form/confirmation unmounts.
 */
export type AccountAddressStatus = "loading" | "ready" | "error";
export type AccountAddressSuccess = "saved" | "deleted" | null;
export type AccountAddressError = "save" | "delete" | null;

const props = withDefaults(
  defineProps<{
    locale?: Locale;
    status?: AccountAddressStatus;
    address?: SavedAddress | null;
    submitting?: boolean;
    successKind?: AccountAddressSuccess;
    successNonce?: number;
    errorKind?: AccountAddressError;
    errorNonce?: number;
    /** Field named by a server VALIDATION_ERROR, to focus after a save error. */
    serverField?: AddressField | null;
    /** Story/test seam: open directly in the form or delete confirmation. */
    initialMode?: "view" | "form" | "confirm-delete";
  }>(),
  {
    locale: "en",
    status: "ready",
    address: null,
    submitting: false,
    successKind: null,
    successNonce: 0,
    errorKind: null,
    errorNonce: 0,
    serverField: null,
    initialMode: "view",
  },
);
const emit = defineEmits<{
  save: [address: SavedAddressPayload];
  delete: [];
  retry: [];
  /** User started a new interaction: stale feedback can clear. */
  interact: [];
}>();

const copy = computed(() => messages[props.locale].account);
const checkoutCopy = computed(() => messages[props.locale].checkout);
const mode = ref<"view" | "form" | "confirm-delete">(props.initialMode);
const rootRef = ref<HTMLElement | null>(null);
const errorKeys = ref<AddressErrorKeys>({});
const submittedOnce = ref(false);
const fieldRefs = new Map<AddressField, { focus: () => void }>();

function blankValues(): AddressValues {
  return {
    fullName: "",
    addressLine: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    country: props.locale === "pt-BR" ? "BR" : "US",
  };
}

function valuesFrom(address: SavedAddress | null): AddressValues {
  if (!address) return blankValues();
  return { ...address, addressLine2: address.addressLine2 ?? "" };
}

const values = reactive<AddressValues>(valuesFrom(props.address));

function registerRef(field: AddressField) {
  return (instance: unknown) => {
    if (instance && typeof (instance as { focus?: unknown }).focus === "function") {
      fieldRefs.set(field, instance as { focus: () => void });
    }
  };
}

const stateRequired = computed(() => isStateRequired(values.country));
const countryOptions = computed(() =>
  Object.entries(checkoutCopy.value.countries).map(([value, label]) => ({ value, label })),
);
const countryLabel = computed(() => {
  if (!props.address) return "";
  const countries = checkoutCopy.value.countries as Record<string, string>;
  return countries[props.address.country] ?? props.address.country;
});
const cityLine = computed(() => {
  if (!props.address) return "";
  return [props.address.city, props.address.state, props.address.postalCode]
    .filter(Boolean)
    .join(" · ");
});
const showSuccess = computed(
  () => props.successNonce > 0 && props.successKind !== null && mode.value === "view",
);
const successText = computed(() =>
  props.successKind === "deleted" ? copy.value.addressDeleted : copy.value.addressSaved,
);

function errorFor(field: AddressField): string | undefined {
  const key = errorKeys.value[field];
  return key ? checkoutCopy.value.errors[key] : undefined;
}

function setFieldError(field: AddressField) {
  const key = validateAddressField(values, field);
  const next = { ...errorKeys.value };
  if (key) next[field] = key;
  else delete next[field];
  errorKeys.value = next;
}

function onFieldInput(field: AddressField, value: string) {
  values[field] = value;
  if (errorKeys.value[field] || submittedOnce.value) setFieldError(field);
  if (field === "country" && (errorKeys.value.state || submittedOnce.value)) {
    setFieldError("state");
  }
}

function onFieldBlur(field: AddressField) {
  setFieldError(field);
}

async function focusByTestId(testId: string) {
  await nextTick();
  rootRef.value?.querySelector<HTMLElement>(`[data-testid="${testId}"]`)?.focus();
}

async function openForm() {
  emit("interact");
  Object.assign(values, valuesFrom(props.address));
  errorKeys.value = {};
  submittedOnce.value = false;
  mode.value = "form";
  await nextTick();
  fieldRefs.get("fullName")?.focus();
}

async function cancelForm() {
  if (props.submitting) return;
  emit("interact");
  mode.value = "view";
  await focusByTestId(props.address ? "account-address-edit" : "account-address-add");
}

function onSubmit() {
  if (props.submitting) return;
  submittedOnce.value = true;
  errorKeys.value = validateAddress(values);
  const first = firstInvalidAddressField(errorKeys.value);
  if (first) {
    fieldRefs.get(first)?.focus();
    return;
  }
  emit("save", toAddressPayload(values));
}

async function askDelete() {
  emit("interact");
  mode.value = "confirm-delete";
  await focusByTestId("account-address-delete-confirmation");
}

async function cancelDelete() {
  if (props.submitting) return;
  emit("interact");
  mode.value = "view";
  await focusByTestId("account-address-delete");
}

watch(
  () => props.successNonce,
  async (nonce) => {
    if (nonce === 0) return;
    mode.value = "view";
    errorKeys.value = {};
    submittedOnce.value = false;
    await focusByTestId(
      props.successKind === "deleted" ? "account-address-add" : "account-address-edit",
    );
  },
);

watch(
  () => props.errorNonce,
  async (nonce) => {
    if (nonce === 0) return;
    await nextTick();
    if (
      props.errorKind === "save" &&
      props.serverField &&
      ADDRESS_FIELDS.includes(props.serverField)
    ) {
      fieldRefs.get(props.serverField)?.focus();
      return;
    }
    rootRef.value
      ?.querySelector<HTMLElement>(
        props.errorKind === "delete"
          ? '[data-testid="account-address-delete-error"]'
          : '[data-testid="account-address-save-error"]',
      )
      ?.focus();
  },
);
</script>

<template>
  <section ref="rootRef" class="account-address" data-testid="account-address">
    <div class="account-address__heading">
      <h2>{{ copy.addressTitle }}</h2>
      <p>{{ copy.addressDescription }}</p>
    </div>

    <!-- Persistent live region, mounted empty before its first message. -->
    <p
      class="account-address__success"
      :class="{ 'account-address__success--visible': showSuccess }"
      role="status"
      aria-live="polite"
      data-testid="account-address-success"
    >
      {{ showSuccess ? successText : "" }}
    </p>

    <p
      v-if="status === 'loading'"
      class="account-address__muted"
      aria-live="polite"
      data-testid="account-address-loading"
    >
      {{ copy.addressLoading }}
    </p>

    <div v-else-if="status === 'error'" class="account-address__state">
      <FormAlert
        variant="danger"
        :title="copy.addressLoadErrorTitle"
        test-id="account-address-error"
      >
        {{ copy.addressLoadError }}
      </FormAlert>
      <BaseButton variant="secondary" test-id="account-address-retry" @click="emit('retry')">
        {{ copy.retry }}
      </BaseButton>
    </div>

    <form
      v-else-if="mode === 'form'"
      class="account-address__form"
      novalidate
      data-testid="account-address-form"
      @submit.prevent="onSubmit"
    >
      <FormAlert
        v-if="errorKind === 'save'"
        variant="danger"
        :title="copy.addressSaveErrorTitle"
        test-id="account-address-save-error"
      >
        {{ copy.addressSaveError }}
      </FormAlert>
      <p class="account-address__muted">{{ checkoutCopy.requiredNote }}</p>
      <div class="account-address__grid">
        <BaseInput
          :ref="registerRef('fullName')"
          :model-value="values.fullName"
          :label="checkoutCopy.fullName"
          name="fullName"
          autocomplete="name"
          required
          :error="errorFor('fullName')"
          :readonly="submitting"
          test-id="account-address-full-name"
          @update:model-value="onFieldInput('fullName', $event)"
          @blur="onFieldBlur('fullName')"
        />
        <BaseInput
          :ref="registerRef('addressLine')"
          :model-value="values.addressLine"
          :label="checkoutCopy.addressLine"
          name="addressLine"
          autocomplete="address-line1"
          required
          :error="errorFor('addressLine')"
          :readonly="submitting"
          test-id="account-address-address-line"
          @update:model-value="onFieldInput('addressLine', $event)"
          @blur="onFieldBlur('addressLine')"
        />
        <BaseInput
          :ref="registerRef('addressLine2')"
          :model-value="values.addressLine2"
          :label="`${checkoutCopy.addressLine2} (${checkoutCopy.optional})`"
          name="addressLine2"
          autocomplete="address-line2"
          :error="errorFor('addressLine2')"
          :readonly="submitting"
          test-id="account-address-address-line-2"
          @update:model-value="onFieldInput('addressLine2', $event)"
          @blur="onFieldBlur('addressLine2')"
        />
        <BaseInput
          :ref="registerRef('city')"
          :model-value="values.city"
          :label="checkoutCopy.city"
          name="city"
          autocomplete="address-level2"
          required
          :error="errorFor('city')"
          :readonly="submitting"
          test-id="account-address-city"
          @update:model-value="onFieldInput('city', $event)"
          @blur="onFieldBlur('city')"
        />
        <BaseInput
          :ref="registerRef('state')"
          :model-value="values.state"
          :label="
            stateRequired ? checkoutCopy.state : `${checkoutCopy.state} (${checkoutCopy.optional})`
          "
          name="state"
          autocomplete="address-level1"
          :required="stateRequired"
          :error="errorFor('state')"
          :readonly="submitting"
          test-id="account-address-state"
          @update:model-value="onFieldInput('state', $event)"
          @blur="onFieldBlur('state')"
        />
        <BaseInput
          :ref="registerRef('postalCode')"
          :model-value="values.postalCode"
          :label="checkoutCopy.postalCode"
          name="postalCode"
          autocomplete="postal-code"
          required
          :error="errorFor('postalCode')"
          :readonly="submitting"
          test-id="account-address-postal-code"
          @update:model-value="onFieldInput('postalCode', $event)"
          @blur="onFieldBlur('postalCode')"
        />
        <BaseSelect
          :ref="registerRef('country')"
          :model-value="values.country"
          :label="checkoutCopy.country"
          :options="countryOptions"
          name="country"
          autocomplete="country"
          required
          :error="errorFor('country')"
          :readonly="submitting"
          test-id="account-address-country"
          @update:model-value="onFieldInput('country', $event)"
          @blur="onFieldBlur('country')"
        />
      </div>
      <div class="account-address__actions">
        <BaseButton type="submit" :loading="submitting" test-id="account-address-save">
          {{ submitting ? copy.saving : copy.addressSave }}
        </BaseButton>
        <BaseButton
          variant="secondary"
          :aria-disabled="submitting"
          test-id="account-address-cancel"
          @click="cancelForm"
        >
          {{ copy.cancel }}
        </BaseButton>
      </div>
    </form>

    <div v-else-if="!address" class="account-address__empty" data-testid="account-address-empty">
      <h3>{{ copy.addressEmptyTitle }}</h3>
      <p>{{ copy.addressEmptyText }}</p>
      <BaseButton test-id="account-address-add" @click="openForm">
        {{ copy.addressAdd }}
      </BaseButton>
    </div>

    <div v-else class="account-address__saved">
      <address class="account-address__summary" data-testid="account-address-summary">
        <strong>{{ address.fullName }}</strong>
        <span>{{ address.addressLine }}</span>
        <span v-if="address.addressLine2">{{ address.addressLine2 }}</span>
        <span>{{ cityLine }}</span>
        <span>{{ countryLabel }}</span>
      </address>

      <div
        v-if="mode === 'confirm-delete'"
        class="account-address__confirm"
        tabindex="-1"
        data-testid="account-address-delete-confirmation"
      >
        <FormAlert
          v-if="errorKind === 'delete'"
          variant="danger"
          :title="copy.addressDeleteErrorTitle"
          test-id="account-address-delete-error"
        >
          {{ copy.addressDeleteError }}
        </FormAlert>
        <p>{{ copy.addressDeletePrompt }}</p>
        <div class="account-address__actions">
          <BaseButton
            variant="danger"
            :loading="submitting"
            test-id="account-address-confirm-delete"
            @click="emit('delete')"
          >
            {{ submitting ? copy.addressDeleting : copy.addressConfirmDelete }}
          </BaseButton>
          <BaseButton
            variant="secondary"
            :aria-disabled="submitting"
            test-id="account-address-cancel-delete"
            @click="cancelDelete"
          >
            {{ copy.cancel }}
          </BaseButton>
        </div>
      </div>

      <div v-else class="account-address__actions">
        <BaseButton variant="secondary" test-id="account-address-edit" @click="openForm">
          {{ copy.addressEdit }}
        </BaseButton>
        <BaseButton variant="ghost" test-id="account-address-delete" @click="askDelete">
          {{ copy.addressDelete }}
        </BaseButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.account-address {
  display: grid;
  gap: var(--space-5);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}
.account-address__heading {
  display: grid;
  gap: var(--space-1);
}
.account-address__heading h2 {
  margin: 0;
  font-size: var(--text-xl);
  line-height: var(--leading-heading);
}
.account-address__heading p,
.account-address__muted,
.account-address__empty p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
.account-address__success {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-success);
}
.account-address__success--visible {
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-success);
  border-left-width: 4px;
  border-radius: var(--radius-md);
}
.account-address__state,
.account-address__form,
.account-address__saved,
.account-address__confirm {
  display: grid;
  gap: var(--space-4);
}
.account-address__state {
  justify-items: start;
}
.account-address__empty {
  display: grid;
  justify-items: start;
  gap: var(--space-3);
  padding: var(--space-6);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
}
.account-address__empty h3 {
  margin: 0;
  font-size: var(--text-lg);
}
.account-address__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--space-4);
}
.account-address__summary {
  display: grid;
  gap: var(--space-1);
  font-style: normal;
  line-height: var(--leading-body);
}
.account-address__confirm {
  padding: var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-left-width: 4px;
  border-radius: var(--radius-md);
}
.account-address__confirm:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.account-address__confirm p {
  margin: 0;
  font-weight: 600;
}
.account-address__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
</style>
