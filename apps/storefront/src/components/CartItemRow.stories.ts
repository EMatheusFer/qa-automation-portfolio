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

const outOfStockLine = {
  ...line,
  productId: "prod_smart_ring",
  slug: "lumen-smart-ring",
  name: { en: "Lumen Smart Ring", "pt-BR": "Anel inteligente Lumen" },
  priceCents: 29999,
  quantity: 1,
  stock: 0,
  availability: "out-of-stock" as const,
  lineTotalCents: 0,
};

const insufficientStockLine = {
  ...line,
  quantity: 5,
  stock: 3,
  availability: "insufficient-stock" as const,
  lineTotalCents: 0,
};

const removedProductLine = {
  ...line,
  slug: "gone-product",
  name: null,
  priceCents: null,
  stock: 0,
  availability: "not-found" as const,
  lineTotalCents: 0,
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
export const OutOfStock: Story = { args: { line: outOfStockLine } };
export const InsufficientStock: Story = { args: { line: insufficientStockLine } };
export const RemovedProduct: Story = { args: { line: removedProductLine } };
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const OutOfStockPortuguese: Story = {
  args: { line: outOfStockLine, locale: "pt-BR" },
};
export const InsufficientStockPortuguese: Story = {
  args: { line: insufficientStockLine, locale: "pt-BR" },
};
export const RemovedProductPortuguese: Story = {
  args: { line: removedProductLine, locale: "pt-BR" },
};
// Dark stories set the theme global so the preview decorator applies
// the dark tokens (same pattern as AppHeader/UserMenu stories).
export const OutOfStockDark: Story = {
  args: { line: outOfStockLine },
  globals: { theme: "dark" },
};
export const InsufficientStockDark: Story = {
  args: { line: insufficientStockLine },
  globals: { theme: "dark" },
};
export const RemovedProductDark: Story = {
  args: { line: removedProductLine },
  globals: { theme: "dark" },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const OutOfStockMobile: Story = {
  args: { line: outOfStockLine },
  globals: { viewport: { value: "mobile" } },
};
