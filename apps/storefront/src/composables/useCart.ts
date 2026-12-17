import { ref, type Ref } from "vue";

/**
 * Placeholder cart counter shared by the header and the catalog until
 * the cart slice lands. Module singleton, like the session and locale.
 * `add` takes a quantity so the product page can add several units at
 * once; non-positive or fractional amounts are ignored/truncated.
 */
const count = ref(0);

export function useCart(): { count: Ref<number>; add: (quantity?: number) => void } {
  function add(quantity = 1) {
    if (!Number.isFinite(quantity)) return;
    count.value += Math.max(0, Math.floor(quantity));
  }
  return { count, add };
}
