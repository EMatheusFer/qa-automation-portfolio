/**
 * Pure rules for the product page, kept out of the components so they are
 * unit-testable without mounting Vue: how many units a visitor may pick
 * and which stock state the page announces.
 */

/** Stock at or below this (but above zero) is announced as low stock. */
export const LOW_STOCK_THRESHOLD = 5;

export type StockState = "in-stock" | "low-stock" | "out-of-stock";

export function stockState(stock: number): StockState {
  if (!Number.isFinite(stock) || stock <= 0) return "out-of-stock";
  if (stock <= LOW_STOCK_THRESHOLD) return "low-stock";
  return "in-stock";
}

/**
 * Clamps a requested quantity to what can actually be bought: at least
 * one unit while stock lasts, never more than the stock, and zero when
 * the product is out of stock (nothing can be added). Fractional or
 * non-numeric input (a typed quantity) is truncated/falls back to one,
 * so the selector can never emit a quantity the cart would reject.
 */
export function clampQuantity(requested: number, stock: number): number {
  const available = Number.isFinite(stock) ? Math.floor(stock) : 0;
  if (available <= 0) return 0;
  const wanted = Number.isFinite(requested) ? Math.floor(requested) : 1;
  return Math.min(Math.max(wanted, 1), available);
}
