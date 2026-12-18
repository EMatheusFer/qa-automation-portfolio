import { messages, type Locale } from "../i18n/messages";
import type { Order } from "./orderApi";

/**
 * Customer-facing order formatting, shared by the orders list, the
 * order detail and the checkout confirmation so the friendly number,
 * long date, item summary and total read identically everywhere.
 * The internal order id is never part of the display.
 */

export function formatOrderNumber(orderNumber: number): string {
  return `#${orderNumber}`;
}

export function formatOrderDate(locale: Locale, createdAt: string): string {
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime())
    ? createdAt
    : new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
}

export function formatOrderMoney(locale: Locale, currency: string, cents: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

export function orderItemCount(order: Order): number {
  return order.items.reduce((total, item) => total + item.quantity, 0);
}

/** "Halo Desk Lamp × 2, Aurora Headphones, +1 more" — first two lines. */
export function orderItemsSummary(locale: Locale, order: Order): string {
  const copy = messages[locale].orders;
  const lines = order.items.map((item) =>
    item.quantity > 1 ? `${item.name[locale]} × ${item.quantity}` : item.name[locale],
  );
  const shown = lines.slice(0, 2);
  const hidden = lines.length - shown.length;
  return hidden > 0 ? `${shown.join(", ")}, ${copy.moreItems(hidden)}` : shown.join(", ");
}
