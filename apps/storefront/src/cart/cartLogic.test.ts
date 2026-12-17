import { describe, expect, it } from "vitest";
import { demoProducts } from "../catalog/demoCatalog";
import {
  addGuestItem,
  cartTotals,
  isCheckoutBlocked,
  parseGuestCart,
  resolveLine,
  setGuestQuantity,
} from "./cartLogic";

const headphones = demoProducts.find((p) => p.id === "prod_headphones")!;
const ring = demoProducts.find((p) => p.id === "prod_smart_ring")!;

describe("guest cart logic", () => {
  it("adds and sums capped at stock", () => {
    let items = addGuestItem([], headphones, 2);
    items = addGuestItem(items, headphones, 99);
    expect(items).toEqual([
      { productId: "prod_headphones", slug: "aurora-wireless-headphones", quantity: 24 },
    ]);
  });

  it("sets quantity capped at stock and removes at zero", () => {
    const items = [{ productId: "prod_headphones", slug: headphones.slug, quantity: 2 }];
    expect(setGuestQuantity(items, "prod_headphones", 99, 24)[0]?.quantity).toBe(24);
    expect(setGuestQuantity(items, "prod_headphones", 0, 24)).toEqual([]);
  });

  it("resolves availability and totals excluding unavailable lines", () => {
    const lines = [
      resolveLine({ productId: headphones.id, slug: headphones.slug, quantity: 2 }, headphones),
      resolveLine({ productId: ring.id, slug: ring.slug, quantity: 1 }, ring),
      resolveLine({ productId: "prod_gone", slug: "gone", quantity: 3 }, undefined),
    ];
    expect(lines.map((l) => l.availability)).toEqual(["available", "out-of-stock", "not-found"]);
    // totalQuantity counts unavailable units too: the header badge
    // and the summary "N items" show the same number.
    expect(cartTotals(lines)).toEqual({
      subtotalCents: 25998,
      totalQuantity: 6,
      availableQuantity: 2,
      unavailableQuantity: 4,
      unavailableCount: 2,
    });
    expect(isCheckoutBlocked(lines)).toBe(true);
    expect(isCheckoutBlocked([lines[0]!])).toBe(false);
    expect(isCheckoutBlocked([])).toBe(false);
  });

  it("resolves insufficient stock when quantity passes the current stock", () => {
    const scarce = { ...headphones, stock: 3 };
    const line = resolveLine(
      { productId: headphones.id, slug: headphones.slug, quantity: 5 },
      scarce,
    );
    expect(line).toMatchObject({ availability: "insufficient-stock", stock: 3, lineTotalCents: 0 });
    expect(isCheckoutBlocked([line])).toBe(true);
  });

  it("parses persisted carts defensively", () => {
    expect(parseGuestCart(null)).toEqual([]);
    expect(parseGuestCart("not json")).toEqual([]);
    expect(parseGuestCart('{"x":1}')).toEqual([]);
    const parsed = parseGuestCart(
      JSON.stringify([
        { productId: "prod_a", slug: "a", quantity: 2 },
        { productId: "prod_a", slug: "a", quantity: 3 },
        { productId: "prod_b", slug: "b", quantity: 500 },
        { productId: "", slug: "x", quantity: 1 },
        { productId: "prod_c", quantity: 1 },
        { productId: "prod_d", slug: "d", quantity: -1 },
        "junk",
      ]),
    );
    expect(parsed).toEqual([
      { productId: "prod_a", slug: "a", quantity: 5 },
      { productId: "prod_b", slug: "b", quantity: 99 },
    ]);
  });
});
