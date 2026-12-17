import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { ref } from "vue";
import ProductDetail from "./ProductDetail.vue";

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
  title: "Components/ProductDetail",
  component: ProductDetail,
  tags: ["autodocs"],
  args: { product, quantity: 1, locale: "en" },
  render: (args) => ({
    components: { ProductDetail },
    setup: () => {
      const quantity = ref(args.quantity);
      return { args, quantity };
    },
    template: `<ProductDetail v-bind="args" v-model:quantity="quantity" />`,
  }),
} satisfies Meta<typeof ProductDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InStock: Story = {};
export const LowStock: Story = {
  args: { product: { ...product, stock: 3 }, quantity: 1 },
};
export const OutOfStock: Story = {
  args: { product: { ...product, stock: 0 }, quantity: 0 },
};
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
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
