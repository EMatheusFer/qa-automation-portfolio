<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { messages, type Locale } from "../i18n/messages";

/**
 * Shared account tabs (My account | My orders) shown on both account
 * screens. They are navigation links to real routes, not ARIA tabs:
 * each screen is its own page, so aria-current="page" marks where
 * the user is and the browser history behaves normally.
 */
const props = withDefaults(defineProps<{ locale?: Locale; current: "account" | "orders" }>(), {
  locale: "en",
});
const copy = computed(() => messages[props.locale]);
</script>

<template>
  <nav class="account-nav" :aria-label="copy.account.navLabel">
    <RouterLink
      class="account-nav__tab"
      to="/account"
      :aria-current="current === 'account' ? 'page' : undefined"
      data-testid="account-nav-account"
    >
      {{ copy.header.myAccount }}
    </RouterLink>
    <RouterLink
      class="account-nav__tab"
      to="/orders"
      :aria-current="current === 'orders' ? 'page' : undefined"
      data-testid="account-nav-orders"
    >
      {{ copy.header.myOrders }}
    </RouterLink>
  </nav>
</template>

<style scoped>
.account-nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  border-bottom: 1px solid var(--color-border);
}
.account-nav__tab {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
.account-nav__tab:hover {
  background: var(--color-surface-elevated);
  color: var(--color-text);
}
.account-nav__tab:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
}
.account-nav__tab[aria-current="page"] {
  color: var(--color-text);
  box-shadow: inset 0 -3px 0 var(--color-text);
}
</style>
