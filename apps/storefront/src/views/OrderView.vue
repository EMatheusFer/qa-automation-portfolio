<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { orderApi, OrderApiError, type Order } from "../checkout/orderApi";
import BaseButton from "../components/BaseButton.vue";
import BaseLinkButton from "../components/BaseLinkButton.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import OrderDetails from "../components/OrderDetails.vue";
import { useLocale } from "../composables/useLocale";

/**
 * Order confirmation / detail (`/orders/:id`, protected). The same page
 * serves the post-checkout confirmation and later visits from My
 * orders; another account's order answers not-found, like the API.
 * The friendly order number is shown, never the internal id.
 */
const route = useRoute();
const router = useRouter();
const { locale, copy } = useLocale();

type OrderStatus = "loading" | "ready" | "not-found" | "error";
const status = ref<OrderStatus>("loading");
// Only the redirect straight from checkout (?confirmed=1) is a
// confirmation; revisiting from My orders is a plain detail view.
const justConfirmed = () => route.query.confirmed === "1";
const order = ref<Order | null>(null);

async function load(): Promise<void> {
  status.value = "loading";
  try {
    order.value = await orderApi.get(String(route.params.id ?? ""));
    status.value = "ready";
  } catch (error) {
    order.value = null;
    status.value = error instanceof OrderApiError && error.status === 404 ? "not-found" : "error";
  }
}

onMounted(load);
watch(() => route.params.id, load);
</script>

<template>
  <div class="order-page">
    <h1 v-if="status !== 'not-found'" tabindex="-1" data-testid="order-title">
      {{ justConfirmed() ? copy.orders.confirmedTitle : copy.orders.detailsTitle }}
    </h1>

    <p v-if="status === 'loading'" data-testid="order-loading" aria-live="polite">
      {{ copy.orders.loading }}
    </p>

    <div v-else-if="status === 'error'" class="order-page__state" data-testid="order-error">
      <FormAlert variant="danger">{{ copy.orders.error }}</FormAlert>
      <BaseButton test-id="order-retry" @click="load">{{ copy.orders.retry }}</BaseButton>
    </div>

    <EmptyState
      v-else-if="status === 'not-found'"
      :title="copy.orders.notFoundTitle"
      :description="copy.orders.notFoundText"
      :action-label="copy.orders.backToMyOrders"
      :heading-level="1"
      test-id="order-not-found"
      action-test-id="order-not-found-back"
      @action="router.push('/orders')"
    />

    <template v-else-if="order">
      <FormAlert v-if="justConfirmed()" variant="success" test-id="order-confirmed">
        {{ copy.orders.confirmedText }}
      </FormAlert>
      <OrderDetails :order="order" :locale="locale" />
      <div class="order-page__actions">
        <BaseLinkButton variant="secondary" to="/orders" test-id="order-back-to-orders">
          {{ copy.orders.backToMyOrders }}
        </BaseLinkButton>
        <RouterLink class="order-page__continue" to="/catalog" data-testid="order-continue">
          {{ copy.orders.continueShopping }}
        </RouterLink>
      </div>
    </template>
  </div>
</template>

<style scoped>
.order-page {
  width: min(100%, 52rem);
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-6);
}
.order-page h1 {
  margin: 0;
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.order-page h1:focus {
  outline: none;
}
.order-page__state {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.order-page__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.order-page__continue {
  justify-self: start;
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
.order-page__continue:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
