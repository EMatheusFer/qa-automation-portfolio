import type { AuthUser } from "../auth/authApi";
import { ADDRESS_COUNTRIES, type toAddressPayload } from "../checkout/validation";
import { API_BASE_URL } from "../lib/api";

/**
 * Client for the account profile + saved-address API. Personal state,
 * so no demo fallback: failures surface honestly and the screen keeps
 * whatever the user typed. The session cookie rides along with
 * `credentials: "include"`; JavaScript never sees a token.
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

export type SavedAddressPayload = ReturnType<typeof toAddressPayload>;

export class AccountApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Offending field for VALIDATION_ERROR answers, when named. */
  readonly field: string | undefined;

  constructor(status: number, code: string, message: string, field?: string) {
    super(message);
    this.name = "AccountApiError";
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export interface AccountApi {
  updateProfile(name: string): Promise<AuthUser>;
  getAddress(): Promise<SavedAddress | null>;
  saveAddress(address: SavedAddressPayload): Promise<SavedAddress>;
  deleteAddress(): Promise<void>;
}

type FetchFn = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseUser(payload: unknown): AuthUser | undefined {
  const user = isRecord(payload) && isRecord(payload.data) ? payload.data.user : undefined;
  if (
    isRecord(user) &&
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    typeof user.createdAt === "string" &&
    (user.role === "customer" || user.role === "admin")
  ) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      role: user.role,
    };
  }
  return undefined;
}

function parseAddress(value: unknown): SavedAddress | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const stringFields = ["fullName", "addressLine", "city", "state", "postalCode", "country"];
  if (stringFields.some((field) => typeof value[field] !== "string")) return undefined;
  if (value.addressLine2 !== undefined && typeof value.addressLine2 !== "string") return undefined;
  if (!(ADDRESS_COUNTRIES as readonly string[]).includes(value.country as string)) {
    return undefined;
  }
  return {
    fullName: value.fullName as string,
    addressLine: value.addressLine as string,
    ...(value.addressLine2 ? { addressLine2: value.addressLine2 as string } : {}),
    city: value.city as string,
    state: value.state as string,
    postalCode: value.postalCode as string,
    country: value.country as string,
  };
}

function parseValidationField(code: string, message: string): string | undefined {
  if (code !== "VALIDATION_ERROR") return undefined;
  return /^Invalid or missing value for "([A-Za-z][A-Za-z0-9_]*)"\.$/.exec(message)?.[1];
}

export function createAccountApi(
  fetchFn: FetchFn = (...args) => fetch(...args),
  baseUrl: string = API_BASE_URL,
): AccountApi {
  async function request(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers: init.body ? { "content-type": "application/json" } : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new AccountApiError(0, "NETWORK_ERROR", "Could not reach the server.");
    }
    if (!response.ok) {
      let code = "HTTP_ERROR";
      let message = `Request failed with status ${response.status}.`;
      try {
        const payload: unknown = await response.json();
        if (isRecord(payload) && isRecord(payload.error)) {
          if (typeof payload.error.code === "string") code = payload.error.code;
          if (typeof payload.error.message === "string") message = payload.error.message;
        }
      } catch {
        // Non-JSON error body: keep the generic code/message above.
      }
      throw new AccountApiError(
        response.status,
        code,
        message,
        parseValidationField(code, message),
      );
    }
    if (response.status === 204) return undefined;
    return response.json().catch(() => undefined);
  }

  function addressFrom(payload: unknown): SavedAddress | null {
    const address =
      isRecord(payload) && isRecord(payload.data) ? parseAddress(payload.data.address) : undefined;
    if (address === undefined) {
      throw new AccountApiError(200, "INVALID_RESPONSE", "Unexpected response from the server.");
    }
    return address;
  }

  return {
    async updateProfile(name) {
      const payload = await request("/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
      const user = parseUser(payload);
      if (!user) {
        throw new AccountApiError(200, "INVALID_RESPONSE", "Unexpected response from the server.");
      }
      return user;
    },
    async getAddress() {
      return addressFrom(await request("/api/account/address", { method: "GET" }));
    },
    async saveAddress(address) {
      const saved = addressFrom(
        await request("/api/account/address", {
          method: "PUT",
          body: JSON.stringify(address),
        }),
      );
      if (!saved) {
        throw new AccountApiError(200, "INVALID_RESPONSE", "Unexpected response from the server.");
      }
      return saved;
    },
    async deleteAddress() {
      await request("/api/account/address", { method: "DELETE" });
    },
  };
}

export const accountApi = createAccountApi();
