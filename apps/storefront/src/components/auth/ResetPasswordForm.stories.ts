import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../../stories/withMemoryRouter";
import ResetPasswordForm from "./ResetPasswordForm.vue";

const meta = {
  title: "Components/Auth/ResetPasswordForm",
  component: ResetPasswordForm,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en" },
} satisfies Meta<typeof ResetPasswordForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const InvalidToken: Story = {
  args: {
    formError:
      "This password reset link is invalid or has expired. Request a new one and try again.",
  },
};
export const MissingToken: Story = { args: { tokenMissing: true } };
export const ApiUnavailable: Story = {
  args: {
    formError:
      "We could not reach the server, so nothing was confirmed. Check that the API is running and try again.",
  },
};
export const Submitting: Story = { args: { submitting: true } };
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const PortugueseMissingToken: Story = {
  args: { locale: "pt-BR", tokenMissing: true },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
