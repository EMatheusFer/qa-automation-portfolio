import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { ref } from "vue";
import QuantitySelector from "./QuantitySelector.vue";

const meta = {
  title: "Components/QuantitySelector",
  component: QuantitySelector,
  tags: ["autodocs"],
  args: { modelValue: 1, max: 24, locale: "en" },
  render: (args) => ({
    components: { QuantitySelector },
    setup: () => {
      const value = ref(args.modelValue);
      return { args, value };
    },
    template: `<QuantitySelector v-bind="args" v-model="value" />`,
  }),
} satisfies Meta<typeof QuantitySelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const AtMaximum: Story = { args: { modelValue: 3, max: 3 } };
export const DisabledOutOfStock: Story = { args: { modelValue: 0, max: 0, disabled: true } };
export const Portuguese: Story = { args: { locale: "pt-BR", modelValue: 2 } };
export const CartAllowZero: Story = {
  args: { modelValue: 1, allowZero: true, itemName: "Aurora Wireless Headphones" },
};
export const Pending: Story = { args: { modelValue: 2, pending: true } };
export const AtMaximumWithHint: Story = {
  args: { modelValue: 3, max: 3, hint: "Maximum available: 3" },
};
