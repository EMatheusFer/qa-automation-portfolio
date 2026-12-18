import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, within } from "storybook/test";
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

// Visitors get exactly one account entry — Sign in. Create account
// lives on the login screen, so no /register link may appear here.
async function expectSingleSignIn(canvasElement: HTMLElement, label: string) {
  const canvas = within(canvasElement);
  const signIn = canvas.getByTestId("header-sign-in");
  await expect(signIn).toHaveTextContent(label);
  await expect(signIn).toHaveAttribute("href", "/login");
  await expect(canvas.queryByTestId("header-create-account")).toBeNull();
  await expect(canvasElement.querySelector('a[href="/register"]')).toBeNull();
}

export const Visitor: Story = {
  play: async ({ canvasElement }) => expectSingleSignIn(canvasElement, "Sign in"),
};
export const VisitorWithCartItems: Story = { args: { cartCount: 3 } };
// Dark stories set the theme global so the preview decorator applies
// the dark CSS variables; the `theme` arg alone rendered light.
export const VisitorDark: Story = {
  args: { theme: "dark", cartCount: 1 },
  globals: { theme: "dark" },
};
export const Authenticated: Story = {
  args: { sessionStatus: "authenticated", user: USER, cartCount: 2 },
};
export const AuthenticatedDark: Story = {
  args: { sessionStatus: "authenticated", user: USER, theme: "dark", cartCount: 2 },
  globals: { theme: "dark" },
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
export const PortugueseVisitor: Story = {
  args: { locale: "pt-BR" },
  play: async ({ canvasElement }) => expectSingleSignIn(canvasElement, "Entrar"),
};
export const PortugueseAuthenticated: Story = {
  args: { locale: "pt-BR", sessionStatus: "authenticated", user: USER },
};
export const MobileAuthenticated: Story = {
  args: { sessionStatus: "authenticated", user: USER, cartCount: 2 },
  globals: { viewport: { value: "mobile" } },
};
export const MobileVisitor: Story = {
  globals: { viewport: { value: "mobile" } },
  play: async ({ canvasElement }) => expectSingleSignIn(canvasElement, "Sign in"),
};

export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };

export const Admin: Story = {
  args: { sessionStatus: "authenticated", user: { ...USER, role: "admin" as const } },
};
export const MobileAdminAuthenticated: Story = {
  args: {
    sessionStatus: "authenticated",
    user: { ...USER, role: "admin" as const },
    cartCount: 2,
  },
  globals: { viewport: { value: "mobile" } },
};
export const MobileLongNameAuthenticated: Story = {
  args: {
    sessionStatus: "authenticated",
    user: {
      ...USER,
      name: "Ana Maria de Souza Ferreira",
      email: "ana.maria.de.souza.ferreira@example.com",
    },
    cartCount: 2,
  },
  globals: { viewport: { value: "mobile" } },
};
// 375px proof: admin + long name + wrapped header, menu opened by
// click, panel fully inside the viewport.
export const MobileMenuOpen: Story = {
  args: {
    sessionStatus: "authenticated",
    user: {
      ...USER,
      name: "Ana Maria de Souza Ferreira",
      email: "ana.maria.de.souza.ferreira@example.com",
      role: "admin" as const,
    },
    cartCount: 2,
  },
  globals: { viewport: { value: "mobile" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("header-user-menu-button"));
    const rect = canvas.getByTestId("header-user-menu").getBoundingClientRect();
    await expect(rect.left).toBeGreaterThanOrEqual(0);
    await expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
  },
};
export const CatalogCurrent: Story = { args: { currentPath: "/catalog" } };
export const CartCurrent: Story = { args: { currentPath: "/cart", cartCount: 2 } };
export const CheckoutCompact: Story = {
  args: { currentPath: "/checkout", compact: true, cartCount: 2 },
};
export const CheckoutCompactMobile: Story = {
  args: { currentPath: "/checkout", compact: true, cartCount: 2 },
  globals: { viewport: { value: "mobile" } },
};
