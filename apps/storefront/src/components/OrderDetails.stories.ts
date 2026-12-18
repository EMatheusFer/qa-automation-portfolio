import type { Meta, StoryObj } from "@storybook/vue3-vite";
import OrderDetails from "./OrderDetails.vue";

const order = {
  id: "ord_00000000-0000-4000-8000-000000000001",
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
  ],
  subtotalCents: 11998,
  shippingCents: 0,
  totalCents: 11998,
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
  title: "Components/OrderDetails",
  component: OrderDetails,
  tags: ["autodocs"],
  args: { order, locale: "en" },
} satisfies Meta<typeof OrderDetails>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Confirmed: Story = {};
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
