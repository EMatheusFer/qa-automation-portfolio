import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../../stories/withMemoryRouter";
import ForgotPasswordForm from "./ForgotPasswordForm.vue";

const meta = {
  title: "Components/Auth/ForgotPasswordForm",
  component: ForgotPasswordForm,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en" },
} satisfies Meta<typeof ForgotPasswordForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const RequestReceived: Story = { args: { sent: true } };
export const ApiUnavailable: Story = {
  args: {
    formError:
      "We could not reach the server, so nothing was confirmed. Check that the API is running and try again.",
  },
};
export const Submitting: Story = { args: { submitting: true } };
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const PortugueseRequestReceived: Story = {
  args: { locale: "pt-BR", sent: true },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
