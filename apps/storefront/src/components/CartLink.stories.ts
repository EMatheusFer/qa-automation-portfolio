import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import CartLink from "./CartLink.vue";

const meta = {
  title: "Components/CartLink",
  component: CartLink,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en", count: 0 },
} satisfies Meta<typeof CartLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
export const OneItem: Story = { args: { count: 1 } };
export const ManyItems: Story = { args: { count: 12 } };
export const Portuguese: Story = { args: { locale: "pt-BR", count: 3 } };
export const PortugueseEmpty: Story = { args: { locale: "pt-BR" } };
export const Mobile: Story = {
  args: { count: 2 },
  globals: { viewport: { value: "mobile" } },
};
export const Hover: Story = { args: { count: 2 }, parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = {
  args: { count: 2 },
  parameters: { pseudo: { focusVisible: true } },
};
export const Active: Story = { args: { count: 2 }, parameters: { pseudo: { active: true } } };
