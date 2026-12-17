<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { adminApi, AdminApiError } from "../admin/adminApi";
import {
  toAdminProductInput,
  valuesFromProduct,
  type AdminProductValues,
} from "../admin/validation";
import { useSession } from "../auth/useSession";
import type { CatalogProduct } from "../catalog/catalogApi";
import AdminProductForm from "../components/AdminProductForm.vue";
import BaseButton from "../components/BaseButton.vue";
import FormAlert from "../components/FormAlert.vue";
import { useLocale } from "../composables/useLocale";

/**
 * Admin product CRUD (`/admin`, protected + admin role enforced by the
 * API). Customers see an honest forbidden state; visitors are sent to
 * sign in by the router guard. Delete asks for inline confirmation —
 * carts holding the product will mark it unavailable, which the
 * confirmation text says out loud.
 */
const session = useSession();
const { locale, copy } = useLocale();

type AdminStatus = "loading" | "ready" | "error" | "forbidden";
const status = ref<AdminStatus>("loading");
const products = ref<CatalogProduct[]>([]);
const editing = ref<CatalogProduct | null>(null);
const creating = ref(false);
const confirmingDelete = ref<CatalogProduct | null>(null);
const submitting = ref(false);
const notice = ref("");
const operationError = ref(false);
const slugError = ref<string | undefined>(undefined);

const isAdmin = computed(
  () => session.status.value === "authenticated" && session.user.value?.role === "admin",
);
const formInitial = computed<AdminProductValues>(() =>
  editing.value
    ? valuesFromProduct(editing.value)
    : {
        slug: "",
        nameEn: "",
        namePt: "",
        descriptionEn: "",
        descriptionPt: "",
        category: "home",
        price: "",
        stock: "",
        rating: "",
      },
);
const formOpen = computed(() => creating.value || editing.value !== null);

async function load(): Promise<void> {
  if (session.status.value === "loading") return;
  if (!isAdmin.value) {
    status.value = session.status.value === "authenticated" ? "forbidden" : "loading";
    if (session.status.value === "unavailable") status.value = "error";
    return;
  }
  status.value = "loading";
  try {
    products.value = await adminApi.list();
    status.value = "ready";
  } catch (error) {
    status.value = error instanceof AdminApiError && error.status === 403 ? "forbidden" : "error";
  }
}

onMounted(load);
watch(() => session.status.value, load);

function openCreate(): void {
  creating.value = true;
  editing.value = null;
  confirmingDelete.value = null;
  slugError.value = undefined;
  notice.value = "";
}

function openEdit(product: CatalogProduct): void {
  editing.value = product;
  creating.value = false;
  confirmingDelete.value = null;
  slugError.value = undefined;
  notice.value = "";
}

function closeForm(): void {
  creating.value = false;
  editing.value = null;
  slugError.value = undefined;
}

async function onSubmit(values: AdminProductValues): Promise<void> {
  submitting.value = true;
  operationError.value = false;
  slugError.value = undefined;
  try {
    const input = toAdminProductInput(values);
    const saved = editing.value
      ? await adminApi.update(editing.value.id, input)
      : await adminApi.create(input);
    notice.value = copy.value.admin.saved(saved.name[locale.value]);
    closeForm();
    await load();
  } catch (error) {
    if (error instanceof AdminApiError && error.code === "SLUG_ALREADY_EXISTS") {
      slugError.value = copy.value.admin.slugTaken;
    } else {
      operationError.value = true;
    }
  } finally {
    submitting.value = false;
  }
}

async function onDelete(product: CatalogProduct): Promise<void> {
  submitting.value = true;
  operationError.value = false;
  try {
    await adminApi.remove(product.id);
    notice.value = copy.value.admin.deleted(product.name[locale.value]);
    confirmingDelete.value = null;
    if (editing.value?.id === product.id) closeForm();
    await load();
  } catch {
    operationError.value = true;
  } finally {
    submitting.value = false;
  }
}

function money(product: CatalogProduct): string {
  return new Intl.NumberFormat(locale.value, {
    style: "currency",
    currency: product.currency,
  }).format(product.priceCents / 100);
}
</script>

<template>
  <div class="admin-page">
    <h1 tabindex="-1" data-testid="admin-title">{{ copy.admin.title }}</h1>
    <p class="admin-page__subtitle">{{ copy.admin.subtitle }}</p>

    <div v-if="status === 'forbidden'" data-testid="admin-forbidden">
      <FormAlert variant="danger" :title="copy.admin.forbiddenTitle">
        {{ copy.admin.forbiddenText }}
      </FormAlert>
    </div>

    <p v-else-if="status === 'loading'" data-testid="admin-loading" aria-live="polite">
      {{ copy.admin.loading }}
    </p>

    <div v-else-if="status === 'error'" class="admin-page__state" data-testid="admin-error">
      <FormAlert variant="danger" :title="copy.admin.errorTitle">
        {{ copy.admin.errorText }}
      </FormAlert>
      <BaseButton test-id="admin-retry" @click="load">{{ copy.admin.retry }}</BaseButton>
    </div>

    <template v-else>
      <p v-if="notice" class="admin-page__notice" data-testid="admin-notice" aria-live="polite">
        {{ notice }}
      </p>
      <FormAlert v-if="operationError" variant="danger" test-id="admin-operation-error">
        {{ copy.admin.operationError }}
      </FormAlert>

      <div class="admin-page__toolbar">
        <BaseButton test-id="admin-new-product" @click="openCreate">
          {{ copy.admin.newProduct }}
        </BaseButton>
      </div>

      <section v-if="formOpen" class="admin-page__form-section">
        <h2>{{ editing ? copy.admin.editProduct : copy.admin.newProduct }}</h2>
        <AdminProductForm
          :key="editing?.id ?? 'new'"
          :initial="formInitial"
          :locale="locale"
          :submitting="submitting"
          :submit-label="editing ? copy.admin.saveChanges : copy.admin.createProduct"
          :server-error="slugError"
          @submit="onSubmit"
          @cancel="closeForm"
        />
      </section>

      <div class="admin-page__table-wrap">
        <table class="admin-page__table" data-testid="admin-product-table">
          <thead>
            <tr>
              <th scope="col">{{ copy.admin.productColumn }}</th>
              <th scope="col">{{ copy.admin.priceColumn }}</th>
              <th scope="col">{{ copy.admin.stockColumn }}</th>
              <th scope="col">{{ copy.admin.actionsColumn }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="product in products"
              :key="product.id"
              :data-testid="`admin-product-row-${product.slug}`"
            >
              <th scope="row">
                {{ product.name[locale] }}
                <span class="admin-page__slug">{{ product.slug }}</span>
              </th>
              <td>{{ money(product) }}</td>
              <td :data-testid="`admin-stock-${product.slug}`">{{ product.stock }}</td>
              <td>
                <div class="admin-page__row-actions">
                  <BaseButton
                    variant="secondary"
                    size="sm"
                    :aria-label="copy.admin.editLabel(product.name[locale])"
                    :test-id="`admin-edit-${product.slug}`"
                    @click="openEdit(product)"
                  >
                    {{ copy.admin.edit }}
                  </BaseButton>
                  <BaseButton
                    variant="danger"
                    size="sm"
                    :aria-label="copy.admin.deleteLabel(product.name[locale])"
                    :test-id="`admin-delete-${product.slug}`"
                    @click="confirmingDelete = product"
                  >
                    {{ copy.admin.delete }}
                  </BaseButton>
                </div>
                <div
                  v-if="confirmingDelete?.id === product.id"
                  class="admin-page__confirm"
                  :data-testid="`admin-confirm-delete-${product.slug}`"
                >
                  <p>{{ copy.admin.confirmDelete(product.name[locale]) }}</p>
                  <BaseButton
                    variant="danger"
                    size="sm"
                    :loading="submitting"
                    :test-id="`admin-confirm-delete-action-${product.slug}`"
                    @click="onDelete(product)"
                  >
                    {{ copy.admin.confirmDeleteAction }}
                  </BaseButton>
                  <BaseButton
                    variant="secondary"
                    size="sm"
                    :test-id="`admin-cancel-delete-${product.slug}`"
                    @click="confirmingDelete = null"
                  >
                    {{ copy.admin.cancel }}
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.admin-page {
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-5);
}
.admin-page h1 {
  margin: 0;
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.admin-page h1:focus {
  outline: none;
}
.admin-page__subtitle {
  margin: 0;
  color: var(--color-text-muted);
}
.admin-page__state {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.admin-page__notice {
  margin: 0;
  font-weight: 600;
  color: var(--color-text);
}
.admin-page__toolbar {
  display: flex;
  justify-content: flex-end;
}
.admin-page__form-section {
  display: grid;
  gap: var(--space-3);
}
.admin-page__form-section h2 {
  margin: 0;
  font-size: var(--text-2xl);
}
.admin-page__table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.admin-page__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
}
.admin-page__table th,
.admin-page__table td {
  padding: var(--space-3) var(--space-4);
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text);
}
.admin-page__table thead th {
  font-size: var(--text-xs);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.admin-page__slug {
  display: block;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 400;
  color: var(--color-text-muted);
}
.admin-page__row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.admin-page__confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
}
.admin-page__confirm p {
  flex-basis: 100%;
  margin: 0;
  font-weight: 600;
}
</style>
