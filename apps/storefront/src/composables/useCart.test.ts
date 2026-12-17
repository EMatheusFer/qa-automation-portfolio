import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import type { SessionStatus, SessionStore } from "../auth/useSession";
import type { CatalogApi } from "../catalog/catalogApi";
import { demoProducts } from "../catalog/demoCatalog";
import type { CartApi } from "../cart/cartApi";
import { GUEST_CART_STORAGE_KEY, resolveLine, type GuestCartItem } from "../cart/cartLogic";
import { createCartStore, type CartStorage } from "./useCart";

const headphones = demoProducts.find((p) => p.id === "prod_headphones")!;

function memoryStorage(initial: GuestCartItem[] = []) {
  const map = new Map<string, string>();
  if (initial.length) map.set(GUEST_CART_STORAGE_KEY, JSON.stringify(initial));
  const storage: CartStorage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
  return { storage, map };
}

function fakeCatalog(): CatalogApi {
  return {
    list: vi.fn(async () => {
      throw new Error("unused");
    }),
    get: vi.fn(async (idOrSlug: string) => {
      const product = demoProducts.find((p) => p.slug === idOrSlug || p.id === idOrSlug);
      if (!product) throw new Error("not found");
      return product;
    }),
  };
}

function fakeSession(status: SessionStatus): SessionStore & { set: (s: SessionStatus) => void } {
  const statusRef = ref<SessionStatus>(status);
  return {
    status: statusRef,
    user: ref(null),
    init: vi.fn(async () => undefined),
    refresh: vi.fn(async () => undefined),
    signIn: vi.fn(),
    signOut: vi.fn(async () => undefined),
    clearLocal: vi.fn(),
    set: (s) => {
      statusRef.value = s;
    },
  };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

describe("cart store", () => {
  it("persists the guest cart and restores it resolved at current price", async () => {
    const { storage, map } = memoryStorage();
    const api = {
      get: vi.fn(),
      add: vi.fn(),
      setQuantity: vi.fn(),
      remove: vi.fn(),
      merge: vi.fn(),
    } as unknown as CartApi;
    const store = createCartStore({ api, catalog: fakeCatalog(), storage });
    store.init(fakeSession("anonymous"));
    await settle();
    await store.add(headphones, 2);
    expect(store.count.value).toBe(2);
    expect(JSON.parse(map.get(GUEST_CART_STORAGE_KEY)!)).toEqual([
      { productId: "prod_headphones", slug: "aurora-wireless-headphones", quantity: 2 },
    ]);

    const restored = createCartStore({ api, catalog: fakeCatalog(), storage });
    restored.init(fakeSession("anonymous"));
    await settle();
    expect(restored.lines.value[0]).toMatchObject({
      productId: "prod_headphones",
      quantity: 2,
      availability: "available",
      lineTotalCents: 25998,
    });
  });

  it("merges the guest cart at sign-in and clears local storage only on success", async () => {
    const guest = [{ productId: "prod_headphones", slug: headphones.slug, quantity: 2 }];
    const { storage, map } = memoryStorage(guest);
    const mergedLine = resolveLine(guest[0]!, headphones);
    const api = {
      get: vi.fn(async () => []),
      add: vi.fn(),
      setQuantity: vi.fn(),
      remove: vi.fn(),
      merge: vi.fn(async () => [mergedLine]),
    } as unknown as CartApi;
    const session = fakeSession("anonymous");
    const store = createCartStore({ api, catalog: fakeCatalog(), storage });
    store.init(session);
    await settle();
    session.set("authenticated");
    await settle();
    expect(api.merge).toHaveBeenCalledWith(guest);
    expect(store.mode.value).toBe("account");
    expect(store.lines.value).toEqual([mergedLine]);
    expect(map.has(GUEST_CART_STORAGE_KEY)).toBe(false);
  });

  it("keeps guest items when the merge fails and retries on refresh", async () => {
    const guest = [{ productId: "prod_headphones", slug: headphones.slug, quantity: 1 }];
    const { storage, map } = memoryStorage(guest);
    let failing = true;
    const api = {
      get: vi.fn(async () => []),
      add: vi.fn(),
      setQuantity: vi.fn(),
      remove: vi.fn(),
      merge: vi.fn(async () => {
        if (failing) throw new Error("down");
        return [resolveLine(guest[0]!, headphones)];
      }),
    } as unknown as CartApi;
    const session = fakeSession("authenticated");
    const store = createCartStore({ api, catalog: fakeCatalog(), storage });
    store.init(session);
    await settle();
    expect(store.status.value).toBe("error");
    expect(map.has(GUEST_CART_STORAGE_KEY)).toBe(true);
    expect(store.lines.value).toHaveLength(1);

    failing = false;
    await store.refresh();
    expect(store.status.value).toBe("ready");
    expect(map.has(GUEST_CART_STORAGE_KEY)).toBe(false);
  });

  it("sign-out returns to the empty guest cart, never leaking the account cart", async () => {
    const { storage } = memoryStorage();
    const accountLine = resolveLine(
      { productId: "prod_headphones", slug: headphones.slug, quantity: 3 },
      headphones,
    );
    const api = {
      get: vi.fn(async () => [accountLine]),
      add: vi.fn(),
      setQuantity: vi.fn(),
      remove: vi.fn(),
      merge: vi.fn(),
    } as unknown as CartApi;
    const session = fakeSession("authenticated");
    const store = createCartStore({ api, catalog: fakeCatalog(), storage });
    store.init(session);
    await settle();
    expect(store.lines.value).toHaveLength(1);
    session.set("anonymous");
    await settle();
    expect(store.mode.value).toBe("guest");
    expect(store.lines.value).toEqual([]);
  });
});
