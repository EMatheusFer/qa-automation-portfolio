import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BaseCheckbox from "./BaseCheckbox.vue";

const meta = {
  title: "Components/BaseCheckbox",
  component: BaseCheckbox,
  tags: ["autodocs"],
  args: {
    label: "Remember me for 30 days",
    modelValue: false,
    name: "rememberMe",
    testId: "story-checkbox",
  },
  render: (args) => ({
    components: { BaseCheckbox },
    setup: () => {
      const value = ref(Boolean(args.modelValue));
      return { args, value };
    },
    template: `<div style="max-width:24rem"><BaseCheckbox v-bind="args" v-model="value" /></div>`,
  }),
} satisfies Meta<typeof BaseCheckbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {};
export const Checked: Story = { args: { modelValue: true } };
export const WithHint: Story = {
  args: { hint: "Stay signed in on this device. Do not use on shared computers." },
};
export const Error: Story = {
  args: { label: "I agree to the terms", error: "You need to agree before continuing." },
};
export const Disabled: Story = { args: { disabled: true, modelValue: true } };
export const Portuguese: Story = {
  args: { label: "Lembrar de mim por 30 dias", modelValue: true },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
