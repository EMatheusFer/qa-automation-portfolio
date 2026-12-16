import type { Meta, StoryObj } from "@storybook/vue3-vite";
import FormAlert from "./FormAlert.vue";

// No hover/focus/active pseudo-state stories: FormAlert is not
// interactive. Its focus ring (programmatic focus after a failed
// submit) is covered by the auth form stories and the design tokens.
const meta = {
  title: "Components/FormAlert",
  component: FormAlert,
  tags: ["autodocs"],
  argTypes: {
    variant: { control: "select", options: ["danger", "success", "info"] },
  },
  args: { variant: "info", testId: "story-alert" },
  render: (args) => ({
    components: { FormAlert },
    setup: () => ({ args }),
    template: `<div style="max-width:28rem"><FormAlert v-bind="args">Sign in to continue to the page you asked for.</FormAlert></div>`,
  }),
} satisfies Meta<typeof FormAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {};
export const Danger: Story = {
  args: { variant: "danger" },
  render: (args) => ({
    components: { FormAlert },
    setup: () => ({ args }),
    template: `<div style="max-width:28rem"><FormAlert v-bind="args">Invalid email or password.</FormAlert></div>`,
  }),
};
export const Locked: Story = {
  args: { variant: "danger" },
  render: (args) => ({
    components: { FormAlert },
    setup: () => ({ args }),
    template: `<div style="max-width:28rem"><FormAlert v-bind="args">Too many failed attempts. Please wait 15 minutes before trying again.</FormAlert></div>`,
  }),
};
export const Success: Story = {
  args: { variant: "success" },
  render: (args) => ({
    components: { FormAlert },
    setup: () => ({ args }),
    template: `<div style="max-width:28rem"><FormAlert v-bind="args">Your password has been reset. Sign in with the new password.</FormAlert></div>`,
  }),
};
export const WithTitle: Story = {
  args: { variant: "success", title: "Request received" },
  render: (args) => ({
    components: { FormAlert },
    setup: () => ({ args }),
    template: `<div style="max-width:28rem"><FormAlert v-bind="args">If an account exists for this email, a password reset token has been created.</FormAlert></div>`,
  }),
};
export const Portuguese: Story = {
  args: { variant: "danger" },
  render: (args) => ({
    components: { FormAlert },
    setup: () => ({ args }),
    template: `<div style="max-width:28rem"><FormAlert v-bind="args">E-mail ou senha inválidos.</FormAlert></div>`,
  }),
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
