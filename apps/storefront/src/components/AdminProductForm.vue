<script setup lang="ts">
import { computed, reactive, ref } from "vue";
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
  }>(),
  { locale: "en", submitting: false, serverError: undefined },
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

function errorFor(field: AdminProductField): string | undefined {
  if (field === "slug" && props.serverError) return props.serverError;
  const key = errorKeys.value[field];
  return key ? copy.value.errors[key] : undefined;
}

function onFieldInput(field: AdminProductField, value: string) {
  (values as Record<AdminProductField, string>)[field] = value;
  if (errorKeys.value[field]) {
    const next = { ...errorKeys.value };
    delete next[field];
    errorKeys.value = next;
  }
}

function onSubmit() {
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
    <div class="admin-form__grid">
      <BaseInput
        :ref="registerRef('slug')"
        :model-value="values.slug"
        :label="copy.slug"
        :hint="copy.slugHint"
        name="slug"
        required
        :error="errorFor('slug')"
        test-id="admin-slug"
        @update:model-value="onFieldInput('slug', $event)"
      />
      <BaseSelect
        :model-value="values.category"
        :label="copy.category"
        :options="categoryOptions"
        name="category"
        test-id="admin-category"
        @update:model-value="onFieldInput('category', $event)"
      />
      <BaseInput
        :ref="registerRef('nameEn')"
        :model-value="values.nameEn"
        :label="copy.nameEn"
        name="nameEn"
        required
        :error="errorFor('nameEn')"
        test-id="admin-name-en"
        @update:model-value="onFieldInput('nameEn', $event)"
      />
      <BaseInput
        :ref="registerRef('namePt')"
        :model-value="values.namePt"
        :label="copy.namePt"
        name="namePt"
        required
        :error="errorFor('namePt')"
        test-id="admin-name-pt"
        @update:model-value="onFieldInput('namePt', $event)"
      />
      <BaseInput
        :ref="registerRef('descriptionEn')"
        :model-value="values.descriptionEn"
        :label="copy.descriptionEn"
        name="descriptionEn"
        required
        :error="errorFor('descriptionEn')"
        test-id="admin-description-en"
        @update:model-value="onFieldInput('descriptionEn', $event)"
      />
      <BaseInput
        :ref="registerRef('descriptionPt')"
        :model-value="values.descriptionPt"
        :label="copy.descriptionPt"
        name="descriptionPt"
        required
        :error="errorFor('descriptionPt')"
        test-id="admin-description-pt"
        @update:model-value="onFieldInput('descriptionPt', $event)"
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
        test-id="admin-price"
        @update:model-value="onFieldInput('price', $event)"
      />
      <BaseInput
        :ref="registerRef('stock')"
        :model-value="values.stock"
        :label="copy.stock"
        name="stock"
        input-mode="numeric"
        required
        :error="errorFor('stock')"
        test-id="admin-stock"
        @update:model-value="onFieldInput('stock', $event)"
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
        test-id="admin-rating"
        @update:model-value="onFieldInput('rating', $event)"
      />
    </div>
    <div class="admin-form__actions">
      <BaseButton type="submit" :loading="submitting" test-id="admin-save">
        {{ submitLabel }}
      </BaseButton>
      <BaseButton variant="secondary" test-id="admin-cancel" @click="emit('cancel')">
        {{ copy.cancel }}
      </BaseButton>
    </div>
  </form>
</template>

<style scoped>
.admin-form {
  display: grid;
  gap: var(--space-5);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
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
