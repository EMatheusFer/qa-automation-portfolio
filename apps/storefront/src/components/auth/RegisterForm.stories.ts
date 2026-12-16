import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../../stories/withMemoryRouter";
import RegisterForm from "./RegisterForm.vue";

const meta = {
  title: "Components/Auth/RegisterForm",
  component: RegisterForm,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en" },
} satisfies Meta<typeof RegisterForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const DuplicateEmail: Story = {
  args: {
    emailError: "An account with this email already exists. Try signing in instead.",
  },
};
export const ApiUnavailable: Story = {
  args: {
    formError:
      "We could not reach the server, so nothing was confirmed. Check that the API is running and try again.",
  },
};
export const Submitting: Story = { args: { submitting: true } };
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const PortugueseDuplicateEmail: Story = {
  args: {
    locale: "pt-BR",
    emailError: "Já existe uma conta com este e-mail. Tente entrar em vez disso.",
  },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
