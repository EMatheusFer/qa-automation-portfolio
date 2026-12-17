import { ref } from "vue";
import type { Meta, StoryObj } from "@storybook/vue3-vite";
import BasePagination from "./BasePagination.vue";

const meta = {
  title: "Components/BasePagination",
  component: BasePagination,
  tags: ["autodocs"],
  args: { page: 1, totalPages: 3, locale: "en" },
  render: (args) => ({
    components: { BasePagination },
    setup: () => ({ args, page: ref(Number(args.page ?? 1)) }),
    template: `<BasePagination v-bind="args" :page="page" @change="page = $event" />`,
  }),
} satisfies Meta<typeof BasePagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FirstPage: Story = {};
export const MiddlePage: Story = { args: { page: 2 } };
export const LastPage: Story = { args: { page: 3 } };
export const ManyPages: Story = { args: { page: 10, totalPages: 20 } };
export const ManyPagesStart: Story = { args: { page: 1, totalPages: 20 } };
export const ManyPagesEnd: Story = { args: { page: 20, totalPages: 20 } };
export const Portuguese: Story = { args: { page: 2, locale: "pt-BR" } };
export const Mobile: Story = {
  args: { page: 10, totalPages: 20 },
  globals: { viewport: { value: "mobile" } },
};
export const FocusVisible: Story = { parameters: { pseudo: { focusVisible: true } } };
