import { API_BASE_URL } from "../lib/api";

/**
 * Client for the authentication API (see the contract in the README).
 *
 * The session lives in an httpOnly cookie set by the API, so every call
 * sends `credentials: "include"` and the JavaScript never sees a token.
 * Unlike the catalog there is NO demo fallback here: if the API is down
 * the caller gets an honest `NETWORK_ERROR` and the screen says so —
 * a simulated login would be a lie in a QA portfolio.
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  role: "customer" | "admin";
}

export class AuthApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds: number | undefined;
  /**
   * Offending field for VALIDATION_ERROR answers, when the API names
   * one, so the screen can put the error on that field instead of a
   * generic form message.
   */
  readonly field: string | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfterSeconds?: number,
    field?: string,
  ) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.field = field;
  }
}

/** The API names the first invalid field: `Invalid or missing value for "email".` */
function parseValidationField(code: string, message: string): string | undefined {
  if (code !== "VALIDATION_ERROR") return undefined;
  return /^Invalid or missing value for "([A-Za-z][A-Za-z0-9_]*)"\.$/.exec(message)?.[1];
}

export interface AuthApi {
  register(input: { name: string; email: string; password: string }): Promise<AuthUser>;
  login(input: { email: string; password: string; rememberMe: boolean }): Promise<AuthUser>;
  logout(): Promise<void>;
  /** Current session user, or `null` when the API answers 401 (visitor). */
  me(): Promise<AuthUser | null>;
  forgotPassword(email: string): Promise<void>;
  resetPassword(input: { token: string; password: string }): Promise<void>;
}

type FetchFn = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseUser(payload: unknown, status: number): AuthUser {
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
  throw new AuthApiError(status, "INVALID_RESPONSE", "Unexpected response from the server.");
}

function parseRetryAfter(response: Response): number | undefined {
  const header = response.headers.get("retry-after");
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

export function createAuthApi(
  fetchFn: FetchFn = (...args) => fetch(...args),
  baseUrl: string = API_BASE_URL,
): AuthApi {
  async function request(path: string, init: RequestInit): Promise<Response> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers: init.body ? { "content-type": "application/json" } : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      // DNS, connection refused, CORS, timeout: from the screen's point of
      // view they are all "the server did not answer".
      throw new AuthApiError(0, "NETWORK_ERROR", "Could not reach the server.");
    }
    if (response.ok) return response;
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
    throw new AuthApiError(
      response.status,
      code,
      message,
      parseRetryAfter(response),
      parseValidationField(code, message),
    );
  }

  function post(path: string, body?: unknown): Promise<Response> {
    return request(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  return {
    async register(input) {
      const response = await post("/api/auth/register", input);
      return parseUser(await response.json().catch(() => undefined), response.status);
    },
    async login(input) {
      const response = await post("/api/auth/login", input);
      return parseUser(await response.json().catch(() => undefined), response.status);
    },
    async logout() {
      await post("/api/auth/logout");
    },
    async me() {
      try {
        const response = await request("/api/auth/me", { method: "GET" });
        return parseUser(await response.json().catch(() => undefined), response.status);
      } catch (error) {
        // 401 is the normal "visitor" answer, not a failure.
        if (error instanceof AuthApiError && error.status === 401) return null;
        throw error;
      }
    },
    async forgotPassword(email) {
      await post("/api/auth/password/forgot", { email });
    },
    async resetPassword(input) {
      await post("/api/auth/password/reset", input);
    },
  };
}

export const authApi = createAuthApi();
