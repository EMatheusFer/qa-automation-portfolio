<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { messages, type Locale } from "../i18n/messages";
import BaseLinkButton from "./BaseLinkButton.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Visible result of an add-to-cart action, placed next to the grid /
 * product actions instead of relying on the header badge alone.
 * Success is announced politely, failure as an alert, with View cart
 * / Checkout links on success. Both live regions are mounted empty
 * from the start — a region inserted together with its text is not
 * reliably announced — and the visual box itself is not live, so the
 * message is announced exactly once. The parent bumps `nonce` on
 * every attempt; clearing then re-setting the announced text makes
 * repeating the same add re-announce instead of staying silent.
 */
const props = withDefaults(
  defineProps<{
    message: string;
    variant?: "success" | "danger";
    locale?: Locale;
    nonce?: number;
    testId?: string;
    viewCartTestId?: string;
    checkoutTestId?: string;
  }>(),
  {
    variant: "success",
    locale: "en",
    nonce: 0,
    testId: "add-to-cart-feedback",
    viewCartTestId: "add-to-cart-view-cart",
    checkoutTestId: "add-to-cart-checkout",
  },
);

const copy = computed(() => messages[props.locale].cart);
const announced = ref("");
watch(
  () => [props.message, props.variant, props.nonce] as const,
  async ([message]) => {
    announced.value = "";
    if (message) {
      await nextTick();
      announced.value = message;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="add-feedback" :class="{ 'add-feedback--empty': !message }" :data-testid="testId">
    <span class="sr-only" role="status">{{ variant === "success" ? announced : "" }}</span>
    <span class="sr-only" role="alert">{{ variant === "danger" ? announced : "" }}</span>
    <FormAlert v-if="message" :variant="variant === 'danger' ? 'danger' : 'success'" :live="false">
      <span>{{ message }}</span>
      <span v-if="variant === 'success'" class="add-feedback__actions">
        <BaseLinkButton variant="secondary" size="sm" to="/cart" :test-id="viewCartTestId">
          {{ copy.viewCart }}
        </BaseLinkButton>
        <BaseLinkButton variant="ghost" size="sm" to="/checkout" :test-id="checkoutTestId">
          {{ copy.checkoutAction }}
        </BaseLinkButton>
      </span>
    </FormAlert>
  </div>
</template>

<style scoped>
/* Empty feedback takes no layout space, but its live regions stay
   mounted (display: contents, not display: none). */
.add-feedback--empty {
  display: contents;
}
.add-feedback__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-2);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
