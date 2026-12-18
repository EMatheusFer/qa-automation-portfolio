<script setup lang="ts">
/**
 * Card shell shared by the auth screens: one heading, one subtitle,
 * the form, and a footer for the cross-links (sign in <-> create
 * account). Flat surface, 1px border, tokens only — the monochrome
 * design system, in both themes.
 */
withDefaults(
  defineProps<{
    title: string;
    subtitle: string;
    testId?: string;
    titleTestId?: string;
  }>(),
  { testId: undefined, titleTestId: undefined },
);
</script>

<template>
  <section class="auth-layout" :data-testid="testId">
    <h1 class="auth-layout__title" tabindex="-1" :data-testid="titleTestId">{{ title }}</h1>
    <p class="auth-layout__subtitle">{{ subtitle }}</p>
    <div class="auth-layout__body">
      <slot />
    </div>
    <div v-if="$slots.footer" class="auth-layout__footer">
      <slot name="footer" />
    </div>
  </section>
</template>

<style scoped>
.auth-layout {
  width: min(100%, 28rem);
  margin: 0 auto;
  padding: var(--space-8);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}
.auth-layout__title {
  margin: 0 0 var(--space-2);
  font-size: var(--text-3xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
  color: var(--color-text);
}
.auth-layout__subtitle {
  margin: 0 0 var(--space-6);
  color: var(--color-text-muted);
}
.auth-layout__body {
  display: grid;
  gap: var(--space-4);
}
.auth-layout__footer {
  margin-top: var(--space-6);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
  text-align: center;
}
/* Shared auth form layout, so every form spaces fields identically. */
.auth-layout :deep(.auth-form) {
  display: grid;
  gap: var(--space-4);
}
.auth-layout :deep(.auth-required-note) {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.auth-layout :deep(.auth-form__submit) {
  width: 100%;
}
.auth-layout :deep(.auth-form__row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
/* Cross-links inside auth forms: full 44px target, underlined text. */
.auth-layout :deep(.auth-link) {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-1) var(--space-2);
  color: var(--color-text);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.auth-layout :deep(.auth-link:hover) {
  background: var(--color-surface-elevated);
}
.auth-layout :deep(.auth-link:focus-visible) {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
/* Secondary action (Create account on the login screen): a full-width
   bordered button look, same tokens as BaseButton secondary. It stays
   a link — it navigates, it does not submit. */
.auth-layout :deep(.auth-footer-note) {
  display: block;
  margin-bottom: var(--space-2);
}
.auth-layout :deep(.auth-link--secondary) {
  display: flex;
  justify-content: center;
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  text-decoration: none;
}
.auth-layout :deep(.auth-link--secondary:hover) {
  background: var(--color-surface-elevated);
}
@media (max-width: 40rem) {
  .auth-layout {
    padding: var(--space-6) var(--space-4);
  }
  .auth-layout__title {
    font-size: var(--text-2xl);
  }
}
</style>
