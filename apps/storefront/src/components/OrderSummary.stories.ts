import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { resolveLine } from "../cart/cartLogic";
import { demoProducts } from "../catalog/demoCatalog";
import OrderSummary from "./OrderSummary.vue";

const lamp = demoProducts.find((p) => p.id === "prod_lamp")!;
const band = demoProducts.find((p) => p.id === "prod_band")!;

const meta = {
  title: "Components/OrderSummary",
  component: OrderSummary,
  tags: ["autodocs"],
  args: {
    locale: "en",
    lines: [resolveLine({ productId: lamp.id, slug: lamp.slug, quantity: 2 }, lamp)],
  },
  render: (args) => ({
    components: { OrderSummary },
    setup: () => ({ args }),
    template: `<div style="max-width:22rem"><OrderSummary v-bind="args" /></div>`,
  }),
} satisfies Meta<typeof OrderSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const FreeShipping: Story = {};
export const FlatShippingWithHint: Story = {
  args: { lines: [resolveLine({ productId: band.id, slug: band.slug, quantity: 1 }, band)] },
};
export const Portuguese: Story = { args: { locale: "pt-BR" } };
export const MobileCollapsed: Story = { globals: { viewport: { value: "mobile" } } };
export const PortugueseMobile: Story = {
  args: { locale: "pt-BR" },
  globals: { viewport: { value: "mobile" } },
};
