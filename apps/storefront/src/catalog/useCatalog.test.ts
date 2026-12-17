import { effectScope, nextTick, ref, type EffectScope } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "../i18n/messages";
import { CatalogApiError, type CatalogApi, type CatalogPage } from "./catalogApi";
import type { CatalogParams } from "./catalogQuery";
import { demoProducts, queryDemoCatalog } from "./demoCatalog";
import { useCatalogPage, type CatalogPageState } from "./useCatalog";

/**
 * Integration tests for the catalog page state: a real (memory) router
 * drives the composable, and a fake API answers with the demo query
 * rules. No DOM and no fixed waits — debounce uses fake timers and
 * async loads are awaited through their promises/nextTick.
 */

let scope: EffectScope | undefined;

afterEach(() => {
  scope?.stop();
  scope = undefined;
  vi.useRealTimers();
});

async function setup(
  api: CatalogApi,
  initialPath = "/catalog",
): Promise<{ router: Router; catalog: CatalogPageState; locale: ReturnType<typeof ref<Locale>> }> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/catalog", component: { template: "<div />" } }],
  });
  await router.push(initialPath);
  await router.isReady();
  const locale = ref<Locale>("en");
  scope = effectScope();
  const catalog = scope.run(() => useCatalogPage({ router, locale, api }))!;
  return { router, catalog, locale };
}

/** Fake API with the same rules as the real one (via the demo query). */
function fakeApi(): CatalogApi & { calls: CatalogParams[] } {
  const calls: CatalogParams[] = [];
  return {
    calls,
    async list(params, locale) {
      calls.push({ ...params });
      return queryDemoCatalog(params, locale);
    },
    async get(idOrSlug) {
      const product = demoProducts.find((c) => c.slug === idOrSlug || c.id === idOrSlug);
      if (!product) throw new CatalogApiError(404, "PRODUCT_NOT_FOUND", "no");
      return product;
    },
  };
}

async function settle(): Promise<void> {
  // Drain watcher + navigation + load microtasks (no timers involved).
  for (let index = 0; index < 10; index += 1) await nextTick();
}

/**
 * Back/forward return no promise and their guard chain outlasts a fixed
 * number of ticks, so wait for the route condition itself, then settle.
 */
async function waitForQuery(router: Router, query: Record<string, string>): Promise<void> {
  for (let index = 0; index < 100; index += 1) {
    if (JSON.stringify(router.currentRoute.value.query) === JSON.stringify(query)) {
      await settle();
      return;
    }
    await nextTick();
  }
  expect(router.currentRoute.value.query).toEqual(query);
}

describe("useCatalogPage", () => {
  it("loads the first page and reflects state in the URL", async () => {
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();

    expect(catalog.status.value).toBe("ready");
    expect(catalog.products.value).toHaveLength(8);
    expect(catalog.meta.value).toMatchObject({ total: 24, totalPages: 3, page: 1 });
    expect(catalog.source.value).toBe("api");

    await catalog.setCategory("audio");
    await settle();
    expect(router.currentRoute.value.query).toEqual({ category: "audio" });
    expect(catalog.meta.value.total).toBe(6);
    expect(catalog.products.value.every((product) => product.category === "audio")).toBe(true);

    await catalog.goToPage(1);
    await catalog.setSort("price-asc");
    await settle();
    expect(router.currentRoute.value.query).toEqual({ category: "audio", sort: "price-asc" });
    expect(catalog.products.value[0]?.slug).toBe("trail-waterproof-speaker");
  });

  it("opens directly from a shared URL with search, price and page", async () => {
    const api = fakeApi();
    const { catalog } = await setup(api, "/catalog?search=oculos&sort=name-asc&page=1");
    await settle();
    expect(catalog.searchInput.value).toBe("oculos");
    expect(catalog.meta.value.total).toBe(2);
    expect(api.calls[0]).toMatchObject({ search: "oculos", sort: "name-asc", page: 1 });
  });

  it("debounces search typing into a replace navigation and resets the page", async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    const { router, catalog } = await setup(api, "/catalog?page=3");
    await settle();
    expect(catalog.meta.value.page).toBe(3);

    catalog.onSearchInput("lumi");
    catalog.onSearchInput("luminaria");
    // Nothing navigates until the debounce window passes.
    expect(router.currentRoute.value.query.page).toBe("3");
    await vi.advanceTimersByTimeAsync(300);
    await settle();

    expect(router.currentRoute.value.query).toEqual({ search: "luminaria" });
    expect(catalog.meta.value).toMatchObject({ total: 1, page: 1 });
    expect(catalog.products.value[0]?.slug).toBe("halo-desk-lamp");
  });

  it("restores the exact state on back and forward navigation", async () => {
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();
    await catalog.setCategory("audio");
    await settle();
    expect(catalog.meta.value.total).toBe(6);

    router.back();
    await waitForQuery(router, {});
    expect(catalog.meta.value.total).toBe(24);
    expect(catalog.searchInput.value).toBe("");

    router.forward();
    await waitForQuery(router, { category: "audio" });
    expect(router.currentRoute.value.query).toEqual({ category: "audio" });
    expect(catalog.meta.value.total).toBe(6);
    expect(catalog.products.value.every((product) => product.category === "audio")).toBe(true);
  });

  it("lets back win over a pending search debounce and keeps forward history", async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();
    await catalog.setCategory("audio");
    await settle();

    // Type a search, then go back before the debounce fires: the timer
    // must not replace the entry we returned to.
    catalog.onSearchInput("luminaria");
    router.back();
    await waitForQuery(router, {});
    expect(catalog.searchInput.value).toBe("");

    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(router.currentRoute.value.query).toEqual({});
    expect(catalog.meta.value.total).toBe(24);

    // Forward history survived: the category entry is still there.
    router.forward();
    await waitForQuery(router, { category: "audio" });
    expect(catalog.meta.value.total).toBe(6);
  });

  it("lets forward win over a pending search debounce and keeps back history", async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();
    await catalog.setCategory("audio");
    await settle();
    router.back();
    await waitForQuery(router, {});

    catalog.onSearchInput("luminaria");
    router.forward();
    await waitForQuery(router, { category: "audio" });
    expect(catalog.searchInput.value).toBe("");

    await vi.advanceTimersByTimeAsync(1000);
    await settle();
    expect(router.currentRoute.value.query).toEqual({ category: "audio" });
    expect(catalog.meta.value.total).toBe(6);

    router.back();
    await waitForQuery(router, {});
    expect(catalog.meta.value.total).toBe(24);
  });

  it("keeps a typed search when the category changes before the debounce fires", async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();

    catalog.onSearchInput("luminaria");
    await catalog.setCategory("home");
    await settle();
    // The control navigation must not clobber the typed search.
    expect(catalog.searchInput.value).toBe("luminaria");

    await vi.advanceTimersByTimeAsync(300);
    await settle();
    expect(router.currentRoute.value.query).toEqual({ search: "luminaria", category: "home" });
    expect(catalog.meta.value).toMatchObject({ total: 1, page: 1 });
    expect(catalog.products.value[0]?.slug).toBe("halo-desk-lamp");
  });

  it("keeps a typed search when the sort changes before the debounce fires", async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();

    catalog.onSearchInput("oculos");
    await catalog.setSort("name-asc");
    await settle();
    expect(catalog.searchInput.value).toBe("oculos");

    await vi.advanceTimersByTimeAsync(300);
    await settle();
    expect(router.currentRoute.value.query).toEqual({ search: "oculos", sort: "name-asc" });
    expect(catalog.meta.value.total).toBe(2);
  });

  it("applies price range and clears back to the plain catalog URL", async () => {
    const api = fakeApi();
    const { router, catalog } = await setup(api);
    await settle();

    await catalog.setPriceRange(5000, 10000);
    await settle();
    expect(router.currentRoute.value.query).toEqual({ minPrice: "50", maxPrice: "100" });
    expect(catalog.activeFilters.value).toBe(true);
    expect(
      catalog.products.value.every(
        (product) => product.priceCents >= 5000 && product.priceCents <= 10000,
      ),
    ).toBe(true);

    await catalog.clearFilters();
    await settle();
    expect(router.currentRoute.value.query).toEqual({});
    expect(catalog.meta.value.total).toBe(24);
    expect(catalog.searchInput.value).toBe("");
  });

  it("applies search and price range in a single navigation", async () => {
    const api = fakeApi();
    const { router, catalog } = await setup(api, "/catalog?page=2");
    await settle();
    await catalog.applySearchAndPrice("sem fio", 5000, 10000);
    await settle();
    expect(router.currentRoute.value.query).toEqual({
      search: "sem fio",
      minPrice: "50",
      maxPrice: "100",
    });
    expect(catalog.meta.value.page).toBe(1);
    expect(
      catalog.products.value.every(
        (product) => product.priceCents >= 5000 && product.priceCents <= 10000,
      ),
    ).toBe(true);
  });

  it("shows the error state on HTTP failure and recovers on retry", async () => {
    let failing = true;
    const api: CatalogApi = {
      async list(params, locale) {
        if (failing) throw new CatalogApiError(500, "INTERNAL_ERROR", "boom");
        return queryDemoCatalog(params, locale);
      },
      get: vi.fn(async () => {
        throw new CatalogApiError(404, "PRODUCT_NOT_FOUND", "no");
      }),
    };
    const { catalog } = await setup(api);
    await settle();
    expect(catalog.status.value).toBe("error");

    failing = false;
    await catalog.retry();
    expect(catalog.status.value).toBe("ready");
    expect(catalog.products.value).toHaveLength(8);
  });

  it("falls back to the demo catalog with source=demo on network failure", async () => {
    const api: CatalogApi = {
      async list() {
        throw new CatalogApiError(0, "NETWORK_ERROR", "down");
      },
      get: vi.fn(async () => {
        throw new CatalogApiError(0, "NETWORK_ERROR", "down");
      }),
    };
    const { catalog } = await setup(api, "/catalog?category=home");
    await settle();
    expect(catalog.status.value).toBe("ready");
    expect(catalog.source.value).toBe("demo");
    expect(catalog.meta.value.total).toBe(6);
  });

  it("clamps a page past the end to the last page", async () => {
    const api = fakeApi();
    const { router, catalog } = await setup(api, "/catalog?category=audio&page=9");
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ category: "audio" }));
    await settle();
    expect(catalog.meta.value).toMatchObject({ page: 1, total: 6, totalPages: 1 });
    expect(catalog.products.value).toHaveLength(6);
  });

  it("clamps the page to 1 when the result is empty", async () => {
    const api = fakeApi();
    const { router, catalog } = await setup(api, "/catalog?search=inexistente&page=5");
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({ search: "inexistente" }),
    );
    await settle();
    expect(catalog.status.value).toBe("ready");
    expect(catalog.products.value).toEqual([]);
    expect(catalog.meta.value).toMatchObject({ page: 1, total: 0, totalPages: 1 });
  });

  it("drops stale responses when a newer navigation wins", async () => {
    const resolvers: ((page: CatalogPage) => void)[] = [];
    const api: CatalogApi = {
      list: () => new Promise<CatalogPage>((resolve) => resolvers.push(resolve)),
      get: vi.fn(async () => {
        throw new CatalogApiError(404, "PRODUCT_NOT_FOUND", "no");
      }),
    };
    const { catalog } = await setup(api);
    await catalog.setCategory("gaming");
    await settle();
    expect(resolvers).toHaveLength(2);

    const gamingPage = queryDemoCatalog(
      {
        search: "",
        category: "gaming",
        minPriceCents: undefined,
        maxPriceCents: undefined,
        sort: "relevance",
        page: 1,
      },
      "en",
    );
    const stalePage: CatalogPage = {
      products: demoProducts.slice(0, 8),
      meta: { page: 1, pageSize: 8, total: 24, totalPages: 3 },
    };
    // Newer request answers first, then the stale one trickles in.
    resolvers[1]!(gamingPage);
    await settle();
    resolvers[0]!(stalePage);
    await settle();

    expect(catalog.meta.value.total).toBe(6);
    expect(catalog.products.value.every((product) => product.category === "gaming")).toBe(true);
  });

  it("reloads name sorting when the locale changes, and only then", async () => {
    const api = fakeApi();
    const { catalog, locale } = await setup(api, "/catalog?sort=name-asc");
    await settle();
    expect(catalog.products.value[0]?.slug).toBe("apex-gps-running-watch");

    locale.value = "pt-BR";
    catalog.refreshForLocale();
    await settle();
    expect(catalog.products.value[0]?.slug).toBe("lumen-smart-ring");

    const callsBefore = api.calls.length;
    await catalog.setSort("price-asc");
    await settle();
    locale.value = "en";
    catalog.refreshForLocale();
    await settle();
    // One call for the sort change, none for the locale change.
    expect(api.calls.length).toBe(callsBefore + 1);
  });
});
