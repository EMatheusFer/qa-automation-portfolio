<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { AuthUser } from "../auth/authApi";
import type { SessionStatus } from "../auth/useSession";
import type { Theme } from "../composables/useTheme";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import FormAlert from "./FormAlert.vue";
import ThemeToggle from "./ThemeToggle.vue";

/**
 * Store header reflecting the session: visitors see Sign in / Create
 * account, signed-in users see their name (link to My account) and
 * Sign out, while the first session check runs a placeholder holds the
 * space instead of flashing the wrong state, and when the API cannot
 * answer a distinct unavailable state with a retry replaces the
 * visitor links — pretending to be signed out would be a lie.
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
  }>(),
  { signingOut: false, signOutError: undefined, retryingSession: false },
);
const emit = defineEmits<{
  "toggle-theme": [];
  "set-locale": [locale: Locale];
  "sign-out": [];
  "retry-session": [];
}>();

const copy = computed(() => messages[props.locale]);
const isAuthenticated = computed(
  () => props.sessionStatus === "authenticated" && props.user !== null,
);
</script>

<template>
  <header class="app-header">
    <div class="app-header__bar">
      <div>
        <RouterLink class="app-header__brand" to="/" data-testid="store-brand">
          QA STORE
        </RouterLink>
        <p class="app-header__tagline">{{ copy.app.tagline }}</p>
      </div>

      <div class="app-header__actions">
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

        <RouterLink class="app-header__cart" to="/cart" data-testid="header-cart">
          {{ copy.app.cart }}:
          <span data-testid="cart-count">{{ cartCount }}</span>
        </RouterLink>

        <ThemeToggle :theme="theme" :locale="locale" @toggle="emit('toggle-theme')" />

        <nav class="app-header__account" :aria-label="copy.header.mainNav">
          <RouterLink class="app-header__link" to="/catalog" data-testid="header-catalog">
            {{ copy.header.catalog }}
          </RouterLink>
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
              data-testid="header-admin"
            >
              {{ copy.header.admin }}
            </RouterLink>
            <RouterLink
              class="app-header__account-link"
              to="/account"
              :aria-label="copy.header.accountLinkLabel(user.name)"
              data-testid="header-account-link"
            >
              {{ user.name }}
            </RouterLink>
            <BaseButton
              variant="secondary"
              :loading="signingOut"
              test-id="header-sign-out"
              @click="emit('sign-out')"
            >
              {{ copy.header.signOut }}
            </BaseButton>
          </template>
          <template v-else>
            <RouterLink class="app-header__link" to="/login" data-testid="header-sign-in">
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
.app-header__cart {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
}
.app-header__cart:hover {
  background: var(--color-surface-elevated);
}
.app-header__cart:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.app-header__account {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}
.app-header__checking,
.app-header__unavailable {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.app-header__link,
.app-header__account-link {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  color: var(--color-text);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
.app-header__link:hover,
.app-header__account-link:hover {
  background: var(--color-surface-elevated);
}
.app-header__link--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.app-header__link--primary:hover {
  background: var(--color-primary-hover);
}
.app-header__account-link {
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.app-header__link:focus-visible,
.app-header__account-link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.app-header__alert {
  padding: 0 max(var(--space-4), calc((100vw - var(--container-max)) / 2)) var(--space-4);
}
</style>
