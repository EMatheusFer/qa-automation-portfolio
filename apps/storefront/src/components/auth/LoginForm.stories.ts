import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { withMemoryRouter } from "../../stories/withMemoryRouter";
import LoginForm from "./LoginForm.vue";

const meta = {
  title: "Components/Auth/LoginForm",
  component: LoginForm,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en" },
} satisfies Meta<typeof LoginForm>;

export default meta;
type Story = StoryObj<typeof meta>;

// Create account is the visible secondary action (the header only
// offers Sign in), linking to registration in both locales.
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByTestId("login-register-link");
    await expect(link).toHaveTextContent("Create account");
    await expect(link).toHaveAttribute("href", "/register");
    await expect(link).toHaveClass("auth-link--secondary");
  },
};
export const InvalidCredentials: Story = {
  args: { formError: "Invalid email or password." },
};
export const EmailFieldError: Story = {
  args: { emailError: "Enter a valid email address." },
};
export const Locked: Story = {
  args: {
    formError: "Too many failed attempts. Please wait 15 minutes before trying again.",
  },
};
export const ApiUnavailable: Story = {
  args: {
    formError:
      "We could not reach the server, so nothing was confirmed. Check that the API is running and try again.",
  },
};
export const SignInToContinue: Story = {
  args: { notice: "Sign in to continue to the page you asked for." },
};
export const PasswordReset: Story = {
  args: {
    notice: "Your password has been reset. Sign in with the new password.",
    noticeVariant: "success",
  },
};
export const Submitting: Story = { args: { submitting: true } };
export const Portuguese: Story = {
  args: { locale: "pt-BR" },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByTestId("login-register-link");
    await expect(link).toHaveTextContent("Criar conta");
    await expect(link).toHaveAttribute("href", "/register");
  },
};
export const PortugueseError: Story = {
  args: { locale: "pt-BR", formError: "E-mail ou senha inválidos." },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
