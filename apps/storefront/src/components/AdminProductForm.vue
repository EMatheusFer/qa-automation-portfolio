<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from "vue";
import {
  firstInvalidAdminField,
  validateAdminProduct,
  type AdminErrors,
  type AdminProductField,
  type AdminProductValues,
} from "../admin/validation";
import { categoryLabels } from "../catalog/demoCatalog";
import { CATEGORIES } from "../catalog/catalogQuery";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import BaseInput from "./BaseInput.vue";
import BaseSelect from "./BaseSelect.vue";
import BaseTextarea from "./BaseTextarea.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Admin create/edit product form. Bilingual name/description are both
 * required (the catalog is bilingual), price is typed in dollars and
 * converted to cents by the parent, errors sit next to their field and
 * focus moves to the first invalid one.
 */
const props = withDefaults(
  defineProps<{
    initial: AdminProductValues;
    locale?: Locale;
    submitting?: boolean;
    submitLabel: string;
    serverError?: string;
    /** Slug of the product being edited, to warn when it changes. */
    editingSlug?: string;
  }>(),
  { locale: "en", submitting: false, serverError: undefined, editingSlug: undefined },
);
const emit = defineEmits<{
  submit: [values: AdminProductValues];
  cancel: [];
}>();

const copy = computed(() => messages[props.locale].admin);
const values = reactive<AdminProductValues>({ ...props.initial });
const errorKeys = ref<AdminErrors>({});
const fieldRefs = new Map<AdminProductField, { focus: () => void }>();

function registerRef(field: AdminProductField) {
  return (instance: unknown) => {
    if (instance && typeof (instance as { focus?: unknown }).focus === "function") {
      fieldRefs.set(field, instance as { focus: () => void });
    }
  };
}

// A server slug conflict lands on the slug field and takes focus
// there, so the failed save is announced where it can be fixed.
watch(
  () => props.serverError,
  (value) => {
    if (value) void nextTick(() => fieldRefs.get("slug")?.focus());
  },
);

function errorFor(field: AdminProductField): string | undefined {
  if (field === "slug" && props.serverError) return props.serverError;
  const key = errorKeys.value[field];
  return key ? copy.value.errors[key] : undefined;
}

const submittedOnce = ref(false);
const slugChanged = computed(
  () => props.editingSlug !== undefined && values.slug.trim() !== props.editingSlug,
);

function setFieldError(field: AdminProductField) {
  const key = validateAdminProduct(values)[field];
  const next = { ...errorKeys.value };
  if (key) next[field] = key;
  else delete next[field];
  errorKeys.value = next;
}

function onFieldInput(field: AdminProductField, value: string) {
  (values as Record<AdminProductField, string>)[field] = value;
  // Error only clears when the value is actually valid.
  if (errorKeys.value[field] || submittedOnce.value) setFieldError(field);
}

function onFieldBlur(field: AdminProductField) {
  // Touched means visited: tabbing through an empty required field
  // validates it too, not only fields the user typed in.
  setFieldError(field);
}

function onSubmit() {
  if (props.submitting) return;
  submittedOnce.value = true;
  const errors = validateAdminProduct(values);
  errorKeys.value = errors;
  const first = firstInvalidAdminField(errors);
  if (first) {
    fieldRefs.get(first)?.focus();
    return;
  }
  emit("submit", { ...values });
}

const categoryOptions = computed(() =>
  CATEGORIES.map((category) => ({
    value: category,
    label: categoryLabels[category][props.locale],
  })),
);
</script>

<template>
  <form class="admin-form" data-testid="admin-product-form" novalidate @submit.prevent="onSubmit">
    <p class="admin-form__required-note">{{ copy.requiredNote }}</p>
    <FormAlert v-if="slugChanged" variant="info" test-id="admin-slug-warning">
      {{ copy.slugChangeWarning }}
    </FormAlert>
    <div class="admin-form__fieldset">
      <div class="admin-form__grid">
        <BaseInput
          :ref="registerRef('slug')"
          :model-value="values.slug"
          :label="copy.slug"
          :hint="copy.slugHint"
          name="slug"
          required
          :error="errorFor('slug')"
          :readonly="submitting"
          test-id="admin-slug"
          @update:model-value="onFieldInput('slug', $event)"
          @blur="onFieldBlur('slug')"
        />
        <BaseSelect
          :model-value="values.category"
          :label="copy.category"
          :options="categoryOptions"
          name="category"
          :readonly="submitting"
          test-id="admin-category"
          @update:model-value="onFieldInput('category', $event)"
          @blur="onFieldBlur('category')"
        />
        <BaseInput
          :ref="registerRef('nameEn')"
          :model-value="values.nameEn"
          :label="copy.nameEn"
          name="nameEn"
          required
          :error="errorFor('nameEn')"
          :readonly="submitting"
          test-id="admin-name-en"
          @update:model-value="onFieldInput('nameEn', $event)"
          @blur="onFieldBlur('nameEn')"
        />
        <BaseInput
          :ref="registerRef('namePt')"
          :model-value="values.namePt"
          :label="copy.namePt"
          name="namePt"
          required
          :error="errorFor('namePt')"
          :readonly="submitting"
          test-id="admin-name-pt"
          @update:model-value="onFieldInput('namePt', $event)"
          @blur="onFieldBlur('namePt')"
        />
        <BaseTextarea
          :ref="registerRef('descriptionEn')"
          :model-value="values.descriptionEn"
          :label="copy.descriptionEn"
          name="descriptionEn"
          required
          :error="errorFor('descriptionEn')"
          :readonly="submitting"
          test-id="admin-description-en"
          @update:model-value="onFieldInput('descriptionEn', $event)"
          @blur="onFieldBlur('descriptionEn')"
        />
        <BaseTextarea
          :ref="registerRef('descriptionPt')"
          :model-value="values.descriptionPt"
          :label="copy.descriptionPt"
          name="descriptionPt"
          required
          :error="errorFor('descriptionPt')"
          :readonly="submitting"
          test-id="admin-description-pt"
          @update:model-value="onFieldInput('descriptionPt', $event)"
          @blur="onFieldBlur('descriptionPt')"
        />
        <BaseInput
          :ref="registerRef('price')"
          :model-value="values.price"
          :label="copy.price"
          name="price"
          input-mode="decimal"
          placeholder="45.99"
          required
          :error="errorFor('price')"
          :readonly="submitting"
          test-id="admin-price"
          @update:model-value="onFieldInput('price', $event)"
          @blur="onFieldBlur('price')"
        />
        <BaseInput
          :ref="registerRef('stock')"
          :model-value="values.stock"
          :label="copy.stock"
          name="stock"
          input-mode="numeric"
          required
          :error="errorFor('stock')"
          :readonly="submitting"
          test-id="admin-stock"
          @update:model-value="onFieldInput('stock', $event)"
          @blur="onFieldBlur('stock')"
        />
        <BaseInput
          :ref="registerRef('rating')"
          :model-value="values.rating"
          :label="copy.rating"
          name="rating"
          input-mode="decimal"
          placeholder="4.5"
          required
          :error="errorFor('rating')"
          :readonly="submitting"
          test-id="admin-rating"
          @update:model-value="onFieldInput('rating', $event)"
          @blur="onFieldBlur('rating')"
        />
      </div>
    </div>
    <div class="admin-form__actions">
      <BaseButton type="submit" :loading="submitting" test-id="admin-save">
        {{ submitLabel }}
      </BaseButton>
      <!-- aria-disabled, not native disabled: Cancel may hold focus
           when saving starts, and disabling it would drop focus. -->
      <BaseButton
        variant="secondary"
        :aria-disabled="submitting"
        test-id="admin-cancel"
        @click="emit('cancel')"
      >
        {{ copy.cancel }}
      </BaseButton>
    </div>
  </form>
</template>

<style scoped>
.admin-form {
  display: grid;
  gap: var(--space-6);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.admin-form__required-note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.admin-form__fieldset {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
.admin-form__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--space-4);
}
.admin-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
</style>
