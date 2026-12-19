import { describe, expect, it } from "vitest";
import {
  CatalogStore,
  normalizeSearchText,
  queryProducts,
  searchScore,
  seedProducts,
  type Product,
  type ProductQuery,
} from "../src/catalog.js";

const seed = seedProducts();

function query(overrides: Partial<ProductQuery> = {}): ProductQuery {
  return { sort: "relevance", locale: "en", page: 1, pageSize: 50, ...overrides };
}

function slugs(page: { data: Product[] }): string[] {
  return page.data.map((product) => product.slug);
}

describe("seed catalog", () => {
  it("is deterministic: 24 products, six per category, unique ids and slugs", () => {
    expect(seed).toHaveLength(24);
    expect(new Set(seed.map((product) => product.id)).size).toBe(24);
    expect(new Set(seed.map((product) => product.slug)).size).toBe(24);
    for (const category of ["audio", "wearables", "home", "gaming"] as const) {
      expect(seed.filter((product) => product.category === category)).toHaveLength(6);
    }
    // Every product is bilingual and priced in integer cents.
    for (const product of seed) {
      expect(product.name.en.trim()).not.toBe("");
      expect(product.name["pt-BR"].trim()).not.toBe("");
      expect(Number.isInteger(product.priceCents)).toBe(true);
      expect(product.currency).toBe("USD");
    }
    // Stock states the UI must render are all present in the default seed.
    expect(seed.some((product) => product.stock === 0)).toBe(true);
    expect(seed.some((product) => product.stock > 0 && product.stock <= 5)).toBe(true);
    expect(seed.some((product) => product.stock > 5)).toBe(true);
  });

  it("keeps the original showcase as the featured order", () => {
    expect(slugs(queryProducts(seed, query({ sort: "featured", pageSize: 8 })))).toEqual([
      "aurora-wireless-headphones",
      "pulse-smartwatch",
      "tactile-mechanical-keyboard",
      "halo-desk-lamp",
      "orbit-smart-speaker",
      "vector-gaming-mouse",
      "ergonomic-studio-chair",
      "stride-fitness-band",
    ]);
  });

  it("returns copies, so callers cannot mutate the seed", () => {
    const copy = seedProducts();
    copy[0]!.stock = 0;
    expect(seedProducts()[0]!.stock).toBeGreaterThan(0);
  });
});

describe("normalizeSearchText", () => {
  it("strips accents and case", () => {
    expect(normalizeSearchText("Luminária ÓCULOS Áudio")).toBe("luminaria oculos audio");
  });
});

describe("queryProducts search", () => {
  it("matches accent-insensitively in Portuguese and English", () => {
    expect(slugs(queryProducts(seed, query({ search: "luminaria" })))).toEqual(["halo-desk-lamp"]);
    // Both are name matches; relevance then orders by rating (4.6 > 4.2).
    expect(slugs(queryProducts(seed, query({ search: "OCULOS" })))).toEqual([
      "quest-vr-headset",
      "vertex-smart-glasses",
    ]);
    expect(slugs(queryProducts(seed, query({ search: "headphones" })))).toEqual([
      "aurora-wireless-headphones",
    ]);
  });

  it("requires every token to match (AND semantics across languages)", () => {
    // "sem fio" appears in PT names/descriptions of several products.
    const wireless = slugs(queryProducts(seed, query({ search: "sem fio" })));
    expect(wireless).toContain("aurora-wireless-headphones");
    expect(wireless).toContain("nova-wireless-controller");
    expect(wireless).not.toContain("halo-desk-lamp");
    // One unmatched token excludes the product entirely.
    expect(queryProducts(seed, query({ search: "aurora inexistente" })).meta.total).toBe(0);
  });

  it("matches category labels in both languages", () => {
    const audio = slugs(queryProducts(seed, query({ search: "áudio" })));
    // Six audio products via the category label, plus the smart glasses,
    // whose PT description mentions áudio — ranked last (description match).
    expect(audio).toHaveLength(7);
    expect(audio.at(-1)).toBe("vertex-smart-glasses");
    expect(slugs(queryProducts(seed, query({ search: "casa" })))).toHaveLength(6);
  });

  it("ranks name matches above description matches, then rating, then slug", () => {
    const lamp = seed.find((product) => product.slug === "halo-desk-lamp")!;
    expect(searchScore(lamp, "luminaria")).toBe(3);
    expect(searchScore(lamp, "aluminium")).toBe(1);
    expect(searchScore(lamp, "headphones")).toBeUndefined();
    // "speaker": name match for all three; relevance then orders by rating.
    expect(slugs(queryProducts(seed, query({ search: "speaker" })))).toEqual([
      "sonata-bookshelf-speakers",
      "orbit-smart-speaker",
      "trail-waterproof-speaker",
    ]);
  });

  it("treats blank search as no search", () => {
    expect(queryProducts(seed, query({ search: "   " })).meta.total).toBe(24);
  });
});

describe("queryProducts filters", () => {
  it("filters by category and price range in cents, inclusive", () => {
    expect(queryProducts(seed, query({ category: "gaming" })).meta.total).toBe(6);
    const range = queryProducts(seed, query({ minPriceCents: 5999, maxPriceCents: 6999 }));
    expect(slugs(range).sort()).toEqual([
      "core-heart-rate-strap",
      "halo-desk-lamp",
      "nova-wireless-controller",
      "trail-waterproof-speaker",
    ]);
    expect(queryProducts(seed, query({ minPriceCents: 40000 })).meta.total).toBe(0);
    expect(queryProducts(seed, query({ maxPriceCents: 4999 })).meta.total).toBe(1);
  });

  it("combines search, category and price", () => {
    const page = queryProducts(
      seed,
      query({ search: "sem fio", category: "gaming", maxPriceCents: 10000 }),
    );
    expect(slugs(page).sort()).toEqual(["nova-wireless-controller", "vector-gaming-mouse"]);
  });
});

describe("queryProducts sorting", () => {
  it("sorts by price with a slug tie-break in both directions", () => {
    const asc = queryProducts(seed, query({ sort: "price-asc" })).data;
    expect(asc[0]!.slug).toBe("stride-fitness-band");
    const tiedAsc = asc.filter((product) => product.priceCents === 5999).map((p) => p.slug);
    expect(tiedAsc).toEqual(["core-heart-rate-strap", "halo-desk-lamp"]);
    const desc = queryProducts(seed, query({ sort: "price-desc" })).data;
    expect(desc[0]!.slug).toBe("quest-vr-headset");
    const tiedDesc = desc.filter((product) => product.priceCents === 5999).map((p) => p.slug);
    expect(tiedDesc).toEqual(["core-heart-rate-strap", "halo-desk-lamp"]);
  });

  it("sorts by name in the requested locale, accent-insensitively", () => {
    const en = slugs(queryProducts(seed, query({ sort: "name-asc", locale: "en" })));
    expect(en[0]).toBe("apex-gps-running-watch");
    expect(en.at(-1)).toBe("voyage-noise-cancelling-earbuds");
    const pt = slugs(queryProducts(seed, query({ sort: "name-asc", locale: "pt-BR" })));
    expect(pt[0]).toBe("lumen-smart-ring"); // "Anel inteligente Lumen"
    const ptDesc = slugs(queryProducts(seed, query({ sort: "name-desc", locale: "pt-BR" })));
    expect(ptDesc).toEqual([...pt].reverse());
  });

  it("sorts by rating descending with a slug tie-break", () => {
    const page = queryProducts(seed, query({ sort: "rating-desc" }));
    expect(page.data[0]!.rating).toBe(4.9);
    expect(slugs(page).slice(0, 2)).toEqual(["meridian-turntable", "tactile-mechanical-keyboard"]);
  });

  it("relevance without search is the featured order", () => {
    expect(slugs(queryProducts(seed, query({ sort: "relevance" })))).toEqual(
      slugs(queryProducts(seed, query({ sort: "featured" }))),
    );
  });
});

describe("queryProducts pagination", () => {
  it("pages deterministically with full metadata", () => {
    const page1 = queryProducts(seed, query({ page: 1, pageSize: 8 }));
    const page3 = queryProducts(seed, query({ page: 3, pageSize: 8 }));
    expect(page1.meta).toEqual({ page: 1, pageSize: 8, total: 24, totalPages: 3 });
    expect(page1.data).toHaveLength(8);
    expect(page3.data).toHaveLength(8);
    const all = [1, 2, 3].flatMap((page) =>
      slugs(queryProducts(seed, query({ page, pageSize: 8 }))),
    );
    expect(new Set(all).size).toBe(24);
  });

  it("reports honest metadata for a page past the end and for no results", () => {
    const past = queryProducts(seed, query({ page: 99, pageSize: 8 }));
    expect(past.data).toEqual([]);
    expect(past.meta).toEqual({ page: 99, pageSize: 8, total: 24, totalPages: 3 });
    const none = queryProducts(seed, query({ search: "inexistente", pageSize: 8 }));
    expect(none.meta).toEqual({ page: 1, pageSize: 8, total: 0, totalPages: 1 });
  });
});

describe("CatalogStore", () => {
  it("seeds scenarios and purges by id without touching other products", () => {
    const store = new CatalogStore();
    expect(store.list()).toHaveLength(24);
    expect(store.purgeById("prod_headphones")).toBe(true);
    expect(store.purgeById("prod_headphones")).toBe(false);
    expect(store.list()).toHaveLength(23);
    expect(store.findByIdOrSlug("aurora-wireless-headphones")).toBeUndefined();
    expect(store.findByIdOrSlug("pulse-smartwatch")!.id).toBe("prod_smartwatch");

    expect(store.reset("empty")).toEqual([]);
    const outOfStock = store.reset("out-of-stock");
    expect(outOfStock).toHaveLength(24);
    expect(outOfStock.every((product) => product.stock === 0)).toBe(true);
    store.purge();
    expect(store.list()).toEqual([]);
  });

  it("keeps slug aliases across seeding, but not across reset/purge", () => {
    const store = new CatalogStore();
    const lamp = store.findByIdOrSlug("prod_lamp")!;
    store.replaceProduct({ ...lamp, slug: "halo-desk-lamp-pro" });
    expect(store.resolveSlugAlias("halo-desk-lamp")).toBe("halo-desk-lamp-pro");

    // Seeding restores the canonical seed slug; the renamed slug
    // becomes the alias instead of dying silently.
    store.seed("default");
    expect(store.findByIdOrSlug("halo-desk-lamp")!.id).toBe("prod_lamp");
    expect(store.resolveSlugAlias("halo-desk-lamp-pro")).toBe("halo-desk-lamp");

    store.reset("default");
    expect(store.resolveSlugAlias("halo-desk-lamp-pro")).toBeUndefined();
    expect(store.findByIdOrSlug("halo-desk-lamp-pro")).toBeUndefined();
  });
});
