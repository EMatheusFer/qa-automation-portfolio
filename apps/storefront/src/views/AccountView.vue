<script setup lang="ts">
import { ref, watch } from "vue";
import { RouterLink } from "vue-router";
import {
  accountApi,
  AccountApiError,
  type SavedAddress,
  type SavedAddressPayload,
} from "../account/accountApi";
import { useSession } from "../auth/useSession";
import { ADDRESS_FIELDS, type AddressField } from "../checkout/validation";
import AccountAddressSection, {
  type AccountAddressError,
  type AccountAddressStatus,
  type AccountAddressSuccess,
} from "../components/AccountAddressSection.vue";
import AccountNav from "../components/AccountNav.vue";
import AccountProfileForm from "../components/AccountProfileForm.vue";
import BaseButton from "../components/BaseButton.vue";
import FormAlert from "../components/FormAlert.vue";
import { useLocale } from "../composables/useLocale";

/**
 * My account (`/account`, protected): editable profile name,
 * read-only email/member-since, and one saved address that only
 * prefills checkout. Orders
 * live on their own screen (`/orders`), reached from the shared
 * account tabs or the user menu. The router guard sends visitors to
 * sign in (and back here afterwards); when the API cannot answer,
 * this page says so and offers a retry instead of pretending the
 * session is gone.
 *
 * Multi-tab isolation: the shell re-checks the session when the tab
 * regains focus, so the signed-in user can change under this page
 * (sign-out/sign-in in another tab). Both sections are keyed by the
 * session user id, so a switch remounts them — profile drafts, an
 * open address form and a pending delete confirmation from the
 * previous user can never be submitted under the new one — and the
 * async handlers below capture the user id they started for and
 * drop their result if the session moved on while in flight.
 */
const session = useSession();
const { locale, copy } = useLocale();
const retrying = ref(false);

const profileSubmitting = ref(false);
const profileSuccessNonce = ref(0);
const profileErrorNonce = ref(0);

const addressStatus = ref<AccountAddressStatus>("loading");
const savedAddress = ref<SavedAddress | null>(null);
const addressSubmitting = ref(false);
const addressSuccessKind = ref<AccountAddressSuccess>(null);
const addressSuccessNonce = ref(0);
const addressErrorKind = ref<AccountAddressError>(null);
const addressErrorNonce = ref(0);
const addressServerField = ref<AddressField | null>(null);
let addressLoadGeneration = 0;
let loadedForUserId: string | null = null;

async function loadAddress(userId: string) {
  const generation = ++addressLoadGeneration;
  addressStatus.value = "loading";
  try {
    const address = await accountApi.getAddress();
    if (generation !== addressLoadGeneration || session.user.value?.id !== userId) return;
    savedAddress.value = address;
    addressStatus.value = "ready";
  } catch (error) {
    if (generation !== addressLoadGeneration || session.user.value?.id !== userId) return;
    addressStatus.value = "error";
    if (error instanceof AccountApiError && error.status === 401) await session.refresh();
  }
}

// Load once per signed-in user; a different user never sees the
// previous user's address while the new one is in flight. The sync
// flush resets the address/feedback before the keyed sections
// remount for the new user, so no frame renders the old user's data
// under the new session.
watch(
  () => session.user.value?.id ?? null,
  (userId) => {
    if (userId === loadedForUserId) return;
    loadedForUserId = userId;
    savedAddress.value = null;
    clearProfileFeedback();
    clearAddressFeedback();
    if (userId) void loadAddress(userId);
  },
  { immediate: true, flush: "sync" },
);

function clearProfileFeedback() {
  profileSuccessNonce.value = 0;
  profileErrorNonce.value = 0;
}

function clearAddressFeedback() {
  addressSuccessKind.value = null;
  addressSuccessNonce.value = 0;
  addressErrorKind.value = null;
  addressErrorNonce.value = 0;
  addressServerField.value = null;
}

async function saveProfile(name: string) {
  if (profileSubmitting.value) return;
  // Captured owner: if another tab switched the session while this
  // save is in flight, its result belongs to the previous user and
  // must not land on the new user's screen.
  const ownerId = session.user.value?.id;
  if (!ownerId) return;
  profileSubmitting.value = true;
  clearProfileFeedback();
  try {
    const user = await accountApi.updateProfile(name);
    if (session.user.value?.id !== ownerId) return;
    // Header greeting/avatar and the account menu read the session
    // store, so this updates them in place — no reload.
    session.updateUser(user);
    profileSuccessNonce.value += 1;
  } catch (error) {
    if (session.user.value?.id !== ownerId) return;
    profileErrorNonce.value += 1;
    if (error instanceof AccountApiError && error.status === 401) await session.refresh();
  } finally {
    profileSubmitting.value = false;
  }
}

async function saveAddress(address: SavedAddressPayload) {
  if (addressSubmitting.value) return;
  const ownerId = session.user.value?.id;
  if (!ownerId) return;
  addressSubmitting.value = true;
  clearAddressFeedback();
  try {
    const saved = await accountApi.saveAddress(address);
    // A late answer for the previous user must not overwrite the
    // address already loaded for the current one.
    if (session.user.value?.id !== ownerId) return;
    savedAddress.value = saved;
    addressStatus.value = "ready";
    addressSuccessKind.value = "saved";
    addressSuccessNonce.value += 1;
  } catch (error) {
    if (session.user.value?.id !== ownerId) return;
    addressErrorKind.value = "save";
    addressServerField.value =
      error instanceof AccountApiError &&
      error.field &&
      (ADDRESS_FIELDS as string[]).includes(error.field)
        ? (error.field as AddressField)
        : null;
    addressErrorNonce.value += 1;
    if (error instanceof AccountApiError && error.status === 401) await session.refresh();
  } finally {
    addressSubmitting.value = false;
  }
}

async function deleteAddress() {
  if (addressSubmitting.value) return;
  const ownerId = session.user.value?.id;
  if (!ownerId) return;
  addressSubmitting.value = true;
  clearAddressFeedback();
  try {
    await accountApi.deleteAddress();
    // Without this guard a late delete for the previous user would
    // blank the current user's freshly loaded address on screen.
    if (session.user.value?.id !== ownerId) return;
    savedAddress.value = null;
    addressSuccessKind.value = "deleted";
    addressSuccessNonce.value += 1;
  } catch (error) {
    if (session.user.value?.id !== ownerId) return;
    addressErrorKind.value = "delete";
    addressErrorNonce.value += 1;
    if (error instanceof AccountApiError && error.status === 401) await session.refresh();
  } finally {
    addressSubmitting.value = false;
  }
}

function retryAddress() {
  const userId = session.user.value?.id;
  if (userId) void loadAddress(userId);
}

async function retry() {
  retrying.value = true;
  try {
    await session.refresh();
  } finally {
    retrying.value = false;
  }
}
</script>

<template>
  <div class="account">
    <h1 tabindex="-1" data-testid="account-title">{{ copy.account.title }}</h1>
    <p class="account__subtitle">{{ copy.account.subtitle }}</p>

    <p
      v-if="session.status.value === 'loading'"
      class="account__loading"
      data-testid="account-loading"
      aria-live="polite"
    >
      {{ copy.account.loading }}
    </p>

    <div
      v-else-if="session.status.value === 'unavailable'"
      class="account__unavailable"
      data-testid="account-unavailable"
    >
      <AccountNav :locale="locale" current="account" />
      <FormAlert variant="danger" :title="copy.account.unavailableTitle">
        {{ copy.account.unavailable }}
      </FormAlert>
      <BaseButton :loading="retrying" test-id="account-retry" @click="retry">
        {{ copy.account.retry }}
      </BaseButton>
    </div>

    <template v-else-if="session.status.value === 'authenticated' && session.user.value">
      <AccountNav :locale="locale" current="account" />
      <!-- Keyed by user id: a session switch in another tab remounts
           both sections, discarding the previous user's draft, open
           form and delete confirmation instead of carrying them over. -->
      <AccountProfileForm
        :key="`profile-${session.user.value.id}`"
        :user="session.user.value"
        :locale="locale"
        :submitting="profileSubmitting"
        :success-nonce="profileSuccessNonce"
        :error-nonce="profileErrorNonce"
        @save="saveProfile"
        @dirty="clearProfileFeedback"
      />
      <AccountAddressSection
        :key="`address-${session.user.value.id}`"
        :locale="locale"
        :status="addressStatus"
        :address="savedAddress"
        :submitting="addressSubmitting"
        :success-kind="addressSuccessKind"
        :success-nonce="addressSuccessNonce"
        :error-kind="addressErrorKind"
        :error-nonce="addressErrorNonce"
        :server-field="addressServerField"
        @save="saveAddress"
        @delete="deleteAddress"
        @retry="retryAddress"
        @interact="clearAddressFeedback"
      />
    </template>

    <div v-else class="account__unavailable" data-testid="account-anonymous">
      <FormAlert variant="info">{{ copy.login.signInToContinue }}</FormAlert>
      <RouterLink
        class="account__sign-in"
        :to="{ path: '/login', query: { redirect: '/account' } }"
        data-testid="account-sign-in"
      >
        {{ copy.header.signIn }}
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.account {
  width: min(100%, 52rem);
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-6);
}
.account h1 {
  margin: 0;
  font-size: var(--text-3xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.account__subtitle {
  margin: calc(var(--space-4) * -1) 0 0;
  color: var(--color-text-muted);
}
.account__loading {
  color: var(--color-text-muted);
}
.account__unavailable {
  display: grid;
  gap: var(--space-4);
  justify-items: start;
}
.account__unavailable .account-nav {
  justify-self: stretch;
}
.account__sign-in {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
.account__sign-in:hover {
  background: var(--color-primary-hover);
}
.account__sign-in:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
