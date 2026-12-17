<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { useSession } from "../auth/useSession";
import { orderApi, type Order } from "../checkout/orderApi";
import BaseButton from "../components/BaseButton.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import { useLocale } from "../composables/useLocale";

/**
 * Minimal protected account page for this slice: who you are and since
 * when. The router guard sends visitors to sign in (and back here
 * afterwards); when the API cannot answer, this page says so and offers
 * a retry instead of pretending the session is gone.
 */
const session = useSession();
const { locale, copy } = useLocale();
const retrying = ref(false);
const orders = ref<Order[]>([]);
const ordersStatus = ref<"loading" | "ready" | "error">("loading");

async function loadOrders(): Promise<void> {
  if (session.status.value !== "authenticated") return;
  ordersStatus.value = "loading";
  try {
    orders.value = await orderApi.list();
    ordersStatus.value = "ready";
  } catch {
    ordersStatus.value = "error";
  }
}

onMounted(loadOrders);
watch(() => session.status.value, loadOrders);

function orderTotal(order: Order): string {
  return new Intl.NumberFormat(locale.value, {
    style: "currency",
    currency: order.currency,
  }).format(order.totalCents / 100);
}

function orderDate(order: Order): string {
  const date = new Date(order.createdAt);
  return Number.isNaN(date.getTime())
    ? order.createdAt
    : new Intl.DateTimeFormat(locale.value, { dateStyle: "medium" }).format(date);
}

const memberSince = computed(() => {
  if (!session.user.value) return "";
  const date = new Date(session.user.value.createdAt);
  if (Number.isNaN(date.getTime())) return session.user.value.createdAt;
  return new Intl.DateTimeFormat(locale.value, { dateStyle: "long" }).format(date);
});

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
      <FormAlert variant="danger" :title="copy.account.unavailableTitle">
        {{ copy.account.unavailable }}
      </FormAlert>
      <BaseButton :loading="retrying" test-id="account-retry" @click="retry">
        {{ copy.account.retry }}
      </BaseButton>
    </div>

    <section
      v-else-if="session.status.value === 'authenticated' && session.user.value"
      class="account__card"
      data-testid="account-card"
    >
      <dl class="account__details">
        <div>
          <dt>{{ copy.account.name }}</dt>
          <dd data-testid="account-name">{{ session.user.value.name }}</dd>
        </div>
        <div>
          <dt>{{ copy.account.email }}</dt>
          <dd data-testid="account-email">{{ session.user.value.email }}</dd>
        </div>
        <div>
          <dt>{{ copy.account.memberSince }}</dt>
          <dd data-testid="account-member-since">{{ memberSince }}</dd>
        </div>
      </dl>
      <RouterLink class="account__continue" to="/catalog" data-testid="account-continue-shopping">
        {{ copy.account.continueShopping }}
      </RouterLink>
    </section>

    <section
      v-if="session.status.value === 'authenticated'"
      id="orders"
      class="account__orders"
      tabindex="-1"
      data-testid="account-orders"
    >
      <h2>{{ copy.orders.title }}</h2>
      <p v-if="ordersStatus === 'loading'" data-testid="account-orders-loading" aria-live="polite">
        {{ copy.orders.loading }}
      </p>
      <div v-else-if="ordersStatus === 'error'" class="account__orders-error">
        <FormAlert variant="danger" test-id="account-orders-error">
          {{ copy.orders.error }}
        </FormAlert>
        <BaseButton variant="secondary" test-id="account-orders-retry" @click="loadOrders">
          {{ copy.orders.retry }}
        </BaseButton>
      </div>
      <EmptyState
        v-else-if="orders.length === 0"
        :title="copy.orders.emptyTitle"
        :description="copy.orders.emptyText"
        :action-label="copy.account.continueShopping"
        test-id="account-orders-empty"
        action-test-id="account-orders-empty-browse"
        @action="$router.push('/catalog')"
      />
      <ul v-else class="account__order-list" data-testid="account-order-list">
        <li v-for="order in orders" :key="order.id">
          <RouterLink
            class="account__order"
            :to="`/orders/${order.id}`"
            :aria-label="
              copy.orders.viewOrderLabel(
                `${order.id} ${orderDate(order)} ${copy.orders.statusConfirmed} ${orderTotal(order)}`,
              )
            "
            :data-testid="`account-order-${order.id}`"
          >
            <span class="account__order-id">{{ order.id }}</span>
            <span>{{ orderDate(order) }}</span>
            <span>{{ copy.orders.statusConfirmed }}</span>
            <span class="account__order-total">{{ orderTotal(order) }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <div v-else class="account__unavailable" data-testid="account-anonymous">
      <FormAlert variant="info">{{ copy.login.signInToContinue }}</FormAlert>
      <RouterLink
        class="account__continue"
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
}
.account h1 {
  margin: 0 0 var(--space-2);
  font-size: var(--text-3xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.account__subtitle {
  margin: 0 0 var(--space-6);
  color: var(--color-text-muted);
}
.account__loading {
  color: var(--color-text-muted);
}
.account__card {
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}
.account__details {
  display: grid;
  gap: var(--space-4);
  margin: 0 0 var(--space-6);
}
.account__details dt {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}
.account__details dd {
  margin: var(--space-1) 0 0;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
  overflow-wrap: anywhere;
}
.account__orders {
  margin-top: var(--space-8);
  display: grid;
  gap: var(--space-4);
}
.account__orders:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 4px;
}
.account__orders h2 {
  margin: 0;
  font-size: var(--text-2xl);
}
.account__orders-error {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.account__order-list {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}
.account__order {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
  min-height: var(--touch-target-min);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-sm);
  text-decoration: none;
}
.account__order:hover {
  background: var(--color-surface-elevated);
}
.account__order:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.account__order-id {
  font-family: var(--font-mono);
  overflow-wrap: anywhere;
}
.account__order-total {
  margin-left: auto;
  font-family: var(--font-mono);
  font-weight: 700;
}
.account__unavailable {
  display: grid;
  gap: var(--space-4);
  justify-items: start;
}
.account__continue {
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
.account__continue:hover {
  background: var(--color-primary-hover);
}
.account__continue:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
