import { describe, expect, it } from "vitest";
import {
  DEFAULT_CATALOG_PARAMS,
  formatPriceInput,
  hasActiveFilters,
  isDefaultParams,
  MAX_PRICE_CENTS,
  parseCatalogQuery,
  parsePriceInput,
  toRouteQuery,
} from "./catalogQuery";

describe("parsePriceInput / formatPriceInput", () => {
  it("parses dollars and cents, with dot or comma decimals", () => {
    expect(parsePriceInput("")).toEqual({ cents: undefined });
    expect(parsePriceInput("  ")).toEqual({ cents: undefined });
    expect(parsePriceInput("60")).toEqual({ cents: 6000 });
    expect(parsePriceInput("60.5")).toEqual({ cents: 6050 });
    expect(parsePriceInput("60,50")).toEqual({ cents: 6050 });
    expect(parsePriceInput("0.99")).toEqual({ cents: 99 });
  });

  it("rejects negatives, text and over-precise values", () => {
    for (const value of ["-5", "abc", "60.505", "1.000,00", "60.", ".5"]) {
      expect(parsePriceInput(value)).toEqual({ error: true });
    }
  });

  it("accepts the API price limit exactly and rejects anything above it", () => {
    // MAX_PRICE_CENTS is US$ 100,000: the form must stop here with a
    // field error, never send the API a bound it answers 400.
    expect(MAX_PRICE_CENTS).toBe(10_000_000);
    expect(parsePriceInput("100000")).toEqual({ cents: MAX_PRICE_CENTS });
    expect(parsePriceInput("100000.00")).toEqual({ cents: MAX_PRICE_CENTS });
    expect(parsePriceInput("100000,00")).toEqual({ cents: MAX_PRICE_CENTS });
    expect(parsePriceInput("99999.99")).toEqual({ cents: MAX_PRICE_CENTS - 1 });
    for (const value of ["100000.01", "100000,01", "200000", "999999.99"]) {
      expect(parsePriceInput(value)).toEqual({ error: true });
    }
  });

  it("formats cents back to the shortest human price", () => {
    expect(formatPriceInput(undefined)).toBe("");
    expect(formatPriceInput(6000)).toBe("60");
    expect(formatPriceInput(6050)).toBe("60.5");
    expect(formatPriceInput(6005)).toBe("60.05");
    expect(formatPriceInput(99)).toBe("0.99");
  });
});

describe("parseCatalogQuery", () => {
  it("parses a full shareable catalog URL", () => {
    expect(
      parseCatalogQuery({
        search: " luminaria ",
        category: "home",
        minPrice: "50",
        maxPrice: "100.50",
        sort: "price-asc",
        page: "2",
      }),
    ).toEqual({
      search: "luminaria",
      category: "home",
      minPriceCents: 5000,
      maxPriceCents: 10050,
      sort: "price-asc",
      page: 2,
    });
  });

  it("falls back to defaults for invalid values instead of breaking", () => {
    expect(
      parseCatalogQuery({
        category: "toys",
        sort: "cheapest",
        page: "1.5",
        minPrice: "abc",
        maxPrice: "-5",
      }),
    ).toEqual(DEFAULT_CATALOG_PARAMS);
    expect(parseCatalogQuery({ page: "0" }).page).toBe(1);
    expect(parseCatalogQuery({ page: "-3" }).page).toBe(1);
    expect(parseCatalogQuery({ page: ["2", "3"] }).page).toBe(2);
  });

  it("drops price bounds above the API limit from a shared URL instead of breaking", () => {
    // A pasted ?minPrice=200000 must not reach the API (400) or the demo
    // query (empty grid): the bound is dropped, the rest still applies.
    expect(parseCatalogQuery({ minPrice: "200000" }).minPriceCents).toBeUndefined();
    expect(parseCatalogQuery({ maxPrice: "999999.99" }).maxPriceCents).toBeUndefined();
    expect(parseCatalogQuery({ minPrice: "100000" }).minPriceCents).toBe(MAX_PRICE_CENTS);
    expect(parseCatalogQuery({ maxPrice: "100000.01" }).maxPriceCents).toBeUndefined();
    const mixed = parseCatalogQuery({ minPrice: "200000", maxPrice: "50", category: "home" });
    expect(mixed.minPriceCents).toBeUndefined();
    expect(mixed.maxPriceCents).toBe(5000);
    expect(mixed.category).toBe("home");
  });

  it("drops an inverted price range and maps the legacy featured sort", () => {
    const params = parseCatalogQuery({ minPrice: "200", maxPrice: "100", sort: "featured" });
    expect(params.minPriceCents).toBeUndefined();
    expect(params.maxPriceCents).toBeUndefined();
    expect(params.sort).toBe("relevance");
  });
});

describe("toRouteQuery", () => {
  it("omits defaults so the plain catalog URL stays clean", () => {
    expect(toRouteQuery(DEFAULT_CATALOG_PARAMS)).toEqual({});
    expect(
      toRouteQuery({
        search: "óculos",
        category: "wearables",
        minPriceCents: 5000,
        maxPriceCents: undefined,
        sort: "name-asc",
        page: 3,
      }),
    ).toEqual({
      search: "óculos",
      category: "wearables",
      minPrice: "50",
      sort: "name-asc",
      page: "3",
    });
  });

  it("never writes a price bound the API would reject", () => {
    const query = toRouteQuery({
      ...DEFAULT_CATALOG_PARAMS,
      minPriceCents: MAX_PRICE_CENTS + 1,
      maxPriceCents: -5,
    });
    expect(query).toEqual({});
    expect(toRouteQuery({ ...DEFAULT_CATALOG_PARAMS, minPriceCents: MAX_PRICE_CENTS })).toEqual({
      minPrice: "100000",
    });
  });

  it("round-trips through parseCatalogQuery", () => {
    const params = {
      search: "sem fio",
      category: "gaming" as const,
      minPriceCents: 6050,
      maxPriceCents: 10000,
      sort: "rating-desc" as const,
      page: 2,
    };
    expect(parseCatalogQuery(toRouteQuery(params))).toEqual(params);
  });
});

describe("filter state helpers", () => {
  it("distinguishes active filters from sort/page-only state", () => {
    expect(hasActiveFilters(DEFAULT_CATALOG_PARAMS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_CATALOG_PARAMS, sort: "price-asc", page: 2 })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_CATALOG_PARAMS, category: "audio" })).toBe(true);
    expect(isDefaultParams(DEFAULT_CATALOG_PARAMS)).toBe(true);
    expect(isDefaultParams({ ...DEFAULT_CATALOG_PARAMS, page: 2 })).toBe(false);
  });
});
