import type { Meta, StoryObj } from "@storybook/vue3-vite";
import AdminProductForm from "./AdminProductForm.vue";

const empty = {
  slug: "",
  nameEn: "",
  namePt: "",
  descriptionEn: "",
  descriptionPt: "",
  category: "home" as const,
  price: "",
  stock: "",
  rating: "",
};

const meta = {
  title: "Components/AdminProductForm",
  component: AdminProductForm,
  tags: ["autodocs"],
  args: { initial: empty, locale: "en", submitLabel: "Create product" },
} satisfies Meta<typeof AdminProductForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Create: Story = {};
export const Edit: Story = {
  args: {
    submitLabel: "Save changes",
    initial: {
      slug: "halo-desk-lamp",
      nameEn: "Halo Desk Lamp",
      namePt: "Luminária de mesa Halo",
      descriptionEn: "Adjustable warm-to-cool light with a minimalist aluminium arm.",
      descriptionPt: "Luz ajustável de quente a fria com braço minimalista de alumínio.",
      category: "home",
      price: "59.99",
      stock: "42",
      rating: "4.6",
    },
  },
};
export const SlugTaken: Story = {
  args: { serverError: "A product with this slug already exists. Choose another slug." },
};
export const Portuguese: Story = { args: { locale: "pt-BR", submitLabel: "Criar produto" } };
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
export const SlugChangedWarning: Story = {
  args: {
    submitLabel: "Save changes",
    editingSlug: "halo-desk-lamp",
    initial: {
      slug: "halo-lamp-v2",
      nameEn: "Halo Desk Lamp",
      namePt: "Luminária de mesa Halo",
      descriptionEn: "Adjustable light.",
      descriptionPt: "Luz ajustável.",
      category: "home",
      price: "59.99",
      stock: "42",
      rating: "4.6",
    },
  },
};
export const Saving: Story = { args: { submitting: true } };
