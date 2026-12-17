<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import { useSession } from "../auth/useSession";
import BaseButton from "../components/BaseButton.vue";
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
  width: min(100%, 42rem);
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
