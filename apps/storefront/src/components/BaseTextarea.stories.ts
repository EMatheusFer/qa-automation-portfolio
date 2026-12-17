import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BaseTextarea from "./BaseTextarea.vue";

const meta = {
  title: "Components/BaseTextarea",
  component: BaseTextarea,
  tags: ["autodocs"],
  args: { modelValue: "", label: "Description (English)", required: true },
  render: (args) => ({
    components: { BaseTextarea },
    setup: () => {
      const value = ref(String(args.modelValue ?? ""));
      return { args, value };
    },
    template: `<div style="max-width:28rem"><BaseTextarea v-bind="args" v-model="value" /></div>`,
  }),
} satisfies Meta<typeof BaseTextarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Filled: Story = {
  args: { modelValue: "Adjustable warm-to-cool light with a minimalist aluminium arm." },
};
export const Error: Story = { args: { error: "This field is required." } };
export const Disabled: Story = { args: { disabled: true, modelValue: "Saving…" } };
export const Portuguese: Story = { args: { label: "Descrição (português)" } };
export const Dark: Story = { globals: { theme: "dark" } };
