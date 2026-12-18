import { ref } from "vue";
import { expect, within } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Theme } from "../composables/useTheme";
import type { Locale } from "../i18n/messages";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import UserMenu from "./UserMenu.vue";

const USER = {
  id: "user_1",
  name: "Matheus Ferreira",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

const meta = {
  title: "Components/UserMenu",
  component: UserMenu,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: { locale: "en", theme: "light", user: USER },
  // Interactive: theme/language choices apply live, like in the header.
  render: (args) => ({
    components: { UserMenu },
    setup: () => {
      const theme = ref<Theme>(args.theme === "dark" ? "dark" : "light");
      const locale = ref<Locale>(args.locale === "pt-BR" ? "pt-BR" : "en");
      const setTheme = (next: Theme) => {
        theme.value = next;
        document.documentElement.dataset.theme = next;
      };
      const setLocale = (next: Locale) => {
        locale.value = next;
      };
      return { args, theme, locale, setTheme, setLocale };
    },
    template: `
      <UserMenu
        :locale="locale"
        :theme="theme"
        :user="args.user"
        :signing-out="args.signingOut"
        :initially-open="args.initiallyOpen"
        @set-theme="setTheme"
        @set-locale="setLocale"
      />`,
  }),
} satisfies Meta<typeof UserMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};
export const Open: Story = {
  args: { initiallyOpen: true },
  play: async ({ canvasElement }) => {
    const themeSwitch = within(canvasElement).getByTestId("user-menu-theme-toggle");
    await expect(themeSwitch).toHaveAttribute("aria-checked", "false");
    await expect(themeSwitch).toHaveTextContent("Dark mode");
  },
};
// Dark stories must set the theme global: the preview decorator keys
// the CSS variables off it, so the `theme` arg alone rendered light.
export const OpenDark: Story = {
  args: { initiallyOpen: true, theme: "dark" },
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(document.documentElement.dataset.theme).toBe("dark");
    await expect(canvas.getByTestId("header-user-menu")).toBeVisible();
    const themeSwitch = canvas.getByTestId("user-menu-theme-toggle");
    await expect(themeSwitch).toHaveAttribute("role", "menuitemcheckbox");
    await expect(themeSwitch).toHaveAttribute("aria-checked", "true");
    await expect(themeSwitch).toHaveTextContent("Dark mode");
  },
};
export const PortugueseOpen: Story = {
  args: { initiallyOpen: true, locale: "pt-BR" },
  play: async ({ canvasElement }) => {
    const themeSwitch = within(canvasElement).getByTestId("user-menu-theme-toggle");
    await expect(themeSwitch).toHaveAttribute("aria-checked", "false");
    await expect(themeSwitch).toHaveTextContent("Modo escuro");
  },
};
export const PortugueseDarkOpen: Story = {
  args: { initiallyOpen: true, locale: "pt-BR", theme: "dark" },
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const themeSwitch = within(canvasElement).getByTestId("user-menu-theme-toggle");
    await expect(themeSwitch).toHaveAttribute("aria-checked", "true");
    await expect(themeSwitch).toHaveTextContent("Modo escuro");
  },
};
export const SingleName: Story = {
  args: { user: { ...USER, name: "Madonna", email: "madonna@example.com" } },
};
export const LongNameAndEmail: Story = {
  args: {
    initiallyOpen: true,
    user: {
      ...USER,
      name: "Ana Maria de Souza Ferreira",
      email: "ana.maria.de.souza.ferreira@example.com",
    },
  },
};
export const SigningOut: Story = { args: { initiallyOpen: true, signingOut: true } };
export const MobileOpen: Story = {
  args: { initiallyOpen: true },
  globals: { viewport: { value: "mobile" } },
};
export const MobileLongNameOpen: Story = {
  args: {
    initiallyOpen: true,
    user: {
      ...USER,
      name: "Ana Maria de Souza Ferreira",
      email: "ana.maria.de.souza.ferreira@example.com",
    },
  },
  globals: { viewport: { value: "mobile" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rect = canvas.getByTestId("header-user-menu").getBoundingClientRect();
    await expect(rect.left).toBeGreaterThanOrEqual(0);
    await expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
  },
};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
