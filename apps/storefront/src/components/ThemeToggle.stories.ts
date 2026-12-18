import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, within } from "storybook/test";
import ThemeToggle from "./ThemeToggle.vue";
import type { Theme } from "../composables/useTheme";

const meta = {
  title: "Components/ThemeToggle",
  component: ThemeToggle,
  tags: ["autodocs"],
  args: { theme: "light", locale: "en" },
  render: (args) => ({
    components: { ThemeToggle },
    setup: () => {
      const theme = ref<Theme>(args.theme === "dark" ? "dark" : "light");
      const toggle = () => {
        theme.value = theme.value === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = theme.value;
      };
      return { theme, toggle, locale: args.locale ?? "en", menuItem: args.menuItem ?? false };
    },
    template: `<ThemeToggle :theme="theme" :locale="locale" :menu-item="menuItem" @toggle="toggle" />`,
  }),
} satisfies Meta<typeof ThemeToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

// Off (light): unchecked switch labelled Dark mode; clicking turns it on.
export const Light: Story = {
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("role", "switch");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(toggle).toHaveTextContent("Dark mode");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-checked", "true");
  },
};
// On (dark): checked switch; clicking turns it back off.
export const Dark: Story = {
  args: { theme: "dark" },
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("role", "switch");
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(toggle).toHaveTextContent("Dark mode");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  },
};
export const Portuguese: Story = {
  args: { locale: "pt-BR" },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(toggle).toHaveTextContent("Modo escuro");
  },
};
export const PortugueseDark: Story = {
  args: { theme: "dark", locale: "pt-BR" },
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(toggle).toHaveTextContent("Modo escuro");
  },
};
// As rendered inside the signed-in account menu (menuitemcheckbox).
export const MenuItem: Story = {
  args: { menuItem: true },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("role", "menuitemcheckbox");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  },
};
export const MenuItemDark: Story = {
  args: { menuItem: true, theme: "dark" },
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByTestId("theme-toggle");
    await expect(toggle).toHaveAttribute("role", "menuitemcheckbox");
    await expect(toggle).toHaveAttribute("aria-checked", "true");
  },
};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
