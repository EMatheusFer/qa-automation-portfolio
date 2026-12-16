import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BaseInput from "./BaseInput.vue";

const meta = {
  title: "Components/BaseInput",
  component: BaseInput,
  tags: ["autodocs"],
  args: {
    label: "Email",
    modelValue: "",
    placeholder: "you@example.com",
    type: "email",
    testId: "story-input",
  },
  render: (args) => ({
    components: { BaseInput },
    setup: () => {
      const value = ref(String(args.modelValue ?? ""));
      return { args, value };
    },
    template: `<div style="max-width:24rem"><BaseInput v-bind="args" v-model="value" /></div>`,
  }),
} satisfies Meta<typeof BaseInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithHint: Story = { args: { hint: "We only use this for order updates." } };
export const Error: Story = {
  args: { modelValue: "not-an-email", error: "Enter a valid email address." },
};
export const Disabled: Story = { args: { modelValue: "matheus@example.com", disabled: true } };
export const Portuguese: Story = {
  args: {
    label: "Buscar produtos",
    type: "search",
    placeholder: "Buscar por nome ou categoria",
    hint: "Digite pelo menos 2 caracteres.",
  },
};

export const Required: Story = {
  args: {
    required: true,
    name: "email",
    autocomplete: "email",
    hint: "Required for order updates.",
  },
};
export const Password: Story = {
  args: {
    label: "Password",
    type: "password",
    modelValue: "correct-horse",
    name: "password",
    autocomplete: "current-password",
  },
};
export const SearchWithValue: Story = {
  args: {
    label: "Search products",
    type: "search",
    modelValue: "headphones",
    placeholder: "Search by name or category",
  },
};
export const HintAndError: Story = {
  args: {
    modelValue: "not-an-email",
    hint: "We only use this for order updates.",
    error: "Enter a valid email address.",
  },
};
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const WithAction: Story = {
  render: () => ({
    components: { BaseInput },
    setup: () => ({ value: ref("correct-horse") }),
    template: `
      <div style="max-width:24rem">
        <BaseInput v-model="value" label="Password" type="password" test-id="story-input-action">
          <template #action>
            <button type="button" data-testid="story-input-action-button" style="min-height:var(--touch-target-min);min-width:var(--touch-target-min);padding:var(--space-2) var(--space-3);border:0;border-radius:var(--radius-md);background:transparent;color:var(--color-text-muted);font:inherit;font-size:var(--text-sm);font-weight:600;cursor:pointer">Show</button>
          </template>
        </BaseInput>
      </div>`,
  }),
};
