import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import ProductCard from "./ProductCard.vue";

const product = {
  id: "prod_headphones",
  slug: "aurora-wireless-headphones",
  name: "Aurora Wireless Headphones",
  description: "Noise cancelling over-ear headphones with 40 hours of battery.",
  category: "Audio",
  priceCents: 12999,
  currency: "USD",
  stock: 24,
  rating: 4.8,
};

const meta = {
  title: "Components/ProductCard",
  component: ProductCard,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { product, locale: "en" },
  render: (args) => ({
    components: { ProductCard },
    setup: () => ({ args }),
    template: `<div style="max-width:20rem"><ProductCard v-bind="args" /></div>`,
  }),
} satisfies Meta<typeof ProductCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InStock: Story = {};
export const LowStock: Story = { args: { product: { ...product, stock: 3 } } };
export const OutOfStock: Story = { args: { product: { ...product, stock: 0 } } };
export const Portuguese: Story = {
  args: {
    locale: "pt-BR",
    product: {
      ...product,
      name: "Fone sem fio Aurora",
      description: "Fone over-ear com cancelamento de ruído e 40 horas de bateria.",
      category: "Áudio",
    },
  },
};
export const Grid: Story = {
  render: () => ({
    components: { ProductCard },
    setup: () => ({
      products: [
        product,
        {
          id: "prod_keyboard",
          name: "Tactile Mechanical Keyboard",
          category: "Gaming",
          priceCents: 14999,
          currency: "USD",
          stock: 3,
          rating: 4.9,
        },
        {
          id: "prod_lamp",
          name: "Halo Desk Lamp",
          category: "Home",
          priceCents: 5999,
          currency: "USD",
          stock: 0,
          rating: 4.6,
        },
      ],
    }),
    template: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:var(--space-4)"><ProductCard v-for="item in products" :key="item.id" :product="item" /></div>`,
  }),
};

export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const DesktopGrid: Story = {
  globals: { viewport: { value: "desktop" } },
  render: Grid.render,
};
export const Adding: Story = { args: { adding: true } };
export const AddingDark: Story = { args: { adding: true }, globals: { theme: "dark" } };
