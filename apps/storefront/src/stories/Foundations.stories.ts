import type { Meta, StoryObj } from "@storybook/vue3-vite";
import FoundationsDocs from "./FoundationsDocs.vue";

const meta = {
  title: "Foundations/Design System",
  component: FoundationsDocs,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Monochrome grayscale tokens, IBM Plex typography and the 4px spacing scale. Switch light/dark with the Theme toolbar.",
      },
    },
  },
} satisfies Meta<typeof FoundationsDocs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};

export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const Desktop: Story = { globals: { viewport: { value: "desktop" } } };
