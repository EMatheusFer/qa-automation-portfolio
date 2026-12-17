import { ref, type Ref } from "vue";
import type { CatalogProduct } from "../catalog/catalogApi";
import { messages, type Locale } from "../i18n/messages";

/**
 * Add-to-cart feedback shared by home, catalog and product page:
 * per-product loading (the clicked button spins, double-clicks are
 * ignored), a visible confirmation with View cart / Checkout next to
 * the grid, and failures as an alert instead of a swallowed catch.
 * `nonce` bumps on every attempt so the live region re-announces even
 * when the same product is added twice in a row.
 */
export interface AddToCartFeedbackState {
  message: string;
  variant: "success" | "danger";
  nonce: number;
}

export interface AddToCartFeedback {
  addingIds: Ref<string[]>;
  feedback: Ref<AddToCartFeedbackState>;
  isAdding: (productId: string) => boolean;
  add: (product: CatalogProduct, quantity?: number) => Promise<boolean>;
}

export function useAddToCartFeedback(
  addToCart: (product: CatalogProduct, quantity: number) => Promise<void>,
  locale: Ref<Locale>,
): AddToCartFeedback {
  const addingIds = ref<string[]>([]);
  const feedback = ref<AddToCartFeedbackState>({ message: "", variant: "success", nonce: 0 });

  async function add(product: CatalogProduct, quantity = 1): Promise<boolean> {
    if (addingIds.value.includes(product.id)) return false;
    addingIds.value = [...addingIds.value, product.id];
    try {
      await addToCart(product, quantity);
      feedback.value = {
        message: messages[locale.value].product.added(quantity, product.name[locale.value]),
        variant: "success",
        nonce: feedback.value.nonce + 1,
      };
      return true;
    } catch {
      feedback.value = {
        message: messages[locale.value].cart.addError,
        variant: "danger",
        nonce: feedback.value.nonce + 1,
      };
      return false;
    } finally {
      addingIds.value = addingIds.value.filter((id) => id !== product.id);
    }
  }

  return {
    addingIds,
    feedback,
    isAdding: (productId) => addingIds.value.includes(productId),
    add,
  };
}
