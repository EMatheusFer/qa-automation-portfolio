import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BaseButton from "./BaseButton.vue";

const meta = {
  title: "Components/BaseButton",
  component: BaseButton,
  tags: ["autodocs"],
  argTypes: {
    variant: { control: "select", options: ["primary", "secondary", "danger", "ghost"] },
    size: { control: "select", options: ["sm", "md", "lg"] },
  },
  args: { variant: "primary", size: "md", testId: "story-button" },
  render: (args) => ({
    components: { BaseButton },
    setup: () => ({ args }),
    template: `<BaseButton v-bind="args">Add to cart</BaseButton>`,
  }),
} satisfies Meta<typeof BaseButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: "secondary" } };
export const Danger: Story = {
  args: { variant: "danger" },
  render: (args) => ({
    components: { BaseButton },
    setup: () => ({ args }),
    template: `<BaseButton v-bind="args">Delete item</BaseButton>`,
  }),
};
export const Ghost: Story = { args: { variant: "ghost" } };
export const Loading: Story = {
  args: { loading: true },
  render: (args) => ({
    components: { BaseButton },
    setup: () => ({ args }),
    template: `<BaseButton v-bind="args">Processing</BaseButton>`,
  }),
};
export const Disabled: Story = { args: { disabled: true } };
// Locked while a sibling request runs (admin Cancel): focusable and
// click-guarded via aria-disabled instead of native disabled.
export const AriaDisabled: Story = {
  args: { ariaDisabled: true, variant: "secondary" },
  render: (args) => ({
    components: { BaseButton },
    setup: () => ({ args }),
    template: `<BaseButton v-bind="args">Cancel</BaseButton>`,
  }),
};
export const Portuguese: Story = {
  render: () => ({
    components: { BaseButton },
    template: `<div style="display:flex;gap:var(--space-3);flex-wrap:wrap"><BaseButton>Adicionar ao carrinho</BaseButton><BaseButton variant="secondary">Detalhes</BaseButton></div>`,
  }),
};
export const AllVariants: Story = {
  render: () => ({
    components: { BaseButton },
    template: `
      <div style="display:flex;gap:var(--space-3);flex-wrap:wrap;align-items:center">
        <BaseButton test-id="story-button-primary">Primary</BaseButton>
        <BaseButton variant="secondary" test-id="story-button-secondary">Secondary</BaseButton>
        <BaseButton variant="danger" test-id="story-button-danger">Danger</BaseButton>
        <BaseButton variant="ghost" test-id="story-button-ghost">Ghost</BaseButton>
        <BaseButton size="sm" test-id="story-button-small">Small (44px)</BaseButton>
        <BaseButton size="lg" test-id="story-button-large">Large</BaseButton>
      </div>`,
  }),
};

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
