<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import type { AuthUser } from "../auth/authApi";
import type { SessionStatus } from "../auth/useSession";
import type { Theme } from "../composables/useTheme";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import CartLink from "./CartLink.vue";
import FormAlert from "./FormAlert.vue";
import ThemeToggle from "./ThemeToggle.vue";
import UserMenu from "./UserMenu.vue";

/**
 * Store header reflecting the session. Visitors get a clear entry:
 * bordered Sign in next to the primary Create account. Signed-in users
 * are greeted by name and their avatar opens the account menu, which
 * owns My account, My orders, theme, language and Sign out. Decision
 * for visitors (and the loading/unavailable session states, where no
 * user menu can exist): theme and language stay as discreet header
 * controls, so preferences never require an account; they move into
 * the user menu only once someone is signed in. While the first
 * session check runs a placeholder holds the space instead of flashing
 * the wrong state, and when the API cannot answer a distinct
 * unavailable state with a retry replaces the visitor links —
 * pretending to be signed out would be a lie. The cart entry (icon,
 * label, count badge) is always visible and links to /cart.
 * Presentational: the shell owns locale/theme/session and events.
 */
const props = withDefaults(
  defineProps<{
    locale: Locale;
    theme: Theme;
    sessionStatus: SessionStatus;
    user: AuthUser | null;
    cartCount: number;
    signingOut?: boolean;
    signOutError?: string;
    retryingSession?: boolean;
    /** Current route path, for aria-current on Catalog/Admin/Cart. */
    currentPath?: string;
    /** Reduced header for checkout: no tagline/catalog distraction.
        Theme/language stay exactly where they are (Matheus' call). */
    compact?: boolean;
  }>(),
  {
    signingOut: false,
    signOutError: undefined,
    retryingSession: false,
    currentPath: undefined,
    compact: false,
  },
);
const emit = defineEmits<{
  "set-theme": [theme: Theme];
  "set-locale": [locale: Locale];
  "sign-out": [];
  "retry-session": [];
}>();

const copy = computed(() => messages[props.locale]);
const isAuthenticated = computed(
  () => props.sessionStatus === "authenticated" && props.user !== null,
);

const header = ref<HTMLElement | null>(null);

// Signing out unmounts the user menu; if focus was inside the header
// (or was dropped to <body> by the unmount), land it predictably on
// Sign in instead of stranding keyboard users. Focus elsewhere (a
// form being filled when the session expires) is never stolen.
watch(
  () => isAuthenticated.value,
  async (authenticated, wasAuthenticated) => {
    if (authenticated || !wasAuthenticated) return;
    await nextTick();
    const active = document.activeElement;
    const focusLostOrInHeader =
      active === document.body ||
      active === document.documentElement ||
      (active !== null && header.value?.contains(active));
    if (focusLostOrInHeader) {
      header.value?.querySelector<HTMLElement>('[data-testid="header-sign-in"]')?.focus();
    }
  },
);

const catalogCurrent = computed(
  () => props.currentPath === "/catalog" || props.currentPath?.startsWith("/products/"),
);
const adminCurrent = computed(() => props.currentPath === "/admin");
const cartCurrent = computed(() => props.currentPath === "/cart");

function onToggleTheme() {
  emit("set-theme", props.theme === "dark" ? "light" : "dark");
}
</script>

<template>
  <header ref="header" class="app-header" :class="{ 'app-header--compact': compact }">
    <div class="app-header__bar">
      <div>
        <RouterLink class="app-header__brand" to="/" data-testid="store-brand">
          QA STORE
        </RouterLink>
        <p v-if="!compact" class="app-header__tagline">{{ copy.app.tagline }}</p>
      </div>

      <div class="app-header__actions">
        <RouterLink
          v-if="!compact"
          class="app-header__link"
          to="/catalog"
          :aria-current="catalogCurrent ? 'page' : undefined"
          data-testid="header-catalog"
        >
          {{ copy.header.catalog }}
        </RouterLink>

        <CartLink :locale="locale" :count="cartCount" :current="cartCurrent" />

        <!-- Visitor preferences: discreet controls, no account needed.
             Signed-in users find theme/language inside the user menu. -->
        <template v-if="!isAuthenticated">
          <div class="app-header__locale" role="group" :aria-label="copy.app.language">
            <button
              type="button"
              :aria-pressed="locale === 'en'"
              aria-label="EN — English"
              data-testid="locale-en"
              @click="emit('set-locale', 'en')"
            >
              EN
            </button>
            <button
              type="button"
              :aria-pressed="locale === 'pt-BR'"
              aria-label="PT — Português"
              data-testid="locale-pt"
              @click="emit('set-locale', 'pt-BR')"
            >
              PT
            </button>
          </div>

          <ThemeToggle :theme="theme" :locale="locale" @toggle="onToggleTheme" />
        </template>

        <nav class="app-header__account" :aria-label="copy.header.mainNav">
          <span
            v-if="sessionStatus === 'loading'"
            class="app-header__checking"
            data-testid="header-session-loading"
            aria-live="polite"
          >
            {{ copy.header.checkingSession }}
          </span>
          <template v-else-if="sessionStatus === 'unavailable'">
            <span
              class="app-header__unavailable"
              data-testid="header-session-unavailable"
              aria-live="polite"
            >
              {{ copy.header.sessionUnavailable }}
            </span>
            <BaseButton
              variant="secondary"
              size="sm"
              :loading="retryingSession"
              test-id="header-session-retry"
              @click="emit('retry-session')"
            >
              {{ copy.header.retrySession }}
            </BaseButton>
          </template>
          <template v-else-if="isAuthenticated && user">
            <RouterLink
              v-if="user.role === 'admin'"
              class="app-header__link"
              to="/admin"
              :aria-current="adminCurrent ? 'page' : undefined"
              data-testid="header-admin"
            >
              {{ copy.header.admin }}
            </RouterLink>
            <UserMenu
              :locale="locale"
              :theme="theme"
              :user="user"
              :signing-out="signingOut"
              @set-theme="emit('set-theme', $event)"
              @set-locale="emit('set-locale', $event)"
              @sign-out="emit('sign-out')"
            />
          </template>
          <template v-else>
            <RouterLink
              class="app-header__link app-header__link--sign-in"
              to="/login"
              data-testid="header-sign-in"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
              </svg>
              {{ copy.header.signIn }}
            </RouterLink>
            <RouterLink
              class="app-header__link app-header__link--primary"
              to="/register"
              data-testid="header-create-account"
            >
              {{ copy.header.createAccount }}
            </RouterLink>
          </template>
        </nav>
      </div>
    </div>

    <div v-if="signOutError" class="app-header__alert">
      <FormAlert variant="danger" test-id="header-sign-out-error">
        {{ signOutError }}
      </FormAlert>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.app-header__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4) max(var(--space-4), calc((100vw - var(--container-max)) / 2));
}
.app-header__brand {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  font-size: var(--text-xl);
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--color-text);
  text-decoration: none;
}
.app-header__brand:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.app-header__tagline {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.app-header__actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.app-header__locale {
  display: inline-flex;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.app-header__locale button {
  min-height: var(--touch-target-min);
  min-width: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border: 0;
  background: var(--color-surface);
  color: var(--color-text-muted);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.app-header__locale button[aria-pressed="true"] {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.app-header__locale button:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
}
.app-header__account {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}
.app-header__checking,
.app-header__unavailable {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.app-header__link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
.app-header__link:hover {
  background: var(--color-surface-elevated);
}
.app-header__link--sign-in {
  border-color: var(--color-border-strong);
  background: var(--color-surface);
}
.app-header__link--primary {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.app-header__link--primary:hover {
  background: var(--color-primary-hover);
}
.app-header__link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.app-header__link[aria-current="page"] {
  background: var(--color-surface-elevated);
  box-shadow: inset 0 -3px 0 var(--color-text);
}
.app-header--compact .app-header__bar {
  padding-block: var(--space-2);
}
@media (max-width: 40rem) {
  /* Compact mobile header: tagline drops, one tighter row of actions. */
  .app-header__tagline {
    display: none;
  }
  .app-header__bar {
    gap: var(--space-2);
    padding-block: var(--space-2);
  }
  .app-header__brand {
    font-size: var(--text-lg);
  }
  .app-header__actions {
    gap: var(--space-1);
  }
  .app-header__link {
    padding-inline: var(--space-2);
  }
}
.app-header__alert {
  padding: 0 max(var(--space-4), calc((100vw - var(--container-max)) / 2)) var(--space-4);
}
</style>
