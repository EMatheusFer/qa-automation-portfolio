import { describe, expect, it } from "vitest";
import { clampQuantity, stockState } from "./productDetail";

describe("stockState", () => {
  it("classifies in-stock, low-stock and out-of-stock boundaries", () => {
    expect(stockState(24)).toBe("in-stock");
    expect(stockState(6)).toBe("in-stock");
    expect(stockState(5)).toBe("low-stock");
    expect(stockState(1)).toBe("low-stock");
    expect(stockState(0)).toBe("out-of-stock");
    expect(stockState(-3)).toBe("out-of-stock");
    expect(stockState(Number.NaN)).toBe("out-of-stock");
  });
});

describe("clampQuantity", () => {
  it("keeps a valid quantity untouched", () => {
    expect(clampQuantity(3, 24)).toBe(3);
    expect(clampQuantity(24, 24)).toBe(24);
  });

  it("never exceeds the available stock", () => {
    expect(clampQuantity(99, 4)).toBe(4);
  });

  it("never goes below one while stock lasts", () => {
    expect(clampQuantity(0, 10)).toBe(1);
    expect(clampQuantity(-5, 10)).toBe(1);
    expect(clampQuantity(Number.NaN, 10)).toBe(1);
  });

  it("truncates fractional quantities", () => {
    expect(clampQuantity(2.9, 10)).toBe(2);
  });

  it("is zero when out of stock, whatever was requested", () => {
    expect(clampQuantity(1, 0)).toBe(0);
    expect(clampQuantity(5, 0)).toBe(0);
  });
});
