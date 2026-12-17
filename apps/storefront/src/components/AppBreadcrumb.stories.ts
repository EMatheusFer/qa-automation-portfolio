import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { withMemoryRouter } from "../stories/withMemoryRouter";
import AppBreadcrumb from "./AppBreadcrumb.vue";

const meta = {
  title: "Components/Breadcrumb",
  component: AppBreadcrumb,
  tags: ["autodocs"],
  decorators: [withMemoryRouter],
  args: {
    label: "Breadcrumb",
    items: [
      { label: "Home", to: "/", testId: "breadcrumb-home" },
      { label: "Catalog", to: "/catalog", testId: "breadcrumb-catalog" },
      {
        label: "Audio",
        to: { path: "/catalog", query: { category: "audio" } },
        testId: "breadcrumb-category",
      },
      { label: "Aurora Wireless Headphones", testId: "breadcrumb-current" },
    ],
  },
} satisfies Meta<typeof AppBreadcrumb>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ProductTrail: Story = {};
export const Portuguese: Story = {
  args: {
    label: "Você está aqui",
    items: [
      { label: "Início", to: "/", testId: "breadcrumb-home" },
      { label: "Catálogo", to: "/catalog", testId: "breadcrumb-catalog" },
      { label: "Fone sem fio Aurora", testId: "breadcrumb-current" },
    ],
  },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
