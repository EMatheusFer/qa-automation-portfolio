<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { messages, type Locale } from "../i18n/messages";

/**
 * Header cart entry: line icon, visible label and a count badge, always
 * linking to /cart (items, quantities, removal and totals live there).
 * The accessible name carries the count ("Cart, 3 items" / "Cart,
 * empty") and starts with the visible label (WCAG label-in-name); the
 * badge itself is decorative for assistive tech so the count is never
 * announced twice. The badge shows 0 too: a stable, testable counter.
 */
const props = withDefaults(defineProps<{ locale: Locale; count: number; current?: boolean }>(), {
  current: false,
});

const copy = computed(() => messages[props.locale]);
const label = computed(() => copy.value.header.cartLinkLabel(props.count));
</script>

<template>
  <RouterLink
    class="cart-link"
    to="/cart"
    :aria-label="label"
    :aria-current="current ? 'page' : undefined"
    data-testid="header-cart"
  >
    <svg
      class="cart-link__icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="20" r="1.6" />
      <circle cx="17" cy="20" r="1.6" />
      <path d="M3 3h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.2L20 7H6" />
    </svg>
    <span class="cart-link__text">{{ copy.app.cart }}</span>
    <span class="cart-link__badge" data-testid="cart-count" aria-hidden="true">{{ count }}</span>
  </RouterLink>
</template>

<style scoped>
.cart-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  min-width: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
.cart-link:hover {
  background: var(--color-surface-elevated);
}
.cart-link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.cart-link__icon {
  flex: none;
}
.cart-link__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  min-height: 1.5rem;
  padding: 0 var(--space-1);
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--text-xs);
  font-weight: 700;
  line-height: 1;
}
</style>
