import { describe, expect, it } from "vitest";
import type { Order } from "./orderApi";
import {
  formatOrderDate,
  formatOrderMoney,
  formatOrderNumber,
  orderItemCount,
  orderItemsSummary,
} from "./orderDisplay";

const order: Order = {
  id: "ord_e238fdd3-0000-4000-8000-000000000001",
  orderNumber: 1001,
  status: "confirmed",
  items: [
    {
      productId: "prod_lamp",
      slug: "halo-desk-lamp",
      name: { en: "Halo Desk Lamp", "pt-BR": "Luminária de mesa Halo" },
      priceCents: 5999,
      quantity: 2,
      lineTotalCents: 11998,
    },
    {
      productId: "prod_headphones",
      slug: "aurora-wireless-headphones",
      name: { en: "Aurora Wireless Headphones", "pt-BR": "Fones sem fio Aurora" },
      priceCents: 12999,
      quantity: 1,
      lineTotalCents: 12999,
    },
    {
      productId: "prod_band",
      slug: "pulse-fitness-band",
      name: { en: "Pulse Fitness Band", "pt-BR": "Pulseira fitness Pulse" },
      priceCents: 4999,
      quantity: 1,
      lineTotalCents: 4999,
    },
  ],
  subtotalCents: 29996,
  shippingCents: 0,
  totalCents: 29996,
  currency: "USD",
  shippingAddress: {
    fullName: "Matheus Ferreira",
    email: "matheus@example.com",
    addressLine: "Rua das Flores, 123",
    city: "Teresópolis",
    state: "RJ",
    postalCode: "25960-000",
    country: "BR",
  },
  payment: { method: "card", last4: "4242", expiryMonth: 12, expiryYear: 2030 },
  createdAt: "2026-12-16T22:00:00.000Z",
};

describe("orderDisplay", () => {
  it("formats the friendly order number without the internal id", () => {
    expect(formatOrderNumber(order.orderNumber)).toBe("#1001");
    expect(formatOrderNumber(1001)).not.toContain("ord_");
  });

  it("formats the long date in the active locale", () => {
    expect(formatOrderDate("en", order.createdAt)).toContain("December");
    expect(formatOrderDate("en", order.createdAt)).toContain("2026");
    expect(formatOrderDate("pt-BR", order.createdAt)).toContain("dezembro");
    expect(formatOrderDate("en", "not-a-date")).toBe("not-a-date");
  });

  it("formats money and counts every unit", () => {
    expect(formatOrderMoney("en", "USD", 29996)).toBe("$299.96");
    expect(orderItemCount(order)).toBe(4);
  });

  it("summarizes the first two product lines plus the rest, per locale", () => {
    expect(orderItemsSummary("en", order)).toBe(
      "Halo Desk Lamp × 2, Aurora Wireless Headphones, +1 more",
    );
    expect(orderItemsSummary("pt-BR", order)).toBe(
      "Luminária de mesa Halo × 2, Fones sem fio Aurora, +1 a mais",
    );
    const single = { ...order, items: [order.items[1] as Order["items"][number]] };
    expect(orderItemsSummary("en", single)).toBe("Aurora Wireless Headphones");
  });
});
