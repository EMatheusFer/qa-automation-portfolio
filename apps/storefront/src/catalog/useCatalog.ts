import { computed, nextTick, onScopeDispose, ref, watch, type ComputedRef, type Ref } from "vue";
import type { Router } from "vue-router";
import type { Locale } from "../i18n/messages";
import {
  catalogApi,
  type CatalogApi,
  type CatalogPageMeta,
  type CatalogProduct,
} from "./catalogApi";
import {
  DEFAULT_CATALOG_PARAMS,
  hasActiveFilters,
  isDefaultParams,
  parseCatalogQuery,
  toRouteQuery,
  type CatalogParams,
  type CatalogSort,
  type Category,
} from "./catalogQuery";
import { loadCatalogPage, type CatalogSource } from "./demoCatalog";

/**
 * Catalog page state, driven by the URL.
 *
 * The route query is the source of truth: controls navigate (push, or
 * replace while typing in the search box so history is not spammed),
 * and a watcher on the query loads the matching page. That makes every
 * catalog state shareable, bookmarkable and directly testable by URL,
 * and back/forward navigation restores the exact previous state.
 *
 * Loading keeps the previous grid visible (`refreshing`) instead of
 * flashing a skeleton on every keystroke; the skeleton is only for the
 * first load. Stale responses are dropped by sequence number, so a
 * slow earlier request can never overwrite a newer state. A page past
 * the end (stale bookmark after filters narrowed the catalog) is
 * clamped to the last page with a replace navigation.
 *
 * A pending search debounce is the weakest navigation intent: changing
 * category/sort/page through the controls keeps the typed search (the
 * debounce then lands on top of the new state), but an external
 * navigation — back/forward, a link — cancels it and wins, so a stale
 * timer can never replace the entry the user just returned to and
 * destroy the forward history.
 */

export type CatalogStatus = "loading" | "ready" | "error";

export interface UseCatalogPageOptions {
  router: Router;
  locale: Ref<Locale>;
  api?: CatalogApi;
  /** Search debounce; injectable so tests use fake timers, never sleeps. */
  debounceMs?: number;
}

export interface CatalogPageState {
  status: Ref<CatalogStatus>;
  refreshing: Ref<boolean>;
  products: Ref<CatalogProduct[]>;
  meta: Ref<CatalogPageMeta>;
  source: Ref<CatalogSource>;
  params: ComputedRef<CatalogParams>;
  searchInput: Ref<string>;
  activeFilters: ComputedRef<boolean>;
  isDefault: ComputedRef<boolean>;
  onSearchInput: (value: string) => void;
  /** Search + price range in one navigation (the filter form submit). */
  applySearchAndPrice: (
    search: string,
    minPriceCents: number | undefined,
    maxPriceCents: number | undefined,
  ) => Promise<void>;
  setCategory: (category: Category | undefined) => Promise<void>;
  setSort: (sort: CatalogSort) => Promise<void>;
  setPriceRange: (
    minPriceCents: number | undefined,
    maxPriceCents: number | undefined,
  ) => Promise<void>;
  goToPage: (page: number) => Promise<void>;
  clearFilters: () => Promise<void>;
  retry: () => Promise<void>;
  /** Name sorting depends on locale; other sorts render from bilingual data. */
  refreshForLocale: () => void;
}

const SEARCH_DEBOUNCE_MS = 300;

export function useCatalogPage(options: UseCatalogPageOptions): CatalogPageState {
  const { router, locale } = options;
  const api = options.api ?? catalogApi;
  const debounceMs = options.debounceMs ?? SEARCH_DEBOUNCE_MS;

  const status = ref<CatalogStatus>("loading");
  const refreshing = ref(false);
  const products = ref<CatalogProduct[]>([]);
  const meta = ref<CatalogPageMeta>({ page: 1, pageSize: 8, total: 0, totalPages: 1 });
  const source = ref<CatalogSource>("api");
  const params = computed(() => parseCatalogQuery(router.currentRoute.value.query));
  const searchInput = ref(params.value.search);
  const activeFilters = computed(() => hasActiveFilters(params.value));
  const isDefault = computed(() => isDefaultParams(params.value));

  let loadSequence = 0;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  async function load(): Promise<void> {
    const sequence = ++loadSequence;
    const current = params.value;
    if (status.value === "ready") refreshing.value = true;
    else status.value = "loading";
    try {
      const result = await loadCatalogPage(api, current, locale.value);
      if (sequence !== loadSequence) return; // A newer navigation won.
      products.value = result.page.products;
      meta.value = result.page.meta;
      source.value = result.source;
      status.value = "ready";
      // Clamp a page past the end, including an empty result
      // (total = 0, totalPages = 1): ?search=inexistente&page=5 must not
      // keep page=5 in the shared URL.
      const lastPage = Math.max(1, result.page.meta.totalPages);
      if (current.page > lastPage) {
        await navigate({ ...current, page: lastPage }, "replace");
      }
    } catch {
      if (sequence !== loadSequence) return;
      status.value = "error";
    } finally {
      if (sequence === loadSequence) refreshing.value = false;
    }
  }

  function sameQuery(
    a: Record<string, string>,
    b: typeof router.currentRoute.value.query,
  ): boolean {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
      const other = b[key];
      if (a[key] !== (Array.isArray(other) ? other[0] : (other ?? undefined))) return false;
    }
    return true;
  }

  // Markers for navigations this composable starts, keyed by the exact
  // target query. The route watcher consumes the marker to tell its own
  // navigations (controls, clamp) apart from external ones
  // (back/forward, links): only the latter cancel a pending debounce.
  const internalNavigations = new Set<{ signature: string }>();

  function querySignature(
    path: string,
    query: Record<string, string | (string | null)[] | null | undefined>,
  ): string {
    const entries = Object.entries(query)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, Array.isArray(value) ? value.join("\0") : value] as const)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return JSON.stringify([path, entries]);
  }

  async function navigate(next: CatalogParams, mode: "push" | "replace"): Promise<void> {
    const query = toRouteQuery(next);
    if (sameQuery(query, router.currentRoute.value.query)) return;
    const marker = { signature: querySignature(router.currentRoute.value.path, query) };
    internalNavigations.add(marker);
    try {
      await router[mode]({ path: router.currentRoute.value.path, query }).catch(() => undefined);
    } finally {
      // The watcher normally consumes the marker; if the navigation was
      // aborted or superseded before it could, drop the stale marker
      // after the watcher flush so a later external navigation to the
      // same query is not mistaken for an internal one.
      void nextTick(() => internalNavigations.delete(marker));
    }
  }

  function cancelDebounce(): void {
    if (debounceTimer !== undefined) {
      clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
  }

  function onSearchInput(value: string): void {
    searchInput.value = value;
    cancelDebounce();
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      void navigate({ ...params.value, search: value.trim(), page: 1 }, "replace");
    }, debounceMs);
  }

  function applySearchAndPrice(
    search: string,
    minPriceCents: number | undefined,
    maxPriceCents: number | undefined,
  ): Promise<void> {
    cancelDebounce();
    searchInput.value = search;
    return navigate(
      { ...params.value, search: search.trim(), minPriceCents, maxPriceCents, page: 1 },
      "push",
    );
  }

  // The URL drives loading. Internal navigations (the controls, the
  // page clamp) leave the search box and any pending debounce alone, so
  // a typed-but-not-yet-applied search survives a category/sort change
  // and lands on top of it. External navigation (back/forward, a link)
  // wins outright: it cancels the pending debounce — a stale timer must
  // never replace the entry the user returned to and destroy the
  // forward history — and resyncs the search box from the URL.
  watch(
    () => router.currentRoute.value.query,
    (query) => {
      const signature = querySignature(router.currentRoute.value.path, query);
      const marker = [...internalNavigations].find((entry) => entry.signature === signature);
      if (marker) {
        internalNavigations.delete(marker);
      } else {
        internalNavigations.clear();
        cancelDebounce();
        if (searchInput.value.trim() !== params.value.search) {
          searchInput.value = params.value.search;
        }
      }
      void load();
    },
    { immediate: true },
  );

  onScopeDispose(cancelDebounce);

  return {
    status,
    refreshing,
    products,
    meta,
    source,
    params,
    searchInput,
    activeFilters,
    isDefault,
    onSearchInput,
    applySearchAndPrice,
    setCategory: (category) => navigate({ ...params.value, category, page: 1 }, "push"),
    setSort: (sort) => navigate({ ...params.value, sort, page: 1 }, "push"),
    setPriceRange: (minPriceCents, maxPriceCents) =>
      navigate({ ...params.value, minPriceCents, maxPriceCents, page: 1 }, "push"),
    goToPage: (page) =>
      page === params.value.page ? Promise.resolve() : navigate({ ...params.value, page }, "push"),
    clearFilters: () => {
      cancelDebounce();
      searchInput.value = "";
      return navigate({ ...DEFAULT_CATALOG_PARAMS }, "push");
    },
    retry: () => load(),
    refreshForLocale: () => {
      if (params.value.sort === "name-asc" || params.value.sort === "name-desc") void load();
    },
  };
}
