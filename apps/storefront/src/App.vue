<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import BaseInput from "./components/BaseInput.vue";
import ProductCard, { type ProductCardProduct } from "./components/ProductCard.vue";
import ThemeToggle from "./components/ThemeToggle.vue";
import { useTheme } from "./composables/useTheme";
import {
  categoryLabels,
  loadProducts,
  productMatchesSearch,
  type CatalogProduct,
  type CatalogSource,
  type Locale,
} from "./data/products";

const LOCALE_STORAGE_KEY = "qa-store-locale";

function storedLocale(): Locale {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === "pt-BR" ? "pt-BR" : "en";
  } catch {
    return "en";
  }
}

const locale = ref<Locale>(storedLocale());
const search = ref("");
const { theme, toggleTheme } = useTheme();
const cartCount = ref(0);
const catalog = ref<CatalogProduct[]>([]);
const catalogSource = ref<CatalogSource | "loading">("loading");

const copy = computed(() =>
  locale.value === "pt-BR"
    ? {
        tagline: "Loja de demonstração para automação de testes",
        heading: "Produtos em destaque",
        intro:
          "Vitrine simples para provar o design system monocromático, nos temas claro e escuro.",
        searchLabel: "Buscar produtos",
        searchPlaceholder: "Buscar por nome ou categoria",
        results: (count: number) => `${count} produto(s)`,
        empty: "Nenhum produto encontrado.",
        cart: "Carrinho",
        language: "Idioma",
        loading: "Carregando produtos…",
        sourceApi: "Catálogo carregado da API",
        sourceDemo: "API indisponível: exibindo catálogo de demonstração",
        footerNote: "Portfólio de automação de QA",
      }
    : {
        tagline: "Demo store for test automation",
        heading: "Featured products",
        intro: "A simple showcase proving the monochrome design system in light and dark themes.",
        searchLabel: "Search products",
        searchPlaceholder: "Search by name or category",
        results: (count: number) => `${count} product(s)`,
        empty: "No products found.",
        cart: "Cart",
        language: "Language",
        loading: "Loading products…",
        sourceApi: "Catalog loaded from the API",
        sourceDemo: "API unavailable: showing the demo catalog",
        footerNote: "QA Automation Portfolio",
      },
);

const visibleProducts = computed<ProductCardProduct[]>(() =>
  catalog.value
    .filter((product) => productMatchesSearch(product, search.value))
    .map((product) => ({
      id: product.id,
      name: product.name[locale.value],
      description: product.description[locale.value],
      category: categoryLabels[product.category][locale.value],
      priceCents: product.priceCents,
      currency: product.currency,
      stock: product.stock,
      rating: product.rating,
    })),
);

const sourceLabel = computed(() => {
  if (catalogSource.value === "loading") return copy.value.loading;
  return catalogSource.value === "api" ? copy.value.sourceApi : copy.value.sourceDemo;
});

function addToCart() {
  cartCount.value += 1;
}

// Keep the document language, title and persisted choice in sync with the UI.
watch(
  locale,
  (next) => {
    document.documentElement.lang = next;
    document.title =
      next === "pt-BR" ? "QA Store — E-commerce testável" : "QA Store — Testable E-commerce";
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the locale still applies.
    }
  },
  { immediate: true },
);

onMounted(async () => {
  const result = await loadProducts();
  catalog.value = result.products;
  catalogSource.value = result.source;
});
</script>

<template>
  <div class="app">
    <header class="app__header">
      <div>
        <p class="app__brand" data-testid="store-brand">QA STORE</p>
        <p class="app__tagline">{{ copy.tagline }}</p>
      </div>
      <div class="app__actions">
        <div class="app__locale" role="group" :aria-label="copy.language">
          <button
            type="button"
            :aria-pressed="locale === 'en'"
            aria-label="EN — English"
            data-testid="locale-en"
            @click="locale = 'en'"
          >
            EN
          </button>
          <button
            type="button"
            :aria-pressed="locale === 'pt-BR'"
            aria-label="PT — Português"
            data-testid="locale-pt"
            @click="locale = 'pt-BR'"
          >
            PT
          </button>
        </div>
        <span class="app__cart" data-testid="cart-count">{{ copy.cart }}: {{ cartCount }}</span>
        <ThemeToggle :theme="theme" :locale="locale" @toggle="toggleTheme" />
      </div>
    </header>

    <main class="app__main">
      <section class="app__intro">
        <h1>{{ copy.heading }}</h1>
        <p>{{ copy.intro }}</p>
      </section>

      <div class="app__toolbar">
        <BaseInput
          v-model="search"
          :label="copy.searchLabel"
          type="search"
          :placeholder="copy.searchPlaceholder"
          test-id="product-search"
        />
        <div class="app__meta">
          <p class="app__results" data-testid="results-count" aria-live="polite">
            {{ copy.results(visibleProducts.length) }}
          </p>
          <p class="app__source" data-testid="catalog-source" :data-source="catalogSource">
            {{ sourceLabel }}
          </p>
        </div>
      </div>

      <section v-if="visibleProducts.length" class="app__grid" data-testid="product-grid">
        <ProductCard
          v-for="product in visibleProducts"
          :key="product.id"
          :product="product"
          :locale="locale"
          @add-to-cart="addToCart"
        />
      </section>
      <p v-else-if="catalogSource !== 'loading'" class="app__empty" data-testid="empty-state">
        {{ copy.empty }}
      </p>
    </main>

    <footer class="app__footer">
      <span>{{ copy.footerNote }}</span>
      <span>Cypress · Playwright · Vue 3 · Node</span>
    </footer>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.app__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4) max(var(--space-4), calc((100vw - var(--container-max)) / 2));
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.app__brand {
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 700;
  letter-spacing: 0.06em;
}
.app__tagline {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.app__actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}
.app__locale {
  display: inline-flex;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.app__locale button {
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border: 0;
  background: var(--color-surface);
  color: var(--color-text-muted);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.app__locale button[aria-pressed="true"] {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.app__cart {
  font-size: var(--text-sm);
  font-weight: 600;
}
.app__main {
  flex: 1;
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
}
.app__intro h1 {
  margin: 0 0 var(--space-2);
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.app__intro p {
  margin: 0;
  max-width: 42rem;
  color: var(--color-text-muted);
}
.app__toolbar {
  display: grid;
  grid-template-columns: minmax(16rem, 26rem) auto;
  align-items: end;
  justify-content: space-between;
  gap: var(--space-4);
  margin: var(--space-8) 0 var(--space-6);
}
.app__meta {
  display: grid;
  gap: var(--space-1);
  justify-items: end;
}
.app__results {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.app__source {
  margin: 0;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
.app__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: var(--space-4);
}
.app__empty {
  padding: var(--space-12) var(--space-4);
  text-align: center;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
  color: var(--color-text-muted);
  background: var(--color-surface);
}
.app__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-4) max(var(--space-4), calc((100vw - var(--container-max)) / 2));
  border-top: 1px solid var(--color-border);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
  background: var(--color-surface);
}
@media (max-width: 40rem) {
  .app__toolbar {
    grid-template-columns: 1fr;
  }
  .app__intro h1 {
    font-size: var(--text-3xl);
  }
}
</style>
