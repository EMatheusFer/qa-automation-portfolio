import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BaseSelect from "./BaseSelect.vue";

const options = [
  { value: "all", label: "All categories" },
  { value: "audio", label: "Audio" },
  { value: "wearables", label: "Wearables" },
  { value: "home", label: "Home" },
  { value: "gaming", label: "Gaming" },
];

const meta = {
  title: "Components/BaseSelect",
  component: BaseSelect,
  tags: ["autodocs"],
  args: { label: "Category", modelValue: "all", options, testId: "story-select" },
  render: (args) => ({
    components: { BaseSelect },
    setup: () => ({ args, value: ref(String(args.modelValue ?? "all")) }),
    template: `<div style="max-width:24rem"><BaseSelect v-bind="args" v-model="value" /></div>`,
  }),
} satisfies Meta<typeof BaseSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Selected: Story = { args: { modelValue: "audio" } };
export const WithHint: Story = { args: { hint: "Filters apply immediately." } };
export const Error: Story = { args: { error: "Choose a category." } };
export const Disabled: Story = { args: { modelValue: "gaming", disabled: true } };
export const Portuguese: Story = {
  args: {
    label: "Categoria",
    options: [
      { value: "all", label: "Todas as categorias" },
      { value: "audio", label: "Áudio" },
      { value: "wearables", label: "Vestíveis" },
      { value: "home", label: "Casa" },
      { value: "gaming", label: "Games" },
    ],
  },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
