import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, within } from "storybook/test";
import AccountProfileForm from "./AccountProfileForm.vue";

const user = {
  id: "usr_demo",
  name: "Matheus Ferreira",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

const meta = {
  title: "Components/AccountProfileForm",
  component: AccountProfileForm,
  tags: ["autodocs"],
  args: { user, locale: "en" },
} satisfies Meta<typeof AccountProfileForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const Changed: Story = { args: { initialDraft: "Matheus QA Lead" } };
// Blank-after-trim draft: the play function visits and leaves the
// field so the story shows the real validation error (errors render
// on blur, never while first typing), with Save disabled.
export const Invalid: Story = {
  args: { initialDraft: "   " },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByTestId("account-profile-name");
    await userEvent.click(name);
    await userEvent.tab();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(canvasElement).toHaveTextContent("Enter your name.");
    await expect(canvas.getByTestId("account-profile-save")).toBeDisabled();
  },
};
export const Submitting: Story = {
  args: { initialDraft: "Matheus QA Lead", submitting: true },
};
export const Saved: Story = { args: { successNonce: 1 } };
export const SaveError: Story = {
  args: { initialDraft: "Matheus QA Lead", errorNonce: 1 },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
