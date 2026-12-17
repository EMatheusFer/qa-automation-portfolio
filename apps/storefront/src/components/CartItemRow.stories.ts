import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import CartItemRow from "./CartItemRow.vue";

const line = {
  productId: "prod_headphones",
  slug: "aurora-wireless-headphones",
  name: { en: "Aurora Wireless Headphones", "pt-BR": "Fone sem fio Aurora" },
  priceCents: 12999,
  currency: "USD",
  quantity: 2,
  stock: 24,
  availability: "available" as const,
  lineTotalCents: 25998,
};

const meta = {
  title: "Components/CartItemRow",
  component: CartItemRow,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { line, locale: "en" },
} satisfies Meta<typeof CartItemRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Available: Story = {};
export const OutOfStock: Story = {
  args: {
    line: {
      ...line,
      productId: "prod_smart_ring",
      slug: "lumen-smart-ring",
      name: { en: "Lumen Smart Ring", "pt-BR": "Anel inteligente Lumen" },
      priceCents: 29999,
      quantity: 1,
      stock: 0,
      availability: "out-of-stock" as const,
      lineTotalCents: 0,
    },
  },
};
export const InsufficientStock: Story = {
  args: {
    line: {
      ...line,
      quantity: 5,
      stock: 3,
      availability: "insufficient-stock" as const,
      lineTotalCents: 0,
    },
  },
};
export const RemovedProduct: Story = {
  args: {
    line: {
      ...line,
      slug: "gone-product",
      name: null,
      priceCents: null,
      stock: 0,
      availability: "not-found" as const,
      lineTotalCents: 0,
    },
  },
};
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
