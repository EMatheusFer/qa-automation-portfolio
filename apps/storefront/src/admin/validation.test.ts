import { describe, expect, it } from "vitest";
import {
  parsePriceToCents,
  toAdminProductInput,
  validateAdminProduct,
  valuesFromProduct,
  type AdminProductValues,
} from "./validation";

const VALID: AdminProductValues = {
  slug: "nebula-desk-clock",
  nameEn: "Nebula Desk Clock",
  namePt: "Relógio de mesa Nebula",
  descriptionEn: "A quiet desk clock.",
  descriptionPt: "Um relógio de mesa silencioso.",
  category: "home",
  price: "45.99",
  stock: "12",
  rating: "4.4",
};

describe("admin product validation", () => {
  it("accepts a complete bilingual product", () => {
    expect(validateAdminProduct(VALID)).toEqual({});
  });

  it("requires both languages and a slug-shaped slug", () => {
    const errors = validateAdminProduct({ ...VALID, slug: "Nebula Clock", namePt: " " });
    expect(errors.slug).toBe("slugInvalid");
    expect(errors.namePt).toBe("required");
  });

  it("parses prices to integer cents, dot or comma", () => {
    expect(parsePriceToCents("45.99")).toBe(4599);
    expect(parsePriceToCents("45,99")).toBe(4599);
    expect(parsePriceToCents("45")).toBe(4500);
    expect(parsePriceToCents("0")).toBeUndefined();
    expect(parsePriceToCents("-1")).toBeUndefined();
    expect(parsePriceToCents("45.999")).toBeUndefined();
    expect(validateAdminProduct({ ...VALID, price: "abc" }).price).toBe("priceInvalid");
  });

  it("validates stock as whole units and rating within 0–5", () => {
    expect(validateAdminProduct({ ...VALID, stock: "1.5" }).stock).toBe("stockInvalid");
    expect(validateAdminProduct({ ...VALID, stock: "0" }).stock).toBeUndefined();
    expect(validateAdminProduct({ ...VALID, rating: "5.1" }).rating).toBe("ratingInvalid");
    expect(validateAdminProduct({ ...VALID, rating: "4,5" }).rating).toBeUndefined();
  });

  it("round-trips product → form values → API input", () => {
    const input = toAdminProductInput(VALID);
    expect(input).toMatchObject({ slug: "nebula-desk-clock", priceCents: 4599, stock: 12 });
    const values = valuesFromProduct({ ...input });
    expect(values.price).toBe("45.99");
    expect(validateAdminProduct(values)).toEqual({});
  });
});
