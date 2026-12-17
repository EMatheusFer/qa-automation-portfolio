import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import AddToCartFeedback from "./AddToCartFeedback.vue";

const meta = {
  title: "Components/AddToCartFeedback",
  component: AddToCartFeedback,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: {
    message: "Added 1 × Aurora Wireless Headphones to the cart.",
    variant: "success",
    locale: "en",
    nonce: 1,
  },
  render: (args) => ({
    components: { AddToCartFeedback },
    setup: () => ({ args }),
    template: `<div style="max-width:32rem"><AddToCartFeedback v-bind="args" /></div>`,
  }),
} satisfies Meta<typeof AddToCartFeedback>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Success: Story = {};
export const Error: Story = {
  args: {
    variant: "danger",
    message: "We could not add this item. Check your connection and try again.",
  },
};
export const Portuguese: Story = {
  args: {
    locale: "pt-BR",
    message: "Adicionado 1 × Fone sem fio Aurora ao carrinho.",
  },
};
export const Dark: Story = { globals: { theme: "dark" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
