<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useSession } from "../auth/useSession";
import { orderApi, type Order } from "../checkout/orderApi";
import AccountNav from "../components/AccountNav.vue";
import BaseButton from "../components/BaseButton.vue";
import FormAlert from "../components/FormAlert.vue";
import OrdersList from "../components/OrdersList.vue";
import { useLocale } from "../composables/useLocale";

/**
 * My orders (`/orders`, protected): the signed-in user's confirmed
 * orders, newest first, each row linking to its detail. Split from
 * My account so menu entries land on distinct screens. Visitors are
 * sent to sign in by the router guard and return here afterwards;
 * when the API cannot answer, the page explains itself with a retry
 * instead of pretending the session is gone.
 */
const session = useSession();
const router = useRouter();
const { locale, copy } = useLocale();
const retrying = ref(false);
const orders = ref<Order[]>([]);
const ordersStatus = ref<"loading" | "ready" | "error">("loading");

async function loadOrders(): Promise<void> {
  if (session.status.value !== "authenticated") return;
  ordersStatus.value = "loading";
  try {
    // The API returns newest first; render in that order.
    orders.value = await orderApi.list();
    ordersStatus.value = "ready";
  } catch {
    ordersStatus.value = "error";
  }
}

onMounted(loadOrders);
watch(() => session.status.value, loadOrders);

async function retrySession() {
  retrying.value = true;
  try {
    await session.refresh();
  } finally {
    retrying.value = false;
  }
}
</script>

<template>
  <div class="orders-page">
    <h1 tabindex="-1" data-testid="orders-title">{{ copy.orders.title }}</h1>
    <p class="orders-page__subtitle">{{ copy.orders.subtitle }}</p>

    <p
      v-if="session.status.value === 'loading'"
      class="orders-page__loading"
      data-testid="orders-session-loading"
      aria-live="polite"
    >
      {{ copy.account.loading }}
    </p>

    <div
      v-else-if="session.status.value === 'unavailable'"
      class="orders-page__unavailable"
      data-testid="orders-unavailable"
    >
      <AccountNav :locale="locale" current="orders" />
      <FormAlert variant="danger" :title="copy.account.unavailableTitle">
        {{ copy.account.unavailable }}
      </FormAlert>
      <BaseButton :loading="retrying" test-id="orders-session-retry" @click="retrySession">
        {{ copy.account.retry }}
      </BaseButton>
    </div>

    <template v-else-if="session.status.value === 'authenticated'">
      <AccountNav :locale="locale" current="orders" />
      <OrdersList
        :locale="locale"
        :status="ordersStatus"
        :orders="orders"
        @retry="loadOrders"
        @browse="router.push('/catalog')"
      />
    </template>

    <div v-else class="orders-page__unavailable" data-testid="orders-anonymous">
      <FormAlert variant="info">{{ copy.login.signInToContinue }}</FormAlert>
      <RouterLink
        class="orders-page__sign-in"
        :to="{ path: '/login', query: { redirect: '/orders' } }"
        data-testid="orders-sign-in"
      >
        {{ copy.header.signIn }}
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.orders-page {
  width: min(100%, 52rem);
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-6);
}
.orders-page h1 {
  margin: 0;
  font-size: var(--text-3xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.orders-page__subtitle {
  margin: calc(var(--space-4) * -1) 0 0;
  color: var(--color-text-muted);
}
.orders-page__loading {
  color: var(--color-text-muted);
}
.orders-page__unavailable {
  display: grid;
  gap: var(--space-4);
  justify-items: start;
}
.orders-page__unavailable .account-nav {
  justify-self: stretch;
}
.orders-page__sign-in {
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
.orders-page__sign-in:hover {
  background: var(--color-primary-hover);
}
.orders-page__sign-in:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
