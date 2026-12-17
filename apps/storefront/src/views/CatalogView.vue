<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useCatalogPage } from "../catalog/useCatalog";
import { categoryLabels } from "../catalog/demoCatalog";
import AddToCartFeedback from "../components/AddToCartFeedback.vue";
import CatalogFilters from "../components/CatalogFilters.vue";
import CatalogSkeleton from "../components/CatalogSkeleton.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import BasePagination from "../components/BasePagination.vue";
import BaseButton from "../components/BaseButton.vue";
import ProductCard, { type ProductCardProduct } from "../components/ProductCard.vue";
import { useAddToCartFeedback } from "../composables/useAddToCartFeedback";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";

/**
 * Full catalog page. All state (search, category, price range, sort,
 * page) lives in the URL via useCatalogPage, so every view of this page
 * is shareable and directly testable. Visitors browse freely; adding to
 * the cart does not require sign-in.
 */
const router = useRouter();
const { locale, copy } = useLocale();
const cart = useCart();
const addFeedback = useAddToCartFeedback((p, q) => cart.add(p, q), locale);
const catalog = useCatalogPage({ router, locale });

watch(locale, () => catalog.refreshForLocale());

const resultsRef = ref<HTMLElement | null>(null);
const headingRef = ref<HTMLElement | null>(null);

const visibleProducts = computed<ProductCardProduct[]>(() =>
  catalog.products.value.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name[locale.value],
    description: product.description[locale.value],
    category: categoryLabels[product.category][locale.value],
    priceCents: product.priceCents,
    currency: product.currency,
    stock: product.stock,
    rating: product.rating,
  })),
);

const showingText = computed(() => {
  const { page, pageSize, total } = catalog.meta.value;
  if (total === 0) return copy.value.catalog.results(0);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return copy.value.catalog.showing(from, to, total);
});

function onAddToCart(productId: string): void {
  const product = catalog.products.value.find((candidate) => candidate.id === productId);
  if (product) void addFeedback.add(product, 1);
}

async function onPageChange(page: number): Promise<void> {
  await catalog.goToPage(page);
  // The clicked button may become disabled/current; move focus to the
  // results summary instead of dropping it to the document body.
  await nextTick();
  resultsRef.value?.focus({ preventScroll: true });
}

async function onClearFilters(): Promise<void> {
  await catalog.clearFilters();
  // The clear button unmounts once filters are gone; keep focus sensible.
  await nextTick();
  headingRef.value?.focus({ preventScroll: true });
}
</script>

<template>
  <div class="catalog">
    <section class="catalog__intro">
      <h1 ref="headingRef" tabindex="-1" data-testid="catalog-title">
        {{ copy.catalog.heading }}
      </h1>
      <p>{{ copy.catalog.intro }}</p>
    </section>

    <CatalogFilters
      :locale="locale"
      :search="catalog.searchInput.value"
      :category="catalog.params.value.category"
      :sort="catalog.params.value.sort"
      :min-price-cents="catalog.params.value.minPriceCents"
      :max-price-cents="catalog.params.value.maxPriceCents"
      :show-clear="!catalog.isDefault.value"
      @search-input="catalog.onSearchInput"
      @category-change="catalog.setCategory"
      @sort-change="catalog.setSort"
      @apply="catalog.applySearchAndPrice"
      @clear="onClearFilters"
    />

    <div
      v-if="catalog.status.value === 'ready' && catalog.source.value === 'demo'"
      class="catalog__demo"
    >
      <FormAlert variant="info" test-id="catalog-demo-notice">
        {{ copy.catalog.demoNotice }}
      </FormAlert>
      <BaseButton
        variant="secondary"
        :loading="catalog.refreshing.value"
        test-id="catalog-demo-retry"
        @click="catalog.retry"
      >
        {{ copy.catalog.retry }}
      </BaseButton>
    </div>

    <p
      ref="resultsRef"
      class="catalog__results"
      tabindex="-1"
      data-testid="catalog-results-count"
      aria-live="polite"
    >
      <template v-if="catalog.status.value === 'ready'">{{ showingText }}</template>
    </p>

    <p
      v-if="catalog.refreshing.value"
      class="catalog__refreshing"
      data-testid="catalog-refreshing"
      aria-live="polite"
    >
      {{ copy.catalog.refreshing }}
    </p>
    <AddToCartFeedback
      v-if="catalog.status.value === 'ready'"
      class="catalog__feedback"
      :message="addFeedback.feedback.value.message"
      :variant="addFeedback.feedback.value.variant"
      :nonce="addFeedback.feedback.value.nonce"
      :locale="locale"
      test-id="catalog-add-feedback"
      view-cart-test-id="catalog-view-cart"
      checkout-test-id="catalog-checkout"
    />

    <!-- Refreshing keeps the grid at full contrast: fading clickable
         cards with opacity would drop text below WCAG AA. The
         aria-busy state and the refreshing note carry the state. -->
    <section
      class="catalog__body"
      :aria-busy="catalog.status.value === 'loading' || catalog.refreshing.value"
    >
      <CatalogSkeleton v-if="catalog.status.value === 'loading'" :label="copy.catalog.loading" />

      <div
        v-else-if="catalog.status.value === 'error'"
        class="catalog__error"
        data-testid="catalog-error"
      >
        <FormAlert variant="danger" :title="copy.catalog.errorTitle" test-id="catalog-error-alert">
          {{ copy.catalog.errorText }}
        </FormAlert>
        <BaseButton test-id="catalog-retry" @click="catalog.retry">
          {{ copy.catalog.retry }}
        </BaseButton>
      </div>

      <template v-else>
        <ul v-if="visibleProducts.length" class="catalog__grid" data-testid="catalog-grid">
          <li v-for="product in visibleProducts" :key="product.id">
            <ProductCard
              :product="product"
              :locale="locale"
              :adding="addFeedback.isAdding(product.id)"
              @add-to-cart="onAddToCart"
            />
          </li>
        </ul>
        <EmptyState
          v-else-if="catalog.activeFilters.value"
          :title="copy.catalog.emptyTitle"
          :description="copy.catalog.emptyText"
          :action-label="copy.catalog.clearFilters"
          test-id="catalog-empty"
          action-test-id="catalog-empty-clear"
          @action="onClearFilters"
        />
        <EmptyState
          v-else
          :title="copy.catalog.emptyCatalogTitle"
          :description="copy.catalog.emptyCatalogText"
          test-id="catalog-empty"
        />

        <BasePagination
          v-if="catalog.meta.value.totalPages > 1"
          class="catalog__pagination"
          :page="catalog.meta.value.page"
          :total-pages="catalog.meta.value.totalPages"
          :locale="locale"
          @change="onPageChange"
        />
      </template>
    </section>
  </div>
</template>

<style scoped>
.catalog {
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
}
.catalog__intro h1 {
  margin: 0 0 var(--space-2);
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.catalog__intro h1:focus {
  outline: none;
}
.catalog__intro p {
  margin: 0 0 var(--space-6);
  max-width: 42rem;
  color: var(--color-text-muted);
}
.catalog__demo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-4);
}
.catalog__demo > :first-child {
  flex: 1 1 24rem;
}
.catalog__results {
  margin: var(--space-6) 0 var(--space-4);
  min-height: calc(var(--text-sm) * var(--leading-body));
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}
.catalog__results:focus {
  outline: none;
}
.catalog__refreshing {
  margin: 0 0 var(--space-3);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}
.catalog__feedback {
  margin-bottom: var(--space-4);
}
.catalog__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
.catalog__grid > li {
  display: grid;
}
.catalog__error {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.catalog__pagination {
  margin-top: var(--space-8);
}
@media (max-width: 40rem) {
  .catalog__intro h1 {
    font-size: var(--text-3xl);
  }
}
</style>
