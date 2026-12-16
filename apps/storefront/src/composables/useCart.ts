import { ref, type Ref } from "vue";

/**
 * Placeholder cart counter shared by the header and the catalog until
 * the cart slice lands. Module singleton, like the session and locale.
 */
const count = ref(0);

export function useCart(): { count: Ref<number>; add: () => void } {
  function add() {
    count.value += 1;
  }
  return { count, add };
}
