<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterView, useRoute, useRouter } from "vue-router";
import { useSession } from "./auth/useSession";
import AppHeader from "./components/AppHeader.vue";
import { useCart } from "./composables/useCart";
import { useLocale } from "./composables/useLocale";
import { useTheme } from "./composables/useTheme";

/**
 * Store shell: skip link, session-aware header, routed page, footer.
 * Locale, theme, session and cart live in singleton composables; this
 * component wires them to the header and keeps the document title in
 * sync with the route and the active locale.
 */
const route = useRoute();
const router = useRouter();
const session = useSession();
const { locale, copy, setLocale } = useLocale();
const { theme, setTheme } = useTheme();
const cart = useCart();
const { count: cartCount } = cart;

const signingOut = ref(false);
const retryingSession = ref(false);
const signOutFailed = ref(false);
const signOutError = computed(() =>
  signOutFailed.value ? copy.value.header.signOutError : undefined,
);

async function onSignOut() {
  signingOut.value = true;
  signOutFailed.value = false;
  try {
    await session.signOut();
    // Do not strand a signed-out user on a protected page.
    if (route.meta.requiresAuth) await router.replace("/");
  } catch {
    // The server session may still be alive; the header keeps showing
    // the user and explains the failure instead of lying about it.
    signOutFailed.value = true;
  } finally {
    signingOut.value = false;
  }
}

async function onRetrySession() {
  retryingSession.value = true;
  try {
    await session.refresh();
  } finally {
    retryingSession.value = false;
  }
}

// A session can expire or be signed out in another tab while this tab
// sits open; re-check when the user comes back to it instead of showing
// stale account data indefinitely.
function onTabReturn() {
  if (document.visibilityState === "visible") void session.refresh();
}

watch(
  [locale, () => route.meta.titleKey],
  () => {
    document.title = copy.value.titles[route.meta.titleKey ?? "home"];
  },
  { immediate: true },
);

onMounted(() => {
  cart.init(session);
  void session.init();
  window.addEventListener("focus", onTabReturn);
  document.addEventListener("visibilitychange", onTabReturn);
});

onBeforeUnmount(() => {
  window.removeEventListener("focus", onTabReturn);
  document.removeEventListener("visibilitychange", onTabReturn);
});
</script>

<template>
  <div class="app">
    <a class="app__skip-link" href="#main-content" data-testid="skip-to-content">
      {{ copy.app.skipToContent }}
    </a>
    <AppHeader
      :locale="locale"
      :theme="theme"
      :session-status="session.status.value"
      :user="session.user.value"
      :cart-count="cartCount"
      :signing-out="signingOut"
      :sign-out-error="signOutError"
      :retrying-session="retryingSession"
      :current-path="route.path"
      :compact="route.path === '/checkout'"
      @set-theme="setTheme"
      @set-locale="setLocale"
      @sign-out="onSignOut"
      @retry-session="onRetrySession"
    />

    <main id="main-content" class="app__main" tabindex="-1">
      <RouterView />
    </main>

    <footer class="app__footer">
      <span>{{ copy.app.footerNote }}</span>
      <span>Cypress · Playwright · Vue 3 · Node</span>
    </footer>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.app__skip-link {
  position: absolute;
  top: -100%;
  left: var(--space-4);
  z-index: 10;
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
.app__skip-link:focus-visible {
  top: var(--space-4);
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.app__main {
  flex: 1;
}
.app__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-4) max(var(--space-4), calc((100vw - var(--container-max)) / 2));
  border-top: 1px solid var(--color-border);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
  background: var(--color-surface);
}
</style>
