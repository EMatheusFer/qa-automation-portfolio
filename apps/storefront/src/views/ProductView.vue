<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { catalogApi, CatalogApiError, type CatalogProduct } from "../catalog/catalogApi";
import { categoryLabels, loadProduct, type CatalogSource } from "../catalog/demoCatalog";
import BaseButton from "../components/BaseButton.vue";
import AddToCartFeedback from "../components/AddToCartFeedback.vue";
import AppBreadcrumb, { type BreadcrumbItem } from "../components/AppBreadcrumb.vue";
import CatalogSkeleton from "../components/CatalogSkeleton.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import ProductDetail, { type ProductDetailProduct } from "../components/ProductDetail.vue";
import { useAddToCartFeedback } from "../composables/useAddToCartFeedback";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";
import { clampQuantity } from "../product/productDetail";

/**
 * Product page (`/products/:slug`). Same data honesty as the catalog:
 * API first, labelled demo fallback only when the API cannot be
 * reached, a real 404 shows the not-found state, and other HTTP
 * errors show an error with retry. Quantity is bounded by stock;
 * adding announces the result with aria-live.
 */
const route = useRoute();
const router = useRouter();
const { locale, copy } = useLocale();
const cart = useCart();
const addFeedback = useAddToCartFeedback((p, q) => cart.add(p, q), locale);

type ProductStatus = "loading" | "ready" | "not-found" | "error";
const status = ref<ProductStatus>("loading");
const product = ref<CatalogProduct | null>(null);
const source = ref<CatalogSource>("api");
const quantity = ref(1);

let loadGeneration = 0;

const slug = computed(() => String(route.params.slug ?? ""));

const detail = computed<ProductDetailProduct | null>(() =>
  product.value
    ? {
        id: product.value.id,
        slug: product.value.slug,
        name: product.value.name[locale.value],
        description: product.value.description[locale.value],
        category: categoryLabels[product.value.category][locale.value],
        priceCents: product.value.priceCents,
        currency: product.value.currency,
        stock: product.value.stock,
        rating: product.value.rating,
      }
    : null,
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const items: BreadcrumbItem[] = [
    { label: copy.value.product.home, to: "/", testId: "breadcrumb-home" },
    { label: copy.value.product.catalog, to: "/catalog", testId: "breadcrumb-catalog" },
  ];
  if (product.value) {
    items.push({
      label: categoryLabels[product.value.category][locale.value],
      to: { path: "/catalog", query: { category: product.value.category } },
      testId: "breadcrumb-category",
    });
    items.push({
      label: product.value.name[locale.value],
      testId: "breadcrumb-current",
    });
  }
  return items;
});

const sourceLabel = computed(() =>
  source.value === "api" ? copy.value.product.sourceApi : copy.value.product.sourceDemo,
);

async function load(): Promise<void> {
  const generation = ++loadGeneration;
  status.value = "loading";
  try {
    const result = await loadProduct(catalogApi, slug.value);
    if (generation !== loadGeneration) return;
    source.value = result.source;
    if (!result.product) {
      product.value = null;
      status.value = "not-found";
      return;
    }
    product.value = result.product;
    quantity.value = clampQuantity(1, result.product.stock);
    status.value = "ready";
    // Old slug (the API 308-redirects it to the canonical one, and fetch
    // follows): rewrite the address bar to the canonical slug so the
    // shared/bookmarked URL is the current one, without a history entry.
    if (result.product.slug !== slug.value) {
      void router.replace({ path: `/products/${result.product.slug}`, query: route.query });
    }
    document.title = `${result.product.name[locale.value]} — QA Store`;
  } catch (error) {
    if (generation !== loadGeneration) return;
    product.value = null;
    status.value = error instanceof CatalogApiError && error.status === 404 ? "not-found" : "error";
  }
}

async function onAddToCart(amount: number): Promise<void> {
  if (!detail.value || !product.value) return;
  const units = clampQuantity(amount, detail.value.stock);
  if (units <= 0) return;
  await addFeedback.add(product.value, units);
}

watch(slug, load, { immediate: true });
watch(locale, () => {
  if (product.value) {
    document.title = `${product.value.name[locale.value]} — QA Store`;
  }
});
</script>

<template>
  <div class="product-page">
    <AppBreadcrumb :items="breadcrumbItems" :label="copy.product.breadcrumbLabel" />

    <p
      v-if="status === 'ready' || status === 'not-found'"
      class="product-page__source"
      data-testid="product-source"
      :data-source="source"
    >
      {{ sourceLabel }}
    </p>

    <div v-if="status === 'ready' && source === 'demo'" class="product-page__demo">
      <FormAlert variant="info" test-id="product-demo-notice">
        {{ copy.product.demoNotice }}
      </FormAlert>
      <BaseButton variant="secondary" test-id="product-demo-retry" @click="load">
        {{ copy.product.retry }}
      </BaseButton>
    </div>

    <CatalogSkeleton
      v-if="status === 'loading'"
      variant="detail"
      :label="copy.product.loading"
      test-id="product-loading"
    />

    <div v-else-if="status === 'error'" class="product-page__error" data-testid="product-error">
      <h1 tabindex="-1" data-testid="product-error-title">{{ copy.product.errorTitle }}</h1>
      <FormAlert variant="danger" test-id="product-error-alert">
        {{ copy.product.errorText }}
      </FormAlert>
      <BaseButton test-id="product-retry" @click="load">{{ copy.product.retry }}</BaseButton>
    </div>

    <EmptyState
      v-else-if="status === 'not-found'"
      :title="copy.product.notFoundTitle"
      :description="copy.product.notFoundText"
      :action-label="copy.product.backToCatalog"
      :heading-level="1"
      test-id="product-not-found"
      action-test-id="product-not-found-back"
      @action="router.push('/catalog')"
    />

    <template v-else-if="detail">
      <ProductDetail
        :product="detail"
        :quantity="quantity"
        :locale="locale"
        :adding="addFeedback.isAdding(detail.id)"
        @update:quantity="quantity = $event"
        @add-to-cart="onAddToCart"
      />
      <AddToCartFeedback
        :message="addFeedback.feedback.value.message"
        :variant="addFeedback.feedback.value.variant"
        :nonce="addFeedback.feedback.value.nonce"
        :locale="locale"
        test-id="product-added"
        view-cart-test-id="product-view-cart"
        checkout-test-id="product-checkout"
      />
    </template>
  </div>
</template>

<style scoped>
.product-page {
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-6) var(--space-4) var(--space-16);
  display: grid;
  gap: var(--space-6);
}
.product-page__source {
  margin: 0;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
.product-page__demo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}
.product-page__demo > :first-child {
  flex: 1 1 24rem;
}
.product-page__error {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.product-page__error h1 {
  margin: 0;
  font-size: var(--text-3xl);
}
.product-page__error h1:focus {
  outline: none;
}
.product-page__added {
  margin: 0;
  font-weight: 600;
  color: var(--color-text);
}
</style>
