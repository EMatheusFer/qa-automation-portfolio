import type { Meta, StoryObj } from "@storybook/vue3-vite";
import CheckoutForm from "./CheckoutForm.vue";

const meta = {
  title: "Components/CheckoutForm",
  component: CheckoutForm,
  tags: ["autodocs"],
  args: { locale: "en", initialName: "Matheus Ferreira", initialEmail: "matheus@example.com" },
} satisfies Meta<typeof CheckoutForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const Submitting: Story = { args: { submitting: true } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const WithTotal: Story = { args: { totalCents: 12999 } };
export const WithTotalPortuguese: Story = { args: { locale: "pt-BR", totalCents: 12999 } };
