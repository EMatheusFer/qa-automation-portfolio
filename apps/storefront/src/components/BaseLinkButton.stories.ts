import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { messages } from "../i18n/messages";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import BaseLinkButton from "./BaseLinkButton.vue";

// Labels come from the i18n messages, never hardcoded story text, so
// the PT-BR story shows exactly what the storefront shows.
const meta = {
  title: "Components/BaseLinkButton",
  component: BaseLinkButton,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { to: "/catalog", variant: "primary" },
  render: (args) => ({
    components: { BaseLinkButton },
    setup: () => ({ args, label: messages.en.home.browseCatalog }),
    template: `<BaseLinkButton v-bind="args">{{ label }}</BaseLinkButton>`,
  }),
} satisfies Meta<typeof BaseLinkButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: "secondary" } };
export const Ghost: Story = { args: { variant: "ghost" } };
export const Large: Story = { args: { size: "lg" } };
export const Portuguese: Story = {
  render: (args) => ({
    components: { BaseLinkButton },
    setup: () => ({ args, label: messages["pt-BR"].home.browseCatalog }),
    template: `<BaseLinkButton v-bind="args">{{ label }}</BaseLinkButton>`,
  }),
};
export const Dark: Story = { globals: { theme: "dark" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
