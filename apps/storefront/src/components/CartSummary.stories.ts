import type { Meta, StoryObj } from "@storybook/vue3-vite";
import CartSummary from "./CartSummary.vue";

const meta = {
  title: "Components/CartSummary",
  component: CartSummary,
  tags: ["autodocs"],
  args: {
    subtotalCents: 25998,
    totalQuantity: 2,
    unavailableCount: 0,
    locale: "en",
    checkoutLabel: "Go to checkout",
  },
  render: (args) => ({
    components: { CartSummary },
    setup: () => ({ args }),
    template: `<div style="max-width:22rem"><CartSummary v-bind="args" /></div>`,
  }),
} satisfies Meta<typeof CartSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithUnavailable: Story = {
  args: { totalQuantity: 3, unavailableCount: 1 },
};
export const GuestCheckout: Story = { args: { checkoutLabel: "Sign in to check out" } };
export const Portuguese: Story = {
  args: {
    locale: "pt-BR",
    checkoutLabel: "Ir para o checkout",
    unavailableCount: 2,
    totalQuantity: 4,
  },
};
