import type { Meta, StoryObj } from "@storybook/vue3-vite";
import CatalogSkeleton from "./CatalogSkeleton.vue";

const meta = {
  title: "Components/CatalogSkeleton",
  component: CatalogSkeleton,
  tags: ["autodocs"],
  args: { label: "Loading products…", count: 8 },
} satisfies Meta<typeof CatalogSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Portuguese: Story = { args: { label: "Carregando produtos…" } };
export const Mobile: Story = {
  args: { count: 4 },
  globals: { viewport: { value: "mobile" } },
};
export const ProductDetail: Story = { args: { variant: "detail", label: "Loading product…" } };
export const ProductDetailMobile: Story = {
  args: { variant: "detail", label: "Loading product…" },
  globals: { viewport: { value: "mobile" } },
};
