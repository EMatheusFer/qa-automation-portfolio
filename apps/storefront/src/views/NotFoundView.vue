<script setup lang="ts">
import { RouterLink } from "vue-router";
import { useLocale } from "../composables/useLocale";

const { copy } = useLocale();
</script>

<template>
  <div class="not-found">
    <h1 tabindex="-1" data-testid="not-found-title">{{ copy.notFound.title }}</h1>
    <p>{{ copy.notFound.text }}</p>
    <RouterLink class="not-found__back" to="/" data-testid="not-found-back-home">
      {{ copy.notFound.backHome }}
    </RouterLink>
  </div>
</template>

<style scoped>
.not-found {
  width: min(100%, 42rem);
  margin: 0 auto;
  padding: var(--space-12) var(--space-4) var(--space-16);
  text-align: center;
}
.not-found h1 {
  margin: 0 0 var(--space-2);
  font-size: var(--text-3xl);
  line-height: var(--leading-heading);
}
.not-found p {
  margin: 0 0 var(--space-6);
  color: var(--color-text-muted);
}
.not-found__back {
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
.not-found__back:hover {
  background: var(--color-primary-hover);
}
.not-found__back:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
