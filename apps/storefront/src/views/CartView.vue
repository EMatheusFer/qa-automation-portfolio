<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useRouter } from "vue-router";
import { useSession } from "../auth/useSession";
import BaseButton from "../components/BaseButton.vue";
import BaseLinkButton from "../components/BaseLinkButton.vue";
import CartItemRow from "../components/CartItemRow.vue";
import CartSummary from "../components/CartSummary.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";
import { isCheckoutBlocked, type CartLine } from "../cart/cartLogic";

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

const pendingIds = ref<string[]>([]);
const removedLine = ref<CartLine | null>(null);

function lineName(line: CartLine): string {
  return line.name?.[locale.value] ?? copy.value.cart.unknownProduct;
}

async function withPending(line: CartLine, operation: () => Promise<void>): Promise<boolean> {
  if (pendingIds.value.includes(line.productId)) return false;
  pendingIds.value = [...pendingIds.value, line.productId];
  try {
    await operation();
    return true;
  } catch {
    // operationFailed shows the alert; lines keep the last truth.
    return false;
  } finally {
    pendingIds.value = pendingIds.value.filter((id) => id !== line.productId);
  }
}

async function onQuantity(line: CartLine, quantity: number): Promise<void> {
  if (quantity <= 0) {
    await onRemove(line);
    return;
  }
  await withPending(line, () => cart.setQuantity(line, quantity));
}

/**
 * Removal keeps focus predictable (next row, else previous, else the
 * empty-state heading) and offers undo in a live region — removing
 * must never strand keyboard users on <body> or be irreversible by
 * accident (including quantity 0).
 */
async function onRemove(line: CartLine): Promise<void> {
  const index = cart.lines.value.findIndex((candidate) => candidate.productId === line.productId);
  const succeeded = await withPending(line, () => cart.remove(line));
  if (!succeeded) return;
  removedLine.value = line;
  await nextTick();
  const remaining = cart.lines.value;
  const next = remaining[Math.min(index, remaining.length - 1)];
  const target = next
    ? document.querySelector<HTMLElement>(
        `[data-testid="cart-remove-${next.slug ?? next.productId}"]`,
      )
    : document.querySelector<HTMLElement>('[data-testid="cart-empty"] h2');
  target?.focus();
}

async function onUndoRemove(): Promise<void> {
  const line = removedLine.value;
  if (!line) return;
  const succeeded = await withPending(line, () => cart.restore(line));
  if (!succeeded) return;
  removedLine.value = null;
  await nextTick();
  document
    .querySelector<HTMLElement>(`[data-testid="cart-remove-${line.slug ?? line.productId}"]`)
    ?.focus();
}

function onCheckout(): void {
  if (!isAuthenticated.value) {
    void router.push({ path: "/login", query: { redirect: "/checkout" } });
    return;
  }
  void router.push("/checkout");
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

    <!-- Live region mounted empty from the start so the removal is
         announced; the visual undo box below is not itself live. -->
    <span class="sr-only" role="status" data-testid="cart-removed-live">
      {{ removedLine ? copy.cart.removed(lineName(removedLine)) : "" }}
    </span>
    <div v-if="removedLine" class="cart-page__undo" data-testid="cart-removed-notice">
      <span>{{ copy.cart.removed(lineName(removedLine)) }}</span>
      <BaseButton variant="secondary" size="sm" test-id="cart-undo-remove" @click="onUndoRemove">
        {{ copy.cart.undo }}
      </BaseButton>
    </div>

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
            :pending="pendingIds.includes(line.productId)"
            @update:quantity="onQuantity(line, $event)"
            @remove="onRemove(line)"
          />
        </li>
      </ul>
      <div class="cart-page__aside">
        <CartSummary
          :subtotal-cents="cart.totals.value.subtotalCents"
          :total-quantity="cart.totals.value.totalQuantity"
          :available-quantity="cart.totals.value.availableQuantity"
          :unavailable-quantity="cart.totals.value.unavailableQuantity"
          :unavailable-count="cart.totals.value.unavailableCount"
          :locale="locale"
          :checkout-label="checkoutLabel"
          :checkout-disabled="isCheckoutBlocked(cart.lines.value)"
          @checkout="onCheckout"
        />
        <BaseLinkButton variant="secondary" to="/catalog" test-id="cart-continue-shopping">
          {{ copy.cart.continueShopping }}
        </BaseLinkButton>
      </div>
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
.cart-page__undo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  font-weight: 600;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
.cart-page__aside {
  display: grid;
  gap: var(--space-3);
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
