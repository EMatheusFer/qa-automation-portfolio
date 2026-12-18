import type { Meta, StoryObj } from "@storybook/vue3-vite";
import AccountAddressSection from "./AccountAddressSection.vue";

const address = {
  fullName: "Matheus Ferreira",
  addressLine: "Rua das Flores, 123",
  addressLine2: "Apto 42",
  city: "Teresópolis",
  state: "RJ",
  postalCode: "25960-000",
  country: "BR",
};

const meta = {
  title: "Components/AccountAddressSection",
  component: AccountAddressSection,
  tags: ["autodocs"],
  args: { locale: "en", status: "ready", address },
} satisfies Meta<typeof AccountAddressSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Saved: Story = {};
export const SavedPortuguese: Story = { args: { locale: "pt-BR" } };
export const Loading: Story = { args: { status: "loading", address: null } };
export const Empty: Story = { args: { address: null } };
export const EmptyPortuguese: Story = { args: { locale: "pt-BR", address: null } };
export const LoadError: Story = { args: { status: "error", address: null } };
export const AddForm: Story = { args: { address: null, initialMode: "form" } };
export const EditForm: Story = { args: { initialMode: "form" } };
export const EditFormPortuguese: Story = {
  args: { locale: "pt-BR", initialMode: "form" },
};
export const Submitting: Story = { args: { initialMode: "form", submitting: true } };
export const SaveError: Story = {
  args: { initialMode: "form", errorKind: "save", errorNonce: 1 },
};
export const ConfirmDelete: Story = { args: { initialMode: "confirm-delete" } };
export const DeleteError: Story = {
  args: { initialMode: "confirm-delete", errorKind: "delete", errorNonce: 1 },
};
export const JustSaved: Story = { args: { successKind: "saved", successNonce: 1 } };
export const JustDeleted: Story = {
  args: { address: null, successKind: "deleted", successNonce: 1 },
};
export const Mobile: Story = { globals: { viewport: { value: "mobile" } } };
