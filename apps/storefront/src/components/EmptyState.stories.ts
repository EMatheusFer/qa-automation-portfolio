import type { Meta, StoryObj } from "@storybook/vue3-vite";
import EmptyState from "./EmptyState.vue";

const meta = {
  title: "Components/EmptyState",
  component: EmptyState,
  tags: ["autodocs"],
  args: {
    title: "No products match your filters",
    description: "Try a different search term or clear the filters to see the whole catalog.",
    actionLabel: "Clear filters",
    testId: "story-empty",
    actionTestId: "story-empty-action",
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoResults: Story = {};
export const EmptyCatalog: Story = {
  args: {
    title: "The catalog is empty",
    description: "There are no products to show right now.",
    actionLabel: undefined,
  },
};
export const TitleOnly: Story = {
  args: { description: undefined, actionLabel: undefined },
};
export const Portuguese: Story = {
  args: {
    title: "Nenhum produto corresponde aos filtros",
    description: "Tente outro termo de busca ou limpe os filtros para ver o catálogo inteiro.",
    actionLabel: "Limpar filtros",
  },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
