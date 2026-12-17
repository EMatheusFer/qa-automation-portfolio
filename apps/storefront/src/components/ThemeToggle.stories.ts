import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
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
      return { theme, toggle, locale: args.locale ?? "en" };
    },
    template: `<ThemeToggle :theme="theme" :locale="locale" @toggle="toggle" />`,
  }),
} satisfies Meta<typeof ThemeToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Light: Story = {};
export const Dark: Story = { args: { theme: "dark" }, globals: { theme: "dark" } };

export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const PortugueseDark: Story = {
  args: { theme: "dark", locale: "pt-BR" },
  globals: { theme: "dark" },
};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
