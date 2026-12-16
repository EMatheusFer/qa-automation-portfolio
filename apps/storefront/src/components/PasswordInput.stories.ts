import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import PasswordInput from "./PasswordInput.vue";

const meta = {
  title: "Components/PasswordInput",
  component: PasswordInput,
  tags: ["autodocs"],
  args: {
    label: "Password",
    modelValue: "correct-horse",
    name: "password",
    autocomplete: "current-password",
    required: true,
    testId: "story-password",
  },
  render: (args) => ({
    components: { PasswordInput },
    setup: () => {
      const value = ref(String(args.modelValue ?? ""));
      return { args, value };
    },
    template: `<div style="max-width:24rem"><PasswordInput v-bind="args" v-model="value" /></div>`,
  }),
} satisfies Meta<typeof PasswordInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Visible: Story = { args: { defaultVisible: true } };
export const WithHint: Story = {
  args: { hint: "At least 8 characters. No symbol or uppercase rules." },
};
export const Error: Story = {
  args: {
    modelValue: "short",
    hint: "At least 8 characters. No symbol or uppercase rules.",
    error: "Password must be at least 8 characters.",
  },
};
export const Disabled: Story = { args: { disabled: true } };
export const Portuguese: Story = {
  args: {
    label: "Senha",
    locale: "pt-BR",
    hint: "Pelo menos 8 caracteres. Sem exigência de símbolo ou maiúscula.",
  },
};
export const PortugueseVisible: Story = {
  args: { label: "Senha", locale: "pt-BR", defaultVisible: true },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
