import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../../stories/withMemoryRouter";
import AuthLayout from "./AuthLayout.vue";

const meta = {
  title: "Components/Auth/AuthLayout",
  component: AuthLayout,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: {
    title: "Sign in",
    subtitle: "Welcome back. Sign in to continue shopping.",
    testId: "story-auth-layout",
  },
  render: (args) => ({
    components: { AuthLayout },
    setup: () => ({ args }),
    template: `
      <AuthLayout v-bind="args">
        <p style="margin:0;color:var(--color-text-muted)">Form fields go here.</p>
        <template #footer>New to QA Store? <a class="auth-link" href="/register">Create an account</a></template>
      </AuthLayout>`,
  }),
} satisfies Meta<typeof AuthLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Portuguese: Story = {
  args: {
    title: "Entrar",
    subtitle: "Que bom te ver de volta. Entre para continuar comprando.",
  },
  render: (args) => ({
    components: { AuthLayout },
    setup: () => ({ args }),
    template: `
      <AuthLayout v-bind="args">
        <p style="margin:0;color:var(--color-text-muted)">Os campos do formulário entram aqui.</p>
        <template #footer>Novo na QA Store? <a class="auth-link" href="/register">Criar uma conta</a></template>
      </AuthLayout>`,
  }),
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
