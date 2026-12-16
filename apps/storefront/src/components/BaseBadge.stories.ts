import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BaseBadge from "./BaseBadge.vue";

const meta = {
  title: "Components/BaseBadge",
  component: BaseBadge,
  tags: ["autodocs"],
  argTypes: {
    variant: { control: "select", options: ["neutral", "success", "warning", "danger", "outline"] },
  },
  args: { variant: "neutral" },
  render: (args) => ({
    components: { BaseBadge },
    setup: () => ({ args }),
    template: `<BaseBadge v-bind="args">Audio</BaseBadge>`,
  }),
} satisfies Meta<typeof BaseBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};
export const Success: Story = {
  args: { variant: "success" },
  render: (args) => ({
    components: { BaseBadge },
    setup: () => ({ args }),
    template: `<BaseBadge v-bind="args">In stock</BaseBadge>`,
  }),
};
export const Warning: Story = {
  args: { variant: "warning" },
  render: (args) => ({
    components: { BaseBadge },
    setup: () => ({ args }),
    template: `<BaseBadge v-bind="args">Low stock</BaseBadge>`,
  }),
};
export const Danger: Story = {
  args: { variant: "danger" },
  render: (args) => ({
    components: { BaseBadge },
    setup: () => ({ args }),
    template: `<BaseBadge v-bind="args">Out of stock</BaseBadge>`,
  }),
};
export const Portuguese: Story = {
  render: () => ({
    components: { BaseBadge },
    template: `<div style="display:flex;gap:var(--space-2);flex-wrap:wrap"><BaseBadge variant="success">Em estoque</BaseBadge><BaseBadge variant="warning">Últimas unidades</BaseBadge><BaseBadge variant="danger">Esgotado</BaseBadge></div>`,
  }),
};

export const Outline: Story = {
  args: { variant: "outline" },
  render: (args) => ({
    components: { BaseBadge },
    setup: () => ({ args }),
    template: `<BaseBadge v-bind="args">Audio</BaseBadge>`,
  }),
};
export const AllVariants: Story = {
  render: () => ({
    components: { BaseBadge },
    template: `<div style="display:flex;gap:var(--space-2);flex-wrap:wrap"><BaseBadge>Neutral</BaseBadge><BaseBadge variant="success">In stock</BaseBadge><BaseBadge variant="warning">Low stock</BaseBadge><BaseBadge variant="danger">Out of stock</BaseBadge><BaseBadge variant="outline">Outline</BaseBadge></div>`,
  }),
};
