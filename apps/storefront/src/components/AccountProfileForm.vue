<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { AuthUser } from "../auth/authApi";
import { validateName } from "../auth/validation";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import BaseInput from "./BaseInput.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Profile section of My account: the name is editable with the exact
 * registration rule (required after trim, max 100), email and
 * member-since are read-only facts with an explanatory note. Save is
 * disabled while unchanged or invalid; Cancel restores the saved
 * name. The parent owns the API call and reports back through
 * success/error nonces, so a failed save keeps the typed value here
 * and the header/menu update from the session store on success.
 */
const props = withDefaults(
  defineProps<{
    user: AuthUser;
    locale?: Locale;
    submitting?: boolean;
    /** Incremented by the parent after each successful save. */
    successNonce?: number;
    /** Incremented by the parent after each failed save. */
    errorNonce?: number;
    /** Story/test seam: start from a draft other than the saved name. */
    initialDraft?: string;
  }>(),
  { locale: "en", submitting: false, successNonce: 0, errorNonce: 0, initialDraft: undefined },
);
const emit = defineEmits<{
  save: [name: string];
  /** The draft changed (or was cancelled): stale feedback can clear. */
  dirty: [];
}>();

const copy = computed(() => messages[props.locale].account);
const validationCopy = computed(() => messages[props.locale].validation);
const draft = ref(props.initialDraft ?? props.user.name);
const showValidation = ref(false);
const rootRef = ref<HTMLElement | null>(null);
const nameRef = ref<{ focus: () => void } | null>(null);

const trimmed = computed(() => draft.value.trim());
const validationKey = computed(() => validateName(draft.value));
const unchanged = computed(() => trimmed.value === props.user.name);
const canSave = computed(() => !unchanged.value && validationKey.value === undefined);
const nameError = computed(() =>
  showValidation.value && validationKey.value
    ? validationCopy.value[validationKey.value]
    : undefined,
);
const showSuccess = computed(() => props.successNonce > 0 && unchanged.value && !props.submitting);
const showError = computed(() => props.errorNonce > 0 && !props.submitting);

const memberSince = computed(() => {
  const date = new Date(props.user.createdAt);
  if (Number.isNaN(date.getTime())) return props.user.createdAt;
  return new Intl.DateTimeFormat(props.locale, { dateStyle: "long" }).format(date);
});

// A session refresh may deliver a newer saved name; adopt it only when
// the draft still mirrors the previous saved value, never over typing.
watch(
  () => props.user.name,
  (next, previous) => {
    if (draft.value === previous || draft.value.trim() === previous) draft.value = next;
  },
);

// After a save the button becomes disabled (unchanged), which would
// drop keyboard focus to <body>; land back on the name field instead.
// The success itself is announced by the persistent live region.
watch(
  () => props.successNonce,
  async (nonce) => {
    if (nonce === 0) return;
    draft.value = props.user.name;
    showValidation.value = false;
    await nextTick();
    nameRef.value?.focus();
  },
);

watch(
  () => props.errorNonce,
  async (nonce) => {
    if (nonce === 0) return;
    await nextTick();
    rootRef.value?.querySelector<HTMLElement>('[data-testid="account-profile-error"]')?.focus();
  },
);

function onInput(value: string) {
  draft.value = value;
  if (validationKey.value === undefined) showValidation.value = false;
  emit("dirty");
}

function onBlur() {
  if (validationKey.value) showValidation.value = true;
}

async function onCancel() {
  if (props.submitting) return;
  draft.value = props.user.name;
  showValidation.value = false;
  emit("dirty");
  await nextTick();
  nameRef.value?.focus();
}

function onSubmit() {
  if (props.submitting || !canSave.value) {
    if (validationKey.value) showValidation.value = true;
    return;
  }
  emit("save", trimmed.value);
}
</script>

<template>
  <section ref="rootRef" class="account-profile" data-testid="account-profile">
    <div class="account-profile__heading">
      <h2>{{ copy.profileTitle }}</h2>
      <p>{{ copy.profileDescription }}</p>
    </div>

    <!-- Persistent live region, mounted empty before its first message. -->
    <p
      class="account-profile__success"
      :class="{ 'account-profile__success--visible': showSuccess }"
      role="status"
      aria-live="polite"
      data-testid="account-profile-success"
    >
      {{ showSuccess ? copy.profileSaved : "" }}
    </p>

    <FormAlert
      v-if="showError"
      variant="danger"
      :title="copy.profileErrorTitle"
      test-id="account-profile-error"
    >
      {{ copy.profileError }}
    </FormAlert>

    <form novalidate data-testid="account-profile-form" @submit.prevent="onSubmit">
      <BaseInput
        ref="nameRef"
        :model-value="draft"
        :label="copy.name"
        name="name"
        autocomplete="name"
        required
        :error="nameError"
        :readonly="submitting"
        test-id="account-profile-name"
        @update:model-value="onInput"
        @blur="onBlur"
      />
      <div class="account-profile__actions">
        <BaseButton
          type="submit"
          :disabled="!canSave"
          :loading="submitting"
          test-id="account-profile-save"
        >
          {{ submitting ? copy.saving : copy.save }}
        </BaseButton>
        <BaseButton
          variant="secondary"
          :disabled="draft === user.name"
          :aria-disabled="submitting"
          test-id="account-profile-cancel"
          @click="onCancel"
        >
          {{ copy.cancel }}
        </BaseButton>
      </div>
    </form>

    <dl class="account-profile__details">
      <div>
        <dt>{{ copy.email }}</dt>
        <dd data-testid="account-email">{{ user.email }}</dd>
      </div>
      <div>
        <dt>{{ copy.memberSince }}</dt>
        <dd data-testid="account-member-since">{{ memberSince }}</dd>
      </div>
    </dl>
    <p class="account-profile__note" data-testid="account-profile-readonly-note">
      {{ copy.readOnlyNote }}
    </p>
  </section>
</template>

<style scoped>
.account-profile {
  display: grid;
  gap: var(--space-5);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}
.account-profile__heading {
  display: grid;
  gap: var(--space-1);
}
.account-profile__heading h2 {
  margin: 0;
  font-size: var(--text-xl);
  line-height: var(--leading-heading);
}
.account-profile__heading p,
.account-profile__note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
.account-profile__success {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-success);
}
.account-profile__success--visible {
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-success);
  border-left-width: 4px;
  border-radius: var(--radius-md);
}
.account-profile form {
  display: grid;
  gap: var(--space-4);
}
.account-profile__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
.account-profile__details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding-top: var(--space-5);
  border-top: 1px solid var(--color-border);
}
.account-profile__details dt {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}
.account-profile__details dd {
  margin: var(--space-1) 0 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
</style>
