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
// Unavailable items block checkout: the warning names the count and
// the action, and the button stays disabled.
export const WithUnavailable: Story = {
  args: {
    totalQuantity: 3,
    availableQuantity: 2,
    unavailableQuantity: 1,
    unavailableCount: 1,
    checkoutDisabled: true,
  },
};
export const WithUnavailableDark: Story = {
  args: {
    totalQuantity: 4,
    availableQuantity: 2,
    unavailableQuantity: 2,
    unavailableCount: 2,
    checkoutDisabled: true,
  },
  globals: { theme: "dark" },
};
export const GuestCheckout: Story = { args: { checkoutLabel: "Sign in to check out" } };
export const Portuguese: Story = {
  args: {
    locale: "pt-BR",
    checkoutLabel: "Ir para o checkout",
    unavailableCount: 2,
    totalQuantity: 4,
    checkoutDisabled: true,
  },
};
export const PortugueseDark: Story = {
  args: {
    locale: "pt-BR",
    checkoutLabel: "Ir para o checkout",
    unavailableCount: 1,
    totalQuantity: 3,
    checkoutDisabled: true,
  },
  globals: { theme: "dark" },
};
export const FreeShippingProgress: Story = { args: { subtotalCents: 5000, totalQuantity: 1 } };
export const FreeShippingReached: Story = { args: { subtotalCents: 12999, totalQuantity: 1 } };
