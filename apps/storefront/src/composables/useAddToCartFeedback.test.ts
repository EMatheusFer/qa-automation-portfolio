import { ref } from "vue";
import { describe, expect, it, vi } from "vitest";
import type { CatalogProduct } from "../catalog/catalogApi";
import { useAddToCartFeedback } from "./useAddToCartFeedback";

const product = {
  id: "prod_headphones",
  slug: "aurora-wireless-headphones",
  name: { en: "Aurora Wireless Headphones", "pt-BR": "Fone sem fio Aurora" },
} as CatalogProduct;

describe("useAddToCartFeedback", () => {
  it("shows loading for the clicked product and a confirmation after", async () => {
    let resolveAdd: () => void = () => undefined;
    const add = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveAdd = resolve;
        }),
    );
    const feedback = useAddToCartFeedback(add, ref("en" as const));
    const pending = feedback.add(product, 1);
    expect(feedback.isAdding(product.id)).toBe(true);
    // Double-click while in flight is ignored.
    await expect(feedback.add(product, 1)).resolves.toBe(false);
    expect(add).toHaveBeenCalledOnce();
    resolveAdd();
    await expect(pending).resolves.toBe(true);
    expect(feedback.isAdding(product.id)).toBe(false);
    expect(feedback.feedback.value).toMatchObject({
      variant: "success",
      message: "Added 1 × Aurora Wireless Headphones to the cart.",
      nonce: 1,
    });
  });

  it("re-announces repeated adds by bumping the nonce", async () => {
    const feedback = useAddToCartFeedback(
      vi.fn(async () => undefined),
      ref("pt-BR" as const),
    );
    await feedback.add(product, 2);
    await feedback.add(product, 2);
    expect(feedback.feedback.value.nonce).toBe(2);
    expect(feedback.feedback.value.message).toContain("Fone sem fio Aurora");
  });

  it("surfaces failures as a danger message instead of swallowing them", async () => {
    const feedback = useAddToCartFeedback(
      vi.fn(async () => {
        throw new Error("offline");
      }),
      ref("en" as const),
    );
    await expect(feedback.add(product, 1)).resolves.toBe(false);
    expect(feedback.feedback.value.variant).toBe("danger");
    expect(feedback.feedback.value.message).toContain("could not add");
    expect(feedback.isAdding(product.id)).toBe(false);
  });
});
