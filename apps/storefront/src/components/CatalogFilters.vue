<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import {
  CATEGORIES,
  formatPriceInput,
  parsePriceInput,
  type CatalogSort,
  type Category,
} from "../catalog/catalogQuery";
import { categoryLabels } from "../catalog/demoCatalog";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import BaseInput from "./BaseInput.vue";
import BaseSelect from "./BaseSelect.vue";

/**
 * Catalog filter bar: search (debounced by the parent, also submittable),
 * category and sort selects (apply immediately), and a price range that
 * applies on submit so half-typed prices never filter the grid. Price
 * validation errors sit next to the field; an inverted range errors on
 * the minimum field and nothing is emitted.
 */
const props = defineProps<{
  locale: Locale;
  search: string;
  category: Category | undefined;
  sort: CatalogSort;
  minPriceCents: number | undefined;
  maxPriceCents: number | undefined;
  showClear: boolean;
}>();
const emit = defineEmits<{
  "search-input": [value: string];
  "category-change": [category: Category | undefined];
  "sort-change": [sort: CatalogSort];
  // One event for the whole form submit, so search and price land in a
  // single URL navigation instead of racing each other.
  apply: [search: string, minPriceCents: number | undefined, maxPriceCents: number | undefined];
  clear: [];
}>();

const copy = computed(() => messages[props.locale].catalog);

const categoryOptions = computed(() => [
  { value: "all", label: copy.value.allCategories },
  ...CATEGORIES.map((category) => ({
    value: category,
    label: categoryLabels[category][props.locale],
  })),
]);
const sortOptions = computed(() => [
  { value: "relevance", label: copy.value.sortRelevance },
  { value: "name-asc", label: copy.value.sortNameAsc },
  { value: "name-desc", label: copy.value.sortNameDesc },
  { value: "price-asc", label: copy.value.sortPriceAsc },
  { value: "price-desc", label: copy.value.sortPriceDesc },
  { value: "rating-desc", label: copy.value.sortRatingDesc },
]);

const expanded = ref(false);
const searchRef = ref<{ focus: () => void } | null>(null);
const categoryRef = ref<{ focus: () => void } | null>(null);
const minPriceRef = ref<{ focus: () => void } | null>(null);
const maxPriceRef = ref<{ focus: () => void } | null>(null);

const activeCount = computed(
  () =>
    (props.search.trim() ? 1 : 0) +
    (props.category ? 1 : 0) +
    (props.minPriceCents !== undefined || props.maxPriceCents !== undefined ? 1 : 0),
);
const chips = computed(() => {
  const list: { key: string; label: string; testId: string }[] = [];
  if (props.search.trim()) {
    list.push({
      key: "search",
      label: copy.value.searchChip(props.search.trim()),
      testId: "catalog-chip-search",
    });
  }
  if (props.category) {
    list.push({
      key: "category",
      label: copy.value.categoryChip(categoryLabels[props.category][props.locale]),
      testId: "catalog-chip-category",
    });
  }
  if (props.minPriceCents !== undefined || props.maxPriceCents !== undefined) {
    const min = props.minPriceCents !== undefined ? formatPriceInput(props.minPriceCents) : "…";
    const max = props.maxPriceCents !== undefined ? formatPriceInput(props.maxPriceCents) : "…";
    list.push({
      key: "price",
      label: copy.value.priceChip(`${min}–${max}`),
      testId: "catalog-chip-price",
    });
  }
  return list;
});

async function removeChip(key: string): Promise<void> {
  // Focus target lives in the panel; make sure it is visible (mobile).
  expanded.value = true;
  if (key === "search") emit("search-input", "");
  else if (key === "category") emit("category-change", undefined);
  else emit("apply", props.search, undefined, undefined);
  // The chip unmounts; land focus on the control it belonged to.
  await nextTick();
  if (key === "search") searchRef.value?.focus();
  else if (key === "category") categoryRef.value?.focus();
  else minPriceRef.value?.focus();
}

const minPriceInput = ref(formatPriceInput(props.minPriceCents));
const maxPriceInput = ref(formatPriceInput(props.maxPriceCents));
const minPriceError = ref<string | undefined>(undefined);
const maxPriceError = ref<string | undefined>(undefined);

// Keep the price fields in sync when the URL state changes from outside
// (clear filters, back button, shared link), without clobbering typing
// that already represents the same value.
watch(
  () => props.minPriceCents,
  (cents) => {
    const parsed = parsePriceInput(minPriceInput.value);
    if ("error" in parsed || parsed.cents !== cents) {
      minPriceInput.value = formatPriceInput(cents);
      minPriceError.value = undefined;
    }
  },
);
watch(
  () => props.maxPriceCents,
  (cents) => {
    const parsed = parsePriceInput(maxPriceInput.value);
    if ("error" in parsed || parsed.cents !== cents) {
      maxPriceInput.value = formatPriceInput(cents);
      maxPriceError.value = undefined;
    }
  },
);

watch(minPriceInput, () => (minPriceError.value = undefined));
watch(maxPriceInput, () => (maxPriceError.value = undefined));

function onSubmit(): void {
  const min = parsePriceInput(minPriceInput.value);
  const max = parsePriceInput(maxPriceInput.value);
  minPriceError.value = "error" in min ? copy.value.priceInvalid : undefined;
  maxPriceError.value = "error" in max ? copy.value.priceInvalid : undefined;
  if ("error" in min || "error" in max) {
    // Focus the first invalid price field instead of leaving the
    // error to be discovered by scanning.
    if ("error" in min) minPriceRef.value?.focus();
    else maxPriceRef.value?.focus();
    return;
  }
  if (min.cents !== undefined && max.cents !== undefined && min.cents > max.cents) {
    minPriceError.value = copy.value.priceRangeInvalid;
    minPriceRef.value?.focus();
    return;
  }
  emit("apply", props.search, min.cents, max.cents);
}
</script>

<template>
  <form
    class="catalog-filters"
    :aria-label="copy.filtersLabel"
    data-testid="catalog-filters"
    @submit.prevent="onSubmit"
  >
    <button
      type="button"
      class="catalog-filters__toggle"
      :aria-expanded="expanded"
      aria-controls="catalog-filters-panel"
      data-testid="catalog-filters-toggle"
      @click="expanded = !expanded"
    >
      {{ copy.filtersToggle(activeCount) }}
    </button>
    <ul v-if="chips.length" class="catalog-filters__chips" :aria-label="copy.activeFiltersLabel">
      <li v-for="chip in chips" :key="chip.key">
        <button
          type="button"
          class="catalog-filters__chip"
          :aria-label="copy.removeFilter(chip.label)"
          :data-testid="chip.testId"
          @click="removeChip(chip.key)"
        >
          {{ chip.label }} <span aria-hidden="true">×</span>
        </button>
      </li>
    </ul>
    <div
      id="catalog-filters-panel"
      class="catalog-filters__panel"
      :class="{ 'catalog-filters__panel--collapsed': !expanded }"
    >
      <div class="catalog-filters__search">
        <BaseInput
          ref="searchRef"
          :model-value="search"
          :label="copy.searchLabel"
          type="search"
          name="search"
          :placeholder="copy.searchPlaceholder"
          test-id="catalog-search"
          @update:model-value="emit('search-input', $event)"
        />
        <BaseButton type="submit" test-id="catalog-search-submit">
          {{ copy.searchSubmit }}
        </BaseButton>
      </div>

      <div class="catalog-filters__row">
        <BaseSelect
          ref="categoryRef"
          :model-value="category ?? 'all'"
          :label="copy.categoryLabel"
          :options="categoryOptions"
          name="category"
          test-id="catalog-category"
          @update:model-value="
            emit('category-change', $event === 'all' ? undefined : ($event as Category))
          "
        />
        <BaseSelect
          :model-value="sort"
          :label="copy.sortLabel"
          :options="sortOptions"
          name="sort"
          test-id="catalog-sort"
          @update:model-value="emit('sort-change', $event as CatalogSort)"
        />
        <BaseInput
          ref="minPriceRef"
          v-model="minPriceInput"
          :label="copy.minPriceLabel"
          name="minPrice"
          input-mode="decimal"
          :placeholder="copy.pricePlaceholder"
          :error="minPriceError"
          test-id="catalog-min-price"
        />
        <BaseInput
          ref="maxPriceRef"
          v-model="maxPriceInput"
          :label="copy.maxPriceLabel"
          name="maxPrice"
          input-mode="decimal"
          :placeholder="copy.pricePlaceholder"
          :error="maxPriceError"
          test-id="catalog-max-price"
        />
        <div class="catalog-filters__apply">
          <BaseButton type="submit" variant="secondary" test-id="catalog-apply-filters">
            {{ copy.applyFilters }}
          </BaseButton>
        </div>
        <div v-if="showClear" class="catalog-filters__clear">
          <BaseButton variant="ghost" test-id="catalog-clear-filters" @click="emit('clear')">
            {{ copy.clearFilters }}
          </BaseButton>
        </div>
      </div>
    </div>
  </form>
</template>

<style scoped>
.catalog-filters {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.catalog-filters__toggle {
  display: none;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  justify-self: start;
}
.catalog-filters__toggle:hover {
  background: var(--color-surface-elevated);
}
.catalog-filters__toggle:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.catalog-filters__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}
.catalog-filters__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  background: var(--color-surface-elevated);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.catalog-filters__chip:hover {
  background: var(--color-surface);
}
.catalog-filters__chip:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.catalog-filters__panel {
  display: grid;
  gap: var(--space-4);
}
.catalog-filters__apply {
  display: flex;
  align-items: end;
  min-height: var(--touch-target-min);
  padding-top: calc(var(--text-sm) * var(--leading-body) + var(--space-2));
}
.catalog-filters__search {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: var(--space-3);
}
.catalog-filters__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  align-items: start;
  gap: var(--space-4);
}
.catalog-filters__clear {
  display: flex;
  align-items: end;
  min-height: var(--touch-target-min);
  /* Align with the fields, below their labels. */
  padding-top: calc(var(--text-sm) * var(--leading-body) + var(--space-2));
}
@media (max-width: 40rem) {
  .catalog-filters__toggle {
    display: inline-flex;
  }
  .catalog-filters__panel--collapsed {
    display: none;
  }
  .catalog-filters__search {
    grid-template-columns: 1fr;
  }
}
</style>
