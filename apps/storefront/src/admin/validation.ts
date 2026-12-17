import type { Category } from "../catalog/catalogQuery";
import type { AdminProductInput } from "./adminApi";

/**
 * Pure admin product form validation, field by field like checkout.
 * Price is typed in dollars ("45.99" or "45,99") and converted to
 * integer cents here, so floats never reach the API.
 */

export interface AdminProductValues {
  slug: string;
  nameEn: string;
  namePt: string;
  descriptionEn: string;
  descriptionPt: string;
  category: Category;
  price: string;
  stock: string;
  rating: string;
}

export type AdminProductField = keyof AdminProductValues;
export type AdminErrorKey =
  "required" | "slugInvalid" | "priceInvalid" | "stockInvalid" | "ratingInvalid";
export type AdminErrors = Partial<Record<AdminProductField, AdminErrorKey>>;

export const ADMIN_FIELDS: AdminProductField[] = [
  "slug",
  "nameEn",
  "namePt",
  "descriptionEn",
  "descriptionPt",
  "category",
  "price",
  "stock",
  "rating",
];

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "45.99" / "45,99" / "45" → 4599 cents; undefined when invalid. */
export function parsePriceToCents(value: string): number | undefined {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined;
  const cents = Math.round(Number(normalized) * 100);
  if (cents < 1 || cents > 10_000_000) return undefined;
  return cents;
}

export function validateAdminProduct(values: AdminProductValues): AdminErrors {
  const errors: AdminErrors = {};
  if (!values.slug.trim()) errors.slug = "required";
  else if (!SLUG_PATTERN.test(values.slug.trim())) errors.slug = "slugInvalid";
  for (const field of ["nameEn", "namePt", "descriptionEn", "descriptionPt"] as const) {
    if (!values[field].trim()) errors[field] = "required";
  }
  if (!values.price.trim()) errors.price = "required";
  else if (parsePriceToCents(values.price) === undefined) errors.price = "priceInvalid";
  if (!values.stock.trim()) errors.stock = "required";
  else if (!/^\d+$/.test(values.stock.trim()) || Number(values.stock) > 100_000) {
    errors.stock = "stockInvalid";
  }
  if (!values.rating.trim()) errors.rating = "required";
  else {
    const rating = Number(values.rating.trim().replace(",", "."));
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) errors.rating = "ratingInvalid";
  }
  return errors;
}

export function firstInvalidAdminField(errors: AdminErrors): AdminProductField | undefined {
  return ADMIN_FIELDS.find((field) => errors[field] !== undefined);
}

export function toAdminProductInput(values: AdminProductValues): AdminProductInput {
  return {
    slug: values.slug.trim(),
    name: { en: values.nameEn.trim(), "pt-BR": values.namePt.trim() },
    description: { en: values.descriptionEn.trim(), "pt-BR": values.descriptionPt.trim() },
    category: values.category,
    priceCents: parsePriceToCents(values.price) ?? 0,
    stock: Number(values.stock),
    rating: Number(values.rating.trim().replace(",", ".")),
  };
}

export function valuesFromProduct(product: {
  slug: string;
  name: { en: string; "pt-BR": string };
  description: { en: string; "pt-BR": string };
  category: Category;
  priceCents: number;
  stock: number;
  rating: number;
}): AdminProductValues {
  return {
    slug: product.slug,
    nameEn: product.name.en,
    namePt: product.name["pt-BR"],
    descriptionEn: product.description.en,
    descriptionPt: product.description["pt-BR"],
    category: product.category,
    price: (product.priceCents / 100).toFixed(2),
    stock: String(product.stock),
    rating: String(product.rating),
  };
}
