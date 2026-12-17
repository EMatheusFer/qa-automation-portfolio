import { computed, ref, watch, type ComputedRef, type Ref } from "vue";
import { useSession, type SessionStatus, type SessionStore } from "../auth/useSession";
import { catalogApi, type CatalogApi, type CatalogProduct } from "../catalog/catalogApi";
import { loadProduct } from "../catalog/demoCatalog";
import { cartApi, type CartApi } from "../cart/cartApi";
import {
  addGuestItem,
  cartTotals,
  GUEST_CART_STORAGE_KEY,
  parseGuestCart,
  resolveLine,
  serializeGuestCart,
  setGuestQuantity,
  type CartLine,
  type CartTotals,
  type GuestCartItem,
} from "../cart/cartLogic";

/**
 * Cart state for the whole store (module singleton, like the session).
 *
 * - Visitor: items persist in localStorage (`{productId, slug,
 *   quantity}` only) and resolve against the catalog/demo for current
 *   price and stock. Filling the cart never requires sign-in.
 * - Signed in: the account cart lives in the API. At sign-in the guest
 *   cart merges into it (sum capped at stock, out-of-stock kept as
 *   unavailable — the API rule) and the local copy is cleared only
 *   after the merge succeeds, so a network failure loses nothing.
 * - Sign-out returns to the (empty) guest cart: the account cart is
 *   never left visible to the next visitor on a shared browser.
 * - Session unavailable (API down): the guest cart stays usable locally
 *   and nothing is merged until the session is known again.
 */

export type CartMode = "guest" | "account";
export type CartStatus = "loading" | "ready" | "error";

export interface CartStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CartStoreDeps {
  api?: CartApi;
  catalog?: CatalogApi;
  storage?: CartStorage;
}

export interface CartStore {
  lines: Ref<CartLine[]>;
  mode: Ref<CartMode>;
  status: Ref<CartStatus>;
  /** True after a failed account operation; lines keep the last truth. */
  operationFailed: Ref<boolean>;
  totals: ComputedRef<CartTotals>;
  count: ComputedRef<number>;
  init: (session?: SessionStore) => void;
  add: (product: CatalogProduct, quantity?: number) => Promise<void>;
  setQuantity: (line: CartLine, quantity: number) => Promise<void>;
  remove: (line: CartLine) => Promise<void>;
  /** Undo a removal: puts the line back with its previous quantity. */
  restore: (line: CartLine) => Promise<void>;
  refresh: () => Promise<void>;
  clearOperationError: () => void;
}

function browserStorage(): CartStorage {
  return {
    getItem: (key) => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Private mode: the cart still works for this tab session.
      }
    },
    removeItem: (key) => {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // See setItem.
      }
    },
  };
}

export function createCartStore(deps: CartStoreDeps = {}): CartStore {
  const api = deps.api ?? cartApi;
  const catalog = deps.catalog ?? catalogApi;
  const storage = deps.storage ?? browserStorage();

  const lines = ref<CartLine[]>([]);
  const mode = ref<CartMode>("guest");
  const status = ref<CartStatus>("loading");
  const operationFailed = ref(false);
  const guestItems = ref<GuestCartItem[]>([]);
  // Product snapshots for guest resolution, seeded on add and refreshed
  // on load so price/stock stay current without refetching per edit.
  const snapshots = new Map<string, CatalogProduct>();
  let initialized = false;
  let generation = 0;

  const totals = computed(() => cartTotals(lines.value));
  // Header badge: total units in the cart, unavailable included —
  // the same number the cart summary shows (see cartTotals).
  const count = computed(() => totals.value.totalQuantity);

  function persistGuest(): void {
    if (guestItems.value.length === 0) storage.removeItem(GUEST_CART_STORAGE_KEY);
    else storage.setItem(GUEST_CART_STORAGE_KEY, serializeGuestCart(guestItems.value));
  }

  function renderGuest(): void {
    lines.value = guestItems.value.map((item) => resolveLine(item, snapshots.get(item.productId)));
  }

  async function loadGuest(): Promise<void> {
    const gen = ++generation;
    mode.value = "guest";
    guestItems.value = parseGuestCart(storage.getItem(GUEST_CART_STORAGE_KEY));
    renderGuest();
    status.value = "ready";
    // Refresh snapshots (current price/stock); unknown products stay
    // visible as not-found lines the user can remove.
    await Promise.all(
      guestItems.value.map(async (item) => {
        try {
          const { product } = await loadProduct(catalog, item.slug);
          if (product) snapshots.set(item.productId, product);
        } catch {
          // HTTP error: keep the last snapshot (or not-found) honestly.
        }
      }),
    );
    if (gen === generation && mode.value === "guest") renderGuest();
  }

  async function syncAccount(): Promise<void> {
    const gen = ++generation;
    mode.value = "account";
    status.value = "loading";
    const pendingGuest = parseGuestCart(storage.getItem(GUEST_CART_STORAGE_KEY));
    try {
      const accountLines =
        pendingGuest.length > 0 ? await api.merge(pendingGuest) : await api.get();
      if (gen !== generation) return;
      if (pendingGuest.length > 0) {
        // Cleared only after a successful merge: no lost items offline.
        guestItems.value = [];
        storage.removeItem(GUEST_CART_STORAGE_KEY);
      }
      lines.value = accountLines;
      status.value = "ready";
      operationFailed.value = false;
    } catch {
      if (gen !== generation) return;
      // Keep showing the guest lines (nothing was merged or lost) and
      // surface the failure; refresh() retries the merge.
      guestItems.value = pendingGuest;
      renderGuest();
      status.value = "error";
      operationFailed.value = true;
    }
  }

  function handleSession(statusValue: SessionStatus): void {
    if (statusValue === "authenticated") void syncAccount();
    else if (statusValue === "anonymous" || statusValue === "unavailable") void loadGuest();
    // "loading": wait for the first session answer.
  }

  function init(session: SessionStore = useSession()): void {
    if (initialized) return;
    initialized = true;
    handleSession(session.status.value);
    watch(session.status, handleSession);
  }

  async function accountOperation(operation: () => Promise<CartLine[]>): Promise<void> {
    try {
      lines.value = await operation();
      operationFailed.value = false;
      status.value = "ready";
    } catch (error) {
      operationFailed.value = true;
      throw error;
    }
  }

  async function add(product: CatalogProduct, quantity = 1): Promise<void> {
    if (mode.value === "account" && status.value !== "error") {
      await accountOperation(() => api.add(product.id, quantity));
      return;
    }
    snapshots.set(product.id, product);
    guestItems.value = addGuestItem(guestItems.value, product, quantity);
    persistGuest();
    renderGuest();
    status.value = "ready";
  }

  async function setQuantity(line: CartLine, quantity: number): Promise<void> {
    if (mode.value === "account" && status.value !== "error") {
      await accountOperation(() => api.setQuantity(line.productId, quantity));
      return;
    }
    guestItems.value = setGuestQuantity(guestItems.value, line.productId, quantity, line.stock);
    persistGuest();
    renderGuest();
  }

  async function remove(line: CartLine): Promise<void> {
    if (mode.value === "account" && status.value !== "error") {
      await accountOperation(() => api.remove(line.productId));
      return;
    }
    guestItems.value = guestItems.value.filter((item) => item.productId !== line.productId);
    persistGuest();
    renderGuest();
  }

  async function restore(line: CartLine): Promise<void> {
    if (mode.value === "account" && status.value !== "error") {
      // Not `api.add`: add rejects out-of-stock (409) and unknown
      // (404) products and caps insufficient lines at stock, so undo
      // would fail or silently shrink the line. Restore puts it back
      // exactly as removed, resolving as unavailable when it is.
      await accountOperation(() => api.restore(line.productId, line.quantity));
      return;
    }
    if (!guestItems.value.some((item) => item.productId === line.productId)) {
      guestItems.value = [
        ...guestItems.value,
        // A not-found guest line keeps its slug; fall back to the id
        // (catalog lookup accepts both) instead of dropping the undo.
        { productId: line.productId, slug: line.slug ?? line.productId, quantity: line.quantity },
      ];
      persistGuest();
      renderGuest();
    }
  }

  async function refresh(): Promise<void> {
    if (mode.value === "account") await syncAccount();
    else await loadGuest();
  }

  function clearOperationError(): void {
    operationFailed.value = false;
  }

  return {
    lines,
    mode,
    status,
    operationFailed,
    totals,
    count,
    init,
    add,
    setQuantity,
    remove,
    restore,
    refresh,
    clearOperationError,
  };
}

const cart = createCartStore();

export function useCart(): CartStore {
  return cart;
}
