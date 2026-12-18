import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import AccountNav from "./AccountNav.vue";

const meta = {
  title: "Components/AccountNav",
  component: AccountNav,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en", current: "account" },
} satisfies Meta<typeof AccountNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MyAccount: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId("account-nav-account")).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByTestId("account-nav-orders")).toHaveAttribute("href", "/orders");
  },
};
export const MyOrders: Story = {
  args: { current: "orders" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId("account-nav-orders")).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByTestId("account-nav-account")).toHaveAttribute("href", "/account");
  },
};
export const Portuguese: Story = { args: { locale: "pt-BR", current: "orders" } };
export const Dark: Story = { globals: { theme: "dark" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
