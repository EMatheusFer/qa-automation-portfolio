<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { useSession } from "../auth/useSession";
import BaseButton from "../components/BaseButton.vue";
import CartItemRow from "../components/CartItemRow.vue";
import CartSummary from "../components/CartSummary.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";
import type { CartLine } from "../cart/cartLogic";

/**
 * Cart page (`/cart`), open to visitors: the guest cart persists in the
 * browser and merges into the account cart at sign-in. Unavailable
 * lines stay visible and out of the subtotal. Checkout requires
 * identification (next slice), so guests are sent to sign in and back.
 */
const router = useRouter();
const session = useSession();
const cart = useCart();
const { locale, copy } = useLocale();

const isAuthenticated = computed(() => session.status.value === "authenticated");
const checkoutLabel = computed(() =>
  isAuthenticated.value ? copy.value.cart.checkout : copy.value.cart.signInToCheckout,
);
const modeNote = computed(() =>
  cart.mode.value === "account" && cart.status.value !== "error"
    ? copy.value.cart.accountNote
    : copy.value.cart.guestNote,
);

async function onQuantity(line: CartLine, quantity: number): Promise<void> {
  try {
    await cart.setQuantity(line, quantity);
  } catch {
    // operationFailed shows the alert; lines keep the last truth.
  }
}

async function onRemove(line: CartLine): Promise<void> {
  try {
    await cart.remove(line);
  } catch {
    // See onQuantity.
  }
}

function onCheckout(): void {
  if (!isAuthenticated.value) {
    void router.push({ path: "/login", query: { redirect: "/checkout" } });
  }
  // Authenticated checkout lands in the next slice; the button is
  // disabled with an explanatory note until then.
}
</script>

<template>
  <div class="cart-page">
    <h1 tabindex="-1" data-testid="cart-title">{{ copy.cart.title }}</h1>
    <p class="cart-page__subtitle">{{ copy.cart.subtitle }}</p>
    <p class="cart-page__mode" data-testid="cart-mode" :data-mode="cart.mode.value">
      {{ modeNote }}
    </p>

    <div v-if="cart.status.value === 'error'" class="cart-page__error" data-testid="cart-error">
      <FormAlert variant="danger" :title="copy.cart.errorTitle" test-id="cart-error-alert">
        {{ copy.cart.errorText }}
      </FormAlert>
      <BaseButton test-id="cart-retry" @click="cart.refresh">{{ copy.cart.retry }}</BaseButton>
    </div>

    <FormAlert
      v-else-if="cart.operationFailed.value"
      variant="danger"
      test-id="cart-operation-error"
    >
      {{ copy.cart.operationError }}
    </FormAlert>

    <p v-if="cart.status.value === 'loading'" data-testid="cart-loading" aria-live="polite">
      {{ copy.cart.loading }}
    </p>

    <EmptyState
      v-else-if="cart.lines.value.length === 0"
      :title="copy.cart.emptyTitle"
      :description="copy.cart.emptyText"
      :action-label="copy.cart.browseCatalog"
      test-id="cart-empty"
      action-test-id="cart-empty-browse"
      @action="router.push('/catalog')"
    />

    <div v-else class="cart-page__layout">
      <ul class="cart-page__list" data-testid="cart-list">
        <li v-for="line in cart.lines.value" :key="line.productId">
          <CartItemRow
            :line="line"
            :locale="locale"
            @update:quantity="onQuantity(line, $event)"
            @remove="onRemove(line)"
          />
        </li>
      </ul>
      <CartSummary
        :subtotal-cents="cart.totals.value.subtotalCents"
        :total-quantity="cart.totals.value.totalQuantity"
        :unavailable-count="cart.totals.value.unavailableCount"
        :locale="locale"
        :checkout-label="checkoutLabel"
        :checkout-disabled="isAuthenticated"
        :note="isAuthenticated ? copy.cart.checkoutNextSlice : undefined"
        @checkout="onCheckout"
      />
    </div>
  </div>
</template>

<style scoped>
.cart-page {
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-4);
}
.cart-page h1 {
  margin: 0;
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.cart-page h1:focus {
  outline: none;
}
.cart-page__subtitle,
.cart-page__mode {
  margin: 0;
  color: var(--color-text-muted);
}
.cart-page__mode {
  font-size: var(--text-sm);
}
.cart-page__error {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.cart-page__layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(16rem, 1fr);
  gap: var(--space-6);
  align-items: start;
}
.cart-page__list {
  display: grid;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
@media (max-width: 56rem) {
  .cart-page__layout {
    grid-template-columns: 1fr;
  }
  .cart-page h1 {
    font-size: var(--text-3xl);
  }
}
</style>
