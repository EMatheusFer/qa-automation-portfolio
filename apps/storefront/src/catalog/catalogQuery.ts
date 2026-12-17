/**
 * Catalog state <-> URL query mapping.
 *
 * The catalog URL is shareable and testable: search, category, price
 * range, sort and page all live in the query string
 * (`/catalog?search=luminaria&category=home&sort=price-asc&page=2`).
 * Defaults are omitted, so the plain `/catalog` URL stays clean.
 *
 * Parsing a URL is tolerant — an unknown category, a fractional page, an
 * inverted price range or a price bound above the API limit falls back
 * to defaults instead of breaking the page someone pasted. The API stays
 * strict; the storefront only ever sends it values that came through
 * this module.
 */

export const CATEGORIES = ["audio", "wearables", "home", "gaming"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATALOG_SORTS = [
  "relevance",
  "name-asc",
  "name-desc",
  "price-asc",
  "price-desc",
  "rating-desc",
] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

/** Products per catalog page: three full pages over the 24-product seed. */
export const CATALOG_PAGE_SIZE = 8;

/**
 * Highest price bound the catalog accepts, in cents (US$ 100,000).
 * Mirrors the API limit (`MAX_PRICE_CENTS` in apps/api/src/catalog.ts,
 * enforced on `minPriceCents`/`maxPriceCents`): the form rejects
 * anything above it with a field error instead of sending a request
 * the API would answer 400, and a shared URL above it drops the bound
 * instead of breaking. Boundary tests on both sides pin the value.
 */
export const MAX_PRICE_CENTS = 10_000_000;

export interface CatalogParams {
  search: string;
  category: Category | undefined;
  minPriceCents: number | undefined;
  maxPriceCents: number | undefined;
  sort: CatalogSort;
  page: number;
}

export const DEFAULT_CATALOG_PARAMS: CatalogParams = {
  search: "",
  category: undefined,
  minPriceCents: undefined,
  maxPriceCents: undefined,
  sort: "relevance",
  page: 1,
};

export type RouteQuery = Record<string, string | (string | null)[] | null | undefined>;

function firstValue(value: string | (string | null)[] | null | undefined): string | undefined {
  return Array.isArray(value) ? (value[0] ?? undefined) : (value ?? undefined);
}

/**
 * Parses a human price ("60", "60.5", "60,50" in PT-BR) into integer
 * cents. Empty input means "no bound"; anything else unparseable,
 * negative or above MAX_PRICE_CENTS (the API limit) is an error the
 * form shows next to the field, so an out-of-range bound never reaches
 * the API (400) or the demo query (a silently empty grid).
 */
export function parsePriceInput(value: string): { cents: number | undefined } | { error: true } {
  const trimmed = value.trim();
  if (!trimmed) return { cents: undefined };
  const match = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(trimmed);
  if (!match) return { error: true };
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (cents > MAX_PRICE_CENTS) return { error: true };
  return { cents };
}

/** Cents back to the shortest human price for inputs and URLs: 6050 -> "60.5". */
export function formatPriceInput(cents: number | undefined): string {
  if (cents === undefined) return "";
  const dollars = Math.floor(cents / 100);
  const remainder = cents % 100;
  if (remainder === 0) return String(dollars);
  return `${dollars}.${String(remainder).padStart(2, "0").replace(/0$/, "")}`;
}

function parsePriceParam(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const parsed = parsePriceInput(value);
  return "error" in parsed ? undefined : parsed.cents;
}

export function parseCatalogQuery(query: RouteQuery): CatalogParams {
  const search = (firstValue(query.search) ?? "").trim().slice(0, 100);
  const categoryValue = firstValue(query.category);
  const category = CATEGORIES.includes(categoryValue as Category)
    ? (categoryValue as Category)
    : undefined;
  const sortValue = firstValue(query.sort);
  // "featured" was the API's original default; relevance without a search
  // term is the same order, so old links keep working.
  const sort: CatalogSort =
    sortValue === "featured"
      ? "relevance"
      : CATALOG_SORTS.includes(sortValue as CatalogSort)
        ? (sortValue as CatalogSort)
        : "relevance";
  const pageValue = firstValue(query.page);
  const page =
    pageValue !== undefined && /^[1-9]\d*$/.test(pageValue)
      ? Math.min(Number(pageValue), 10_000)
      : 1;
  let minPriceCents = parsePriceParam(firstValue(query.minPrice));
  let maxPriceCents = parsePriceParam(firstValue(query.maxPrice));
  if (minPriceCents !== undefined && maxPriceCents !== undefined && minPriceCents > maxPriceCents) {
    // An inverted range in a pasted URL filters nothing sensibly; drop
    // both bounds instead of showing a mysteriously empty catalog.
    minPriceCents = undefined;
    maxPriceCents = undefined;
  }
  return { search, category, minPriceCents, maxPriceCents, sort, page };
}

/** A bound the API accepts: integer cents within [0, MAX_PRICE_CENTS]. */
function isValidPriceBound(cents: number | undefined): cents is number {
  return cents !== undefined && Number.isInteger(cents) && cents >= 0 && cents <= MAX_PRICE_CENTS;
}

export function toRouteQuery(params: CatalogParams): Record<string, string> {
  const query: Record<string, string> = {};
  if (params.search) query.search = params.search;
  if (params.category) query.category = params.category;
  // Defense in depth: even a programmatic caller cannot put a bound the
  // API would reject into the URL (and from there into the request).
  if (isValidPriceBound(params.minPriceCents)) {
    query.minPrice = formatPriceInput(params.minPriceCents);
  }
  if (isValidPriceBound(params.maxPriceCents)) {
    query.maxPrice = formatPriceInput(params.maxPriceCents);
  }
  if (params.sort !== DEFAULT_CATALOG_PARAMS.sort) query.sort = params.sort;
  if (params.page > 1) query.page = String(params.page);
  return query;
}

/** True when any filter (not sort/page) narrows the catalog. */
export function hasActiveFilters(params: CatalogParams): boolean {
  return (
    params.search !== "" ||
    params.category !== undefined ||
    params.minPriceCents !== undefined ||
    params.maxPriceCents !== undefined
  );
}

/** True when the state differs from the plain `/catalog` defaults. */
export function isDefaultParams(params: CatalogParams): boolean {
  return (
    !hasActiveFilters(params) && params.sort === DEFAULT_CATALOG_PARAMS.sort && params.page === 1
  );
}
