<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { accountApi, type SavedAddress } from "../account/accountApi";
import { useSession } from "../auth/useSession";
import { orderApi, OrderApiError, shippingForSubtotal } from "../checkout/orderApi";
import { toCheckoutPayload, type CheckoutValues } from "../checkout/validation";
import BaseButton from "../components/BaseButton.vue";
import CheckoutForm from "../components/CheckoutForm.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import OrderSummary from "../components/OrderSummary.vue";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";

/**
 * Checkout (`/checkout`, protected): the router sends visitors to sign
 * in and back here; the guest cart merges on the way. Unavailable items
 * block checkout with an explanation instead of being silently dropped
 * or charged. One idempotency key per checkout attempt makes a retry
 * after a network failure return the same order, never a duplicate.
 * The saved address is fetched in parallel and only prefills the
 * form: a failed lookup never blocks checkout, editing the prefilled
 * fields never updates the saved address, and placing the order
 * never saves one automatically.
 *
 * Multi-tab isolation: if the signed-in user changes under this page
 * (sign-out/sign-in in another tab, discovered on focus refresh),
 * the prefill resets and refetches for the new user and the form is
 * keyed by user id, so the previous user's address, typed fields and
 * card can never be submitted under the new session. A late answer
 * for the previous user is dropped by the captured-id guard.
 */
const router = useRouter();
const session = useSession();
const cart = useCart();
const { locale, copy } = useLocale();

const submitting = ref(false);
const submitError = ref<"generic" | "cart-changed" | null>(null);
const idempotencyKey = ref(newIdempotencyKey());
const savedAddress = ref<SavedAddress | null>(null);

function newIdempotencyKey(): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `checkout-${random}`;
}

const hasUnavailable = computed(() => cart.totals.value.unavailableCount > 0);
const totalCents = computed(
  () => cart.totals.value.subtotalCents + shippingForSubtotal(cart.totals.value.subtotalCents),
);
const isEmpty = computed(() => cart.lines.value.length === 0);

onMounted(() => {
  void cart.refresh();
});

// Prefill follows the session user, not just the mount: reset first
// (sync flush, before the keyed form remounts, so no frame shows the
// previous user's address), then refetch for the new user. Also
// covers mounting while the session is still loading and signing in
// afterwards. Anonymous never fetches — there is nothing to prefill.
let prefillGeneration = 0;
watch(
  () => session.user.value?.id ?? null,
  (userId) => {
    const generation = ++prefillGeneration;
    savedAddress.value = null;
    submitError.value = null;
    idempotencyKey.value = newIdempotencyKey();
    if (!userId) return;
    void accountApi
      .getAddress()
      .then((address) => {
        if (generation !== prefillGeneration || session.user.value?.id !== userId) return;
        savedAddress.value = address;
      })
      .catch(() => {
        if (generation !== prefillGeneration || session.user.value?.id !== userId) return;
        // Prefill is a convenience: checkout proceeds with blank fields.
        savedAddress.value = null;
      });
  },
  { immediate: true, flush: "sync" },
);

async function onSubmit(values: CheckoutValues): Promise<void> {
  if (submitting.value) return;
  submitting.value = true;
  submitError.value = null;
  try {
    const order = await orderApi.create(toCheckoutPayload(values), idempotencyKey.value);
    await cart.refresh();
    await router.replace({ path: `/orders/${order.id}`, query: { confirmed: "1" } });
  } catch (error) {
    if (
      error instanceof OrderApiError &&
      ["EMPTY_CART", "CART_HAS_UNAVAILABLE", "INSUFFICIENT_STOCK"].includes(error.code)
    ) {
      submitError.value = "cart-changed";
      idempotencyKey.value = newIdempotencyKey();
      await cart.refresh();
    } else {
      // Keep the same idempotency key: if the order actually landed,
      // the retry returns it instead of duplicating.
      submitError.value = "generic";
    }
    // The error belongs to the whole submit: focus its alert — or
    // whatever replaced the form after the refresh (blocked-cart
    // alert, empty-cart heading on EMPTY_CART, cart-error alert when
    // the refresh itself failed) — never leave keyboard users on a
    // removed submit button with focus dropped to <body>.
    submitting.value = false;
    await nextTick();
    document
      .querySelector<HTMLElement>(
        [
          '[data-testid="checkout-submit-error"]',
          '[data-testid="checkout-blocked-alert"]',
          '[data-testid="checkout-empty-title"]',
          '[data-testid="checkout-cart-error-alert"]',
        ].join(", "),
      )
      ?.focus();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="checkout-page">
    <h1 tabindex="-1" data-testid="checkout-title">{{ copy.checkout.title }}</h1>
    <p class="checkout-page__subtitle">{{ copy.checkout.subtitle }}</p>
    <RouterLink class="checkout-page__back" to="/cart" data-testid="checkout-back-to-cart">
      {{ copy.checkout.backToCart }}
    </RouterLink>

    <div
      v-if="session.status.value === 'unavailable'"
      class="checkout-page__state"
      data-testid="checkout-unavailable"
    >
      <FormAlert variant="danger" :title="copy.account.unavailableTitle">
        {{ copy.account.unavailable }}
      </FormAlert>
      <BaseButton test-id="checkout-session-retry" @click="session.refresh">
        {{ copy.account.retry }}
      </BaseButton>
    </div>

    <div
      v-else-if="cart.status.value === 'error'"
      class="checkout-page__state"
      data-testid="checkout-cart-error"
    >
      <FormAlert variant="danger" :title="copy.cart.errorTitle" test-id="checkout-cart-error-alert">
        {{ copy.cart.errorText }}
      </FormAlert>
      <BaseButton test-id="checkout-cart-retry" @click="cart.refresh">
        {{ copy.cart.retry }}
      </BaseButton>
    </div>

    <p
      v-else-if="cart.status.value === 'loading'"
      data-testid="checkout-loading"
      aria-live="polite"
    >
      {{ copy.checkout.loading }}
    </p>

    <EmptyState
      v-else-if="isEmpty"
      :title="copy.checkout.emptyTitle"
      :description="copy.checkout.emptyText"
      :action-label="copy.checkout.browseCatalog"
      test-id="checkout-empty"
      heading-test-id="checkout-empty-title"
      action-test-id="checkout-empty-browse"
      @action="router.push('/catalog')"
    />

    <div v-else-if="hasUnavailable" class="checkout-page__state" data-testid="checkout-blocked">
      <FormAlert
        variant="danger"
        :title="copy.checkout.unavailableTitle"
        test-id="checkout-blocked-alert"
      >
        {{ copy.checkout.unavailableText }}
      </FormAlert>
      <BaseButton test-id="checkout-review-cart" @click="router.push('/cart')">
        {{ copy.checkout.goToCart }}
      </BaseButton>
    </div>

    <div v-else class="checkout-page__layout">
      <!-- Summary first in the DOM: on mobile it sits above the form
           (collapsed to title + total); on desktop grid placement
           puts it in the sticky right column. -->
      <div class="checkout-page__summary">
        <OrderSummary :lines="cart.lines.value" :locale="locale" />
      </div>
      <div class="checkout-page__form">
        <FormAlert
          v-if="submitError"
          variant="danger"
          :title="copy.checkout.errorTitle"
          test-id="checkout-submit-error"
        >
          {{
            submitError === "cart-changed"
              ? copy.checkout.cartChangedError
              : copy.checkout.errorText
          }}
        </FormAlert>
        <!-- Keyed by user id: a session switch remounts the form,
             discarding the previous user's prefill, typed fields and
             card instead of carrying them into the new session. -->
        <CheckoutForm
          :key="session.user.value?.id ?? 'anonymous'"
          :locale="locale"
          :initial-email="session.user.value?.email ?? ''"
          :initial-name="session.user.value?.name ?? ''"
          :initial-address="savedAddress"
          :submitting="submitting"
          :total-cents="totalCents"
          @submit="onSubmit"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.checkout-page {
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-4);
}
.checkout-page h1 {
  margin: 0;
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.checkout-page h1:focus {
  outline: none;
}
.checkout-page__subtitle {
  margin: 0;
  color: var(--color-text-muted);
}
.checkout-page__back {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-underline-offset: 0.2em;
}
.checkout-page__back:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.checkout-page__state {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.checkout-page__layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(16rem, 1fr);
  gap: var(--space-6);
  align-items: start;
}
.checkout-page__form {
  display: grid;
  gap: var(--space-4);
  grid-column: 1;
  grid-row: 1;
}
.checkout-page__summary {
  grid-column: 2;
  grid-row: 1;
  position: sticky;
  top: var(--space-4);
}
@media (max-width: 56rem) {
  .checkout-page__layout {
    grid-template-columns: 1fr;
  }
  .checkout-page__summary {
    grid-column: 1;
    grid-row: 1;
    position: static;
  }
  .checkout-page__form {
    grid-column: 1;
    grid-row: 2;
  }
  .checkout-page h1 {
    font-size: var(--text-3xl);
  }
}
</style>
