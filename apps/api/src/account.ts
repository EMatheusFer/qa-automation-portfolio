/**
 * Saved account address: exactly one per user, isolated per test-run
 * namespace like auth/cart/orders. It is a convenience copy for
 * checkout prefill only — orders snapshot their own shipping address,
 * so editing or deleting this record never rewrites order history.
 */
export interface SavedAddress {
  fullName: string;
  addressLine: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export class AccountAddressStore {
  private readonly addressByUserId = new Map<string, SavedAddress>();

  get(userId: string): SavedAddress | null {
    const address = this.addressByUserId.get(userId);
    return address ? { ...address } : null;
  }

  /** Upsert: PUT creates the first address and replaces it afterwards. */
  put(userId: string, address: SavedAddress): SavedAddress {
    const saved = { ...address };
    this.addressByUserId.set(userId, saved);
    return { ...saved };
  }

  /** Idempotent delete: removing an absent address is still success. */
  delete(userId: string): void {
    this.addressByUserId.delete(userId);
  }

  purgeUser(userId: string): void {
    this.addressByUserId.delete(userId);
  }

  clear(): void {
    this.addressByUserId.clear();
  }
}

/** Isolated saved addresses per test-run namespace, LRU-capped. */
export class AccountAddressNamespaces {
  private readonly stores = new Map<string, AccountAddressStore>();

  constructor(private readonly maxNamespaces = 128) {}

  get(testRunId: string): AccountAddressStore {
    const existing = this.stores.get(testRunId);
    if (existing) {
      this.stores.delete(testRunId);
      this.stores.set(testRunId, existing);
      return existing;
    }
    const store = new AccountAddressStore();
    this.stores.set(testRunId, store);
    while (this.stores.size > this.maxNamespaces) {
      const oldest = this.stores.keys().next().value;
      if (oldest === undefined) break;
      this.stores.delete(oldest);
    }
    return store;
  }
}
