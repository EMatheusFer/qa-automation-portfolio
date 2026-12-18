import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import OrdersList from "./OrdersList.vue";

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

const newer = {
  ...order,
  id: "ord_newer",
  orderNumber: 1002,
  createdAt: "2026-12-17T22:00:00.000Z",
};

const meta = {
  title: "Components/OrdersList",
  component: OrdersList,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en", status: "ready", orders: [newer, order] },
} satisfies Meta<typeof OrdersList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {};
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const Dark: Story = { globals: { theme: "dark" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const Loading: Story = { args: { status: "loading", orders: [] } };
export const Empty: Story = { args: { orders: [] } };
export const EmptyPortuguese: Story = { args: { locale: "pt-BR", orders: [] } };
export const Error: Story = { args: { status: "error", orders: [] } };
