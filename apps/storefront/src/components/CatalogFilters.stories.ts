import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { CatalogSort, Category } from "../catalog/catalogQuery";
import CatalogFilters from "./CatalogFilters.vue";

const meta = {
  title: "Components/CatalogFilters",
  component: CatalogFilters,
  tags: ["autodocs"],
  args: {
    locale: "en",
    search: "",
    category: undefined,
    sort: "relevance",
    minPriceCents: undefined,
    maxPriceCents: undefined,
    showClear: false,
  },
  render: (args) => ({
    components: { CatalogFilters },
    setup: () => {
      const search = ref(String(args.search ?? ""));
      const category = ref<Category | undefined>(args.category as Category | undefined);
      const sort = ref<CatalogSort>((args.sort as CatalogSort) ?? "relevance");
      const minPriceCents = ref<number | undefined>(args.minPriceCents as number | undefined);
      const maxPriceCents = ref<number | undefined>(args.maxPriceCents as number | undefined);
      return { args, search, category, sort, minPriceCents, maxPriceCents };
    },
    template: `
      <CatalogFilters
        v-bind="args"
        :search="search"
        :category="category"
        :sort="sort"
        :min-price-cents="minPriceCents"
        :max-price-cents="maxPriceCents"
        @search-input="search = $event"
        @category-change="category = $event"
        @sort-change="sort = $event"
        @apply="(value, min, max) => { search = value; minPriceCents = min; maxPriceCents = max; }"
        @clear="() => { search = ''; category = undefined; sort = 'relevance'; minPriceCents = undefined; maxPriceCents = undefined; }"
      />`,
  }),
} satisfies Meta<typeof CatalogFilters>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const ActiveFilters: Story = {
  args: {
    search: "luminaria",
    category: "home",
    sort: "price-asc",
    minPriceCents: 5000,
    maxPriceCents: 10000,
    showClear: true,
  },
};
export const Portuguese: Story = {
  args: { locale: "pt-BR", search: "óculos", category: "wearables", showClear: true },
};
export const Mobile: Story = {
  args: { search: "headphones", showClear: true },
  globals: { viewport: { value: "mobile" } },
};
export const MobileCollapsedWithChips: Story = {
  args: { search: "lamp", category: "home", minPriceCents: 5000, showClear: true },
  globals: { viewport: { value: "mobile" } },
};
