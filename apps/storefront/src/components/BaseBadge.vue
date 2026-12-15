<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: "neutral" | "success" | "warning" | "danger" | "outline";
    testId?: string;
  }>(),
  { variant: "neutral", testId: undefined },
);
</script>

<template>
  <span :class="['base-badge', `base-badge--${variant}`]" :data-testid="testId"><slot /></span>
</template>

<style scoped>
.base-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-size: var(--text-xs);
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
.base-badge--neutral {
  background: var(--color-surface-elevated);
  color: var(--color-text);
}
.base-badge--success {
  background: var(--color-surface-elevated);
  color: var(--color-success);
  border-color: var(--color-success);
}
.base-badge--warning {
  background: var(--color-surface-elevated);
  color: var(--color-warning);
  border-color: var(--color-warning);
}
.base-badge--danger {
  background: var(--color-surface-elevated);
  color: var(--color-danger);
  border-color: var(--color-danger);
}
.base-badge--outline {
  background: transparent;
  color: var(--color-text-muted);
  border-color: var(--color-border-strong);
}
</style>
