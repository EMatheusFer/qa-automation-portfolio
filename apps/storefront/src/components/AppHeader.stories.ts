import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import AppHeader from "./AppHeader.vue";

const USER = {
  id: "user_1",
  name: "Matheus Ferreira",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

const meta = {
  title: "Components/AppHeader",
  component: AppHeader,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: {
    locale: "en",
    theme: "light",
    sessionStatus: "anonymous",
    user: null,
    cartCount: 0,
  },
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Visitor: Story = {};
export const Authenticated: Story = {
  args: { sessionStatus: "authenticated", user: USER, cartCount: 2 },
};
export const CheckingSession: Story = { args: { sessionStatus: "loading" } };
export const SessionUnavailable: Story = { args: { sessionStatus: "unavailable" } };
export const SessionUnavailableRetrying: Story = {
  args: { sessionStatus: "unavailable", retryingSession: true },
};
export const PortugueseSessionUnavailable: Story = {
  args: { locale: "pt-BR", sessionStatus: "unavailable" },
};
export const SigningOut: Story = {
  args: { sessionStatus: "authenticated", user: USER, signingOut: true },
};
export const SignOutError: Story = {
  args: {
    sessionStatus: "authenticated",
    user: USER,
    signOutError: "We could not sign you out. Check your connection and try again.",
  },
};
export const PortugueseVisitor: Story = { args: { locale: "pt-BR" } };
export const PortugueseAuthenticated: Story = {
  args: { locale: "pt-BR", sessionStatus: "authenticated", user: USER },
};
export const MobileAuthenticated: Story = {
  args: { sessionStatus: "authenticated", user: USER, cartCount: 2 },
  globals: { viewport: { value: "mobile" } },
};
export const MobileVisitor: Story = { globals: { viewport: { value: "mobile" } } };

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };

export const Admin: Story = {
  args: { sessionStatus: "authenticated", user: { ...USER, role: "admin" as const } },
};
