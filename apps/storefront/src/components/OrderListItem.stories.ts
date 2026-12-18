import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import OrderListItem from "./OrderListItem.vue";

const order = {
  id: "ord_e238fdd3-0000-4000-8000-000000000001",
  orderNumber: 1001,
  status: "confirmed" as const,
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
  payment: { method: "card" as const, last4: "4242", expiryMonth: 12, expiryYear: 2030 },
  createdAt: "2026-12-16T22:00:00.000Z",
};

const meta = {
  title: "Components/OrderListItem",
  component: OrderListItem,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { order, locale: "en" },
} satisfies Meta<typeof OrderListItem>;

export default meta;
type Story = StoryObj<typeof meta>;

// Friendly number, status badge, long date, summarized items, total
// and View details — the raw internal id never shows on screen.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByTestId(`orders-order-${order.id}`);
    await expect(row).toHaveTextContent("#1001");
    await expect(row).toHaveTextContent("Confirmed");
    await expect(row).toHaveTextContent("Halo Desk Lamp × 2");
    await expect(row).toHaveTextContent("+1 more");
    await expect(row).toHaveTextContent("4 items");
    await expect(row).toHaveTextContent("View details");
    await expect(row.textContent).not.toContain("ord_");
    await expect(row.getAttribute("aria-label")).toContain("View order #1001");
  },
};
export const Portuguese: Story = {
  args: { locale: "pt-BR" },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getByTestId(`orders-order-${order.id}`);
    await expect(row).toHaveTextContent("Confirmado");
    await expect(row).toHaveTextContent("dezembro");
    await expect(row).toHaveTextContent("Ver detalhes");
  },
};
export const Dark: Story = { globals: { theme: "dark" } };
export const PortugueseDark: Story = {
  args: { locale: "pt-BR" },
  globals: { theme: "dark" },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
