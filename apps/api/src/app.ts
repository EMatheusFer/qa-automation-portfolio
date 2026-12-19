import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z } from "zod";
import {
  AuthNamespaces,
  REMEMBER_ME_TTL_MS,
  SESSION_TTL_MS,
  parseSessionCookie,
  serializeClearedSessionCookie,
  serializeSessionCookie,
  type AuthStore,
  type CreateUserResult,
  type PublicUser,
} from "./auth.js";
import {
  CatalogNamespaces,
  DEFAULT_TEST_RUN_ID,
  MAX_PRICE_CENTS,
  PRODUCT_CATEGORIES,
  PRODUCT_SORTS,
  queryProducts,
  type CatalogStore,
  type SeedScenario,
} from "./catalog.js";
import {
  CartNamespaces,
  MAX_CART_ITEMS,
  MAX_CART_QUANTITY,
  resolveCart,
  type CartStore,
  type ResolvedCart,
} from "./cart.js";
import { AccountAddressNamespaces } from "./account.js";
import {
  computeOrderTotals,
  OrderNamespaces,
  toPublicOrder,
  type Order,
  type OrderPayment,
  type ShippingAddress,
} from "./orders.js";

export interface BuildAppOptions {
  enableTestApi?: boolean;
  logger?: boolean;
  corsOrigins?: string[];
  /**
   * Injectable clock (milliseconds since epoch). Tests advance it to cover
   * session/token expiry and login lockout without sleeping; production
   * leaves it unset and gets the real clock.
   */
  now?: () => number;
  /** Force the Secure cookie attribute; defaults to on in production. */
  secureCookies?: boolean;
}

/**
 * Browser origins allowed by default: the local storefront (dev + preview)
 * and Storybook. Override with the CORS_ORIGINS env var (comma-separated).
 * Any other origin is refused instead of being reflected back.
 */
export const DEFAULT_CORS_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "http://localhost:6006",
  "http://127.0.0.1:6006",
];

const TEST_RUN_ID_HEADER = "x-test-run-id";
const testRunIdSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);

const seedBodySchema = z.object({
  scenario: z.enum(["default", "out-of-stock", "empty"]).default("default"),
});

// Auth bodies are strict: unknown fields are a client bug, not silently dropped.
// Passwords are capped at 128 chars so a giant input cannot make scrypt a DoS.
// The minimum is 8 with no symbol/uppercase rules, per the approved product rule.
const nameSchema = z.string().trim().min(1).max(100);
const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
// Min. 8 chars, but not whitespace-only: eight spaces meet the length
// rule while being a guessable non-password.
const newPasswordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine((password) => /\S/.test(password), { message: "Password must not be only spaces." });

const registerBodySchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});

// Login accepts any non-empty password: a short guess is a wrong credential
// (generic 401), not a validation error that hints at the password policy.
const loginBodySchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().default(false),
});

const forgotPasswordBodySchema = z.strictObject({ email: emailSchema });

const resetPasswordBodySchema = z.strictObject({
  token: z.string().min(1).max(200),
  password: newPasswordSchema,
});

// Test user seed may create an admin (the only admin path in this demo;
// the test API never runs in production). Public registration cannot.
const seedUserBodySchema = registerBodySchema.extend({
  role: z.enum(["customer", "admin"]).default("customer"),
});

// Admin product payloads: strict, bilingual, bounded like the catalog.
const localizedTextSchema = z.strictObject({
  en: z.string().trim().min(1).max(200),
  "pt-BR": z.string().trim().min(1).max(200),
});
const productSlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(100);
const adminProductBodySchema = z.strictObject({
  slug: productSlugSchema,
  name: localizedTextSchema,
  description: localizedTextSchema,
  category: z.enum(PRODUCT_CATEGORIES),
  priceCents: z.number().int().min(1).max(MAX_PRICE_CENTS),
  stock: z.number().int().min(0).max(100_000),
  rating: z.number().min(0).max(5),
});
const adminProductPatchSchema = adminProductBodySchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: "At least one field is required.",
  });

const testResetTokenBodySchema = z.strictObject({ email: emailSchema });

// Cart bodies are strict like auth. Quantity 0 on PUT removes the line;
// adding/merging requires at least one unit.
const cartQuantitySchema = z.number().int().min(0).max(MAX_CART_QUANTITY);
const setCartItemBodySchema = z.strictObject({ quantity: cartQuantitySchema });
// Undoing a removal restores the exact previous quantity (>= 1).
const restoreCartItemBodySchema = z.strictObject({
  quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
});
const addCartItemBodySchema = z.strictObject({
  productId: z.string().trim().min(1).max(100),
  quantity: z.number().int().min(1).max(MAX_CART_QUANTITY).default(1),
});
const profileBodySchema = z.strictObject({ name: nameSchema });

/** The eight checkout countries; saved addresses use the same list. */
export const ADDRESS_COUNTRIES = ["US", "BR", "PT", "ES", "DE", "GB", "CA", "AU"] as const;
const STATE_OPTIONAL_COUNTRIES = new Set(["PT", "ES", "DE", "GB"]);

/**
 * Postal address fields shared by checkout and the saved account
 * address, so the two can never drift: same lengths, same optional
 * line 2, same state rule (required only for US/BR/CA/AU), same
 * postal-code shape and same country list. Checkout adds the contact
 * email; a saved address deliberately does not store one (checkout
 * always prefills the session email).
 */
const addressFields = {
  fullName: nameSchema,
  addressLine: z.string().trim().min(1).max(200),
  // Optional line: "" (or whitespace) means absent, not invalid —
  // clients that always send the field must not fail validation.
  addressLine2: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => (value ? value : undefined)),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().max(100).default(""),
  postalCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,19}$/),
  country: z.string().trim().toUpperCase().pipe(z.enum(ADDRESS_COUNTRIES)),
};

function requireStateWhereExpected<T extends { country: string; state: string }>(address: T) {
  return STATE_OPTIONAL_COUNTRIES.has(address.country) || address.state.length > 0;
}

const savedAddressBodySchema = z.strictObject(addressFields).refine(requireStateWhereExpected, {
  message: "State is required for this country.",
  path: ["state"],
});

// Checkout: simulated card payment. The full card number never reaches
// the API — the storefront validates it locally (Luhn/expiry) and sends
// only last-4 + expiry, so there is no PAN to store, log or leak.
const checkoutBodySchema = z.strictObject({
  shippingAddress: z
    .strictObject({ ...addressFields, email: emailSchema })
    .refine(requireStateWhereExpected, {
      message: "State is required for this country.",
      path: ["state"],
    }),
  payment: z.strictObject({
    method: z.literal("card"),
    last4: z.string().regex(/^\d{4}$/),
    expiryMonth: z.number().int().min(1).max(12),
    expiryYear: z.number().int().min(2000).max(2100),
  }),
});

const mergeCartBodySchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        productId: z.string().trim().min(1).max(100),
        quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
      }),
    )
    .max(MAX_CART_ITEMS),
});

/**
 * Product list query. Strict on purpose: an unknown parameter, a repeated
 * parameter (parsed as an array), a non-integer page or an out-of-range
 * price is a client bug and answers the standard 400 shape instead of
 * silently serving a different page than the one asked for. Integer
 * parameters must be plain decimal digits — `page=1.5`, `page=1e2` and
 * `page=` are invalid, not coerced.
 *
 * `pageSize` is the canonical page-size parameter; `perPage` is the
 * original name kept as a deprecated alias. Sending both with different
 * values is ambiguous and rejected.
 */
function integerParam(min: number, max: number) {
  return z
    .string()
    .regex(/^(0|[1-9]\d*)$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));
}

const productQuerySchema = z
  .strictObject({
    // An empty/whitespace search is "no search", not an error.
    search: z
      .string()
      .trim()
      .max(100)
      .optional()
      .transform((value) => (value ? value : undefined)),
    category: z.enum(PRODUCT_CATEGORIES).optional(),
    minPriceCents: integerParam(0, MAX_PRICE_CENTS).optional(),
    maxPriceCents: integerParam(0, MAX_PRICE_CENTS).optional(),
    sort: z.enum(PRODUCT_SORTS).default("relevance"),
    locale: z.enum(["en", "pt-BR"]).default("en"),
    page: integerParam(1, 10_000).default(1),
    pageSize: integerParam(1, 50).optional(),
    perPage: integerParam(1, 50).optional(),
  })
  .superRefine((query, ctx) => {
    if (
      query.minPriceCents !== undefined &&
      query.maxPriceCents !== undefined &&
      query.minPriceCents > query.maxPriceCents
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["minPriceCents"],
        message: "minPriceCents must not exceed maxPriceCents.",
      });
    }
    if (
      query.pageSize !== undefined &&
      query.perPage !== undefined &&
      query.pageSize !== query.perPage
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["pageSize"],
        message: "pageSize and perPage disagree.",
      });
    }
  });

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/**
 * Validation failure in the standard error shape. The message names the first
 * offending field so a form can highlight it, but never echoes the submitted
 * value — a rejected password must not end up in a response or a log. Field
 * names are echoed only when identifier-like: an unknown field name is
 * attacker-controlled text, and reflecting it verbatim would put arbitrary
 * markup/log content in the error. Anything else gets the generic message.
 */
const ECHOABLE_FIELD_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

function validationErrorBody(error: z.ZodError, code = "VALIDATION_ERROR") {
  const issue = error.issues[0];
  const field =
    issue?.path[issue.path.length - 1] ??
    (issue?.code === "unrecognized_keys" ? issue.keys[0] : undefined);
  const message =
    typeof field === "string" && ECHOABLE_FIELD_NAME.test(field)
      ? `Invalid or missing value for "${field}".`
      : code === "INVALID_QUERY"
        ? "Invalid product query parameters."
        : "Invalid request body.";
  return errorBody(code, message);
}

/**
 * Whether a checkout retry carrying an already-used Idempotency-Key is
 * the same purchase as the stored order: same shipping address, same
 * payment summary, and — when the cart has items again — the same lines.
 * An empty cart is the normal retry shape (the first checkout cleared
 * it), so it cannot contradict the stored order; a refilled cart with
 * different lines is a different purchase reusing the key. Prices are
 * deliberately not compared: the order snapshot is what was charged,
 * and a catalog price change between attempts must not turn a retry
 * into a conflict.
 */
function isSamePurchase(
  order: Order,
  shippingAddress: ShippingAddress,
  payment: OrderPayment,
  cart: ResolvedCart,
): boolean {
  const address = order.shippingAddress;
  const sameAddress =
    address.fullName === shippingAddress.fullName &&
    address.email === shippingAddress.email &&
    address.addressLine === shippingAddress.addressLine &&
    (address.addressLine2 ?? undefined) === (shippingAddress.addressLine2 ?? undefined) &&
    address.city === shippingAddress.city &&
    address.state === shippingAddress.state &&
    address.postalCode === shippingAddress.postalCode &&
    address.country === shippingAddress.country;
  const samePayment =
    order.payment.method === payment.method &&
    order.payment.last4 === payment.last4 &&
    order.payment.expiryMonth === payment.expiryMonth &&
    order.payment.expiryYear === payment.expiryYear;
  if (!sameAddress || !samePayment) return false;
  if (cart.items.length === 0) return true;
  const lines = (items: { productId: string; quantity: number }[]) =>
    items
      .map((item) => `${item.productId}:${item.quantity}`)
      .sort()
      .join(",");
  return lines(cart.items) === lines(order.items);
}

function parseCorsOrigins(options: BuildAppOptions): string[] {
  if (options.corsOrigins) return options.corsOrigins;
  const fromEnv = process.env.CORS_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_CORS_ORIGINS;
}

/**
 * The test API (seed/reset/purge) is off by default. It only turns on with an
 * explicit opt-in (option or ENABLE_TEST_API=true) and never in production,
 * even if the env var leaks into a production environment.
 */
function resolveTestApi(options: BuildAppOptions): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return options.enableTestApi ?? process.env.ENABLE_TEST_API === "true";
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false });

  // An empty body with `Content-Type: application/json` is a common HTTP
  // client pattern (axios/fetch wrappers that always set the header), not
  // malformed JSON. Fastify's default parser rejects it with 400 before
  // the handler runs — which once made logout fail while keeping the
  // session alive. Treat an empty/whitespace body as "no body" (handlers
  // that need fields then answer their normal validation 400; body-less
  // routes like logout and the DELETEs just work). Genuinely malformed
  // JSON still answers an honest 400 through the error handler below.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_request, body, done) => {
    const text = typeof body === "string" ? body : "";
    if (text.trim() === "") {
      done(null, undefined);
      return;
    }
    try {
      done(null, JSON.parse(text) as unknown);
    } catch {
      const error = new Error("Invalid JSON body.") as Error & { statusCode: number };
      error.statusCode = 400;
      done(error, undefined);
    }
  });
  const namespaces = new CatalogNamespaces();
  const enableTestApi = resolveTestApi(options);
  // Plain reset tokens exist only behind the test API (never in production).
  const authNamespaces = new AuthNamespaces(enableTestApi);
  const cartNamespaces = new CartNamespaces();
  const orderNamespaces = new OrderNamespaces();
  const accountAddressNamespaces = new AccountAddressNamespaces();
  const corsOrigins = parseCorsOrigins(options);
  const now = options.now ?? Date.now;
  const secureCookies = options.secureCookies ?? process.env.NODE_ENV === "production";

  await app.register(cors, {
    origin: (origin, callback) => {
      // Non-browser clients (curl, Cypress/Playwright request) send no Origin.
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    // The session cookie requires credentialed CORS; the allowlist above is
    // what keeps that safe — an arbitrary origin is never reflected.
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type", TEST_RUN_ID_HEADER, "idempotency-key"],
    // Retry-After must be exposed or the browser hides the login-lockout
    // wait time from cross-origin fetch, and the login screen cannot tell
    // the user how long to wait.
    exposedHeaders: [TEST_RUN_ID_HEADER, "retry-after"],
  });

  // Baseline response headers: JSON must never be MIME-sniffed into
  // something else, and private payloads (session, account, cart,
  // orders, admin, test API) must never sit in a shared/browser cache.
  // The public catalog stays cacheable.
  const PRIVATE_PATH_PREFIXES = [
    "/api/auth/",
    "/api/account/",
    "/api/cart",
    "/api/orders",
    "/api/admin/",
    "/api/test/",
  ];
  app.addHook("onRequest", async (request, reply) => {
    reply.header("x-content-type-options", "nosniff");
    const path = request.url.split("?")[0] ?? "";
    if (PRIVATE_PATH_PREFIXES.some((prefix) => path.startsWith(prefix))) {
      reply.header("cache-control", "no-store");
    }
  });

  /**
   * CSRF defense in depth, on top of SameSite=Lax and the CORS allowlist:
   * a state-changing request that carries an Origin header from outside the
   * allowlist is refused outright instead of being processed without CORS
   * headers (which only stops the caller from reading the response, not
   * the state change itself). Requests without Origin — curl and the
   * Cypress/Playwright request APIs — are unaffected, as are safe methods
   * and CORS preflights.
   */
  const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
  app.addHook("onRequest", async (request, reply) => {
    if (!STATE_CHANGING_METHODS.has(request.method)) return;
    const origin = request.headers.origin;
    if (origin === undefined) return;
    if (typeof origin !== "string" || !corsOrigins.includes(origin)) {
      return reply.code(403).send(errorBody("FORBIDDEN_ORIGIN", "Origin not allowed."));
    }
  });

  if (enableTestApi) {
    app.log.warn(
      "Test API enabled: /api/test/* endpoints (seed/reset/purge, user seed/purge, " +
        "password reset token) are exposed. Never enable this outside local/CI test runs.",
    );
  }

  /**
   * Resolves the request's test-run namespace id, shared by the catalog and
   * auth stores. Sends a 400 and returns undefined when the header is invalid.
   *
   * Namespaces are a test-only feature: with the test API disabled (always
   * the case in production) the header is ignored entirely — public routes
   * always use the default namespace, never create a namespace, never error
   * on a malformed value and never echo the received value back.
   */
  function namespaceFor(request: FastifyRequest, reply: FastifyReply): string | undefined {
    if (!enableTestApi) {
      return DEFAULT_TEST_RUN_ID;
    }
    const header = request.headers[TEST_RUN_ID_HEADER];
    if (header === undefined) {
      reply.header(TEST_RUN_ID_HEADER, DEFAULT_TEST_RUN_ID);
      return DEFAULT_TEST_RUN_ID;
    }
    const parsed = testRunIdSchema.safeParse(header);
    if (!parsed.success) {
      void reply
        .code(400)
        .send(
          errorBody(
            "INVALID_TEST_RUN_ID",
            "Header x-test-run-id must be 1-64 characters: letters, digits, '-' or '_', " +
              "starting with a letter or digit.",
          ),
        );
      return undefined;
    }
    reply.header(TEST_RUN_ID_HEADER, parsed.data);
    return parsed.data;
  }

  function catalogFor(request: FastifyRequest, reply: FastifyReply): CatalogStore | undefined {
    const namespace = namespaceFor(request, reply);
    return namespace === undefined ? undefined : namespaces.get(namespace);
  }

  function authFor(request: FastifyRequest, reply: FastifyReply): AuthStore | undefined {
    const namespace = namespaceFor(request, reply);
    return namespace === undefined ? undefined : authNamespaces.get(namespace);
  }

  /**
   * Resolves catalog + auth + cart stores for one namespace in a single
   * header parse (calling the per-store helpers would echo the header
   * repeatedly and could split state if it changed mid-request).
   */
  function storesFor(request: FastifyRequest, reply: FastifyReply) {
    const namespace = namespaceFor(request, reply);
    if (namespace === undefined) return undefined;
    return {
      namespace,
      catalog: namespaces.get(namespace),
      auth: authNamespaces.get(namespace),
      cart: cartNamespaces.get(namespace),
      orders: orderNamespaces.get(namespace),
      accountAddress: accountAddressNamespaces.get(namespace),
    };
  }

  /** Signed-in user for the request, or sends the standard 401. */
  function requireUser(
    request: FastifyRequest,
    reply: FastifyReply,
    auth: AuthStore,
  ): PublicUser | undefined {
    const token = parseSessionCookie(request.headers.cookie);
    const user = token ? auth.userForSession(token, now()) : undefined;
    if (!user) {
      if (token) reply.header("set-cookie", serializeClearedSessionCookie(secureCookies));
      void reply.code(401).send(errorBody("UNAUTHORIZED", "Authentication required."));
      return undefined;
    }
    return user;
  }

  /** Signed-in admin, or sends 401 (visitor) / 403 (customer). */
  function requireAdmin(request: FastifyRequest, reply: FastifyReply, auth: AuthStore) {
    const user = requireUser(request, reply, auth);
    if (!user) return undefined;
    if (user.role !== "admin") {
      void reply.code(403).send(errorBody("FORBIDDEN", "Admin access required."));
      return undefined;
    }
    return user;
  }

  function resolvedCartFor(catalog: CatalogStore, cart: CartStore, userId: string): ResolvedCart {
    const productsById = new Map(catalog.list().map((product) => [product.id, product]));
    return resolveCart(cart.itemsFor(userId), productsById);
  }

  /**
   * Sets the session cookie. Without rememberMe it is a browser-session
   * cookie (no Max-Age) backed by a 7-day server session; with rememberMe it
   * persists for 30 days, matching the server-side expiry. See auth.ts.
   */
  function setSessionCookie(reply: FastifyReply, token: string, rememberMe: boolean): void {
    reply.header(
      "set-cookie",
      serializeSessionCookie(token, {
        maxAgeSeconds: rememberMe ? REMEMBER_ME_TTL_MS / 1000 : undefined,
        secure: secureCookies,
      }),
    );
  }

  /**
   * Shared failure answer for register and test user seed: 409 for a taken
   * email, and a retryable 503 when a namespace reset interrupted the
   * registration mid-hash (the account was not created; see auth.ts).
   */
  function sendCreateUserFailure(
    reply: FastifyReply,
    result: Exclude<CreateUserResult, { status: "created" }>,
  ): FastifyReply {
    if (result.status === "duplicate") {
      return reply
        .code(409)
        .send(errorBody("EMAIL_ALREADY_REGISTERED", "An account with this email already exists."));
    }
    return reply
      .code(503)
      .send(errorBody("REGISTRATION_ABORTED", "Registration was interrupted. Please try again."));
  }

  app.get("/health", async () => ({
    data: { status: "ok", service: "qa-portfolio-api" },
  }));

  app.get("/api/products", async (request, reply) => {
    const catalog = catalogFor(request, reply);
    if (!catalog) return reply;

    const parsed = productQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error, "INVALID_QUERY"));
    }

    const { pageSize, perPage, ...query } = parsed.data;
    const page = queryProducts(catalog.list(), {
      ...query,
      pageSize: pageSize ?? perPage ?? 12,
    });
    // `perPage` mirrors `pageSize` in the metadata while the deprecated
    // alias exists, so old clients reading meta.perPage keep working.
    return { data: page.data, meta: { ...page.meta, perPage: page.meta.pageSize } };
  });

  app.get<{ Params: { idOrSlug: string } }>("/api/products/:idOrSlug", async (request, reply) => {
    const catalog = catalogFor(request, reply);
    if (!catalog) return reply;

    // A renamed product keeps its old slug as an alias: answer a
    // permanent redirect to the canonical slug instead of a 404, so old
    // links (and the storefront URL) land on the current address.
    const canonicalSlug = catalog.resolveSlugAlias(request.params.idOrSlug);
    if (canonicalSlug) {
      return reply
        .code(308)
        .header("location", `/api/products/${canonicalSlug}`)
        .send({ data: { slug: canonicalSlug } });
    }
    const product = catalog.findByIdOrSlug(request.params.idOrSlug);
    if (!product) {
      return reply.code(404).send(errorBody("PRODUCT_NOT_FOUND", "Product not found."));
    }
    return { data: product };
  });

  // --- Authentication -------------------------------------------------------
  // Accounts are active immediately (no email confirmation) and registration
  // also signs the user in. Passwords/hashes never appear in any response.

  app.post("/api/auth/register", async (request, reply) => {
    const auth = authFor(request, reply);
    if (!auth) return reply;

    const parsed = registerBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const { name, email, password } = parsed.data;
    const result = await auth.createUser(name, email, password, now());
    if (result.status !== "created") {
      return sendCreateUserFailure(reply, result);
    }
    const sessionToken = auth.createSession(result.user.id, SESSION_TTL_MS, now());
    if (sessionToken === undefined) {
      return sendCreateUserFailure(reply, { status: "aborted" });
    }
    setSessionCookie(reply, sessionToken, false);
    return reply.code(201).send({ data: { user: result.user } });
  });

  app.post("/api/auth/login", async (request, reply) => {
    const auth = authFor(request, reply);
    if (!auth) return reply;

    const parsed = loginBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const { email, password, rememberMe } = parsed.data;
    const result = await auth.login(email, password, rememberMe, now());
    if (result.status === "locked") {
      return reply
        .code(429)
        .header("retry-after", String(result.retryAfterSeconds))
        .send(
          errorBody(
            "TOO_MANY_ATTEMPTS",
            "Too many failed login attempts. Please wait before trying again.",
          ),
        );
    }
    if (result.status === "invalid") {
      // One generic message for wrong password and unknown email alike.
      return reply.code(401).send(errorBody("INVALID_CREDENTIALS", "Invalid email or password."));
    }
    setSessionCookie(reply, result.sessionToken, rememberMe);
    return { data: { user: result.user } };
  });

  // Logout is 204: it invalidates the server session and clears the cookie.
  // It succeeds even without a session, so clients can call it unconditionally.
  app.post("/api/auth/logout", async (request, reply) => {
    const auth = authFor(request, reply);
    if (!auth) return reply;

    auth.logout(parseSessionCookie(request.headers.cookie));
    reply.header("set-cookie", serializeClearedSessionCookie(secureCookies));
    return reply.code(204).send();
  });

  app.get("/api/auth/me", async (request, reply) => {
    const auth = authFor(request, reply);
    if (!auth) return reply;

    const token = parseSessionCookie(request.headers.cookie);
    const user = token ? auth.userForSession(token, now()) : undefined;
    if (!user) {
      // Drop a dead cookie instead of letting the browser keep sending it.
      if (token) reply.header("set-cookie", serializeClearedSessionCookie(secureCookies));
      return reply.code(401).send(errorBody("UNAUTHORIZED", "Authentication required."));
    }
    return { data: { user } };
  });

  app.post("/api/auth/password/forgot", async (request, reply) => {
    const auth = authFor(request, reply);
    if (!auth) return reply;

    const parsed = forgotPasswordBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    auth.requestPasswordReset(parsed.data.email, now());
    // Always the same answer, whether or not the email is registered, so
    // the endpoint cannot enumerate accounts. The wording is deliberately
    // honest about this slice: there is no email delivery yet, so it says a
    // token was created instead of claiming a link was sent. Until email
    // delivery lands, the token is only retrievable through the test API;
    // it is never in this response.
    return {
      data: {
        message: "If an account exists for this email, a password reset token has been created.",
      },
    };
  });

  app.post("/api/auth/password/reset", async (request, reply) => {
    const auth = authFor(request, reply);
    if (!auth) return reply;

    const parsed = resetPasswordBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const ok = await auth.resetPassword(parsed.data.token, parsed.data.password, now());
    if (!ok) {
      return reply
        .code(400)
        .send(errorBody("INVALID_RESET_TOKEN", "Invalid or expired password reset token."));
    }
    // No auto-login: every session was invalidated, the user signs in again.
    return { data: { message: "Password has been reset." } };
  });

  // --- Cart (account) -----------------------------------------------------
  // Guests keep their cart in the browser and merge it here at sign-in.
  // Prices/stock are resolved at read time: current price always, and an
  // out-of-stock or removed product stays visible as unavailable.

  app.get("/api/cart", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    return { data: { cart: resolvedCartFor(stores.catalog, stores.cart, user.id) } };
  });

  app.post("/api/cart/items", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    const parsed = addCartItemBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const product = stores.catalog.findByIdOrSlug(parsed.data.productId);
    if (!product) {
      return reply.code(404).send(errorBody("PRODUCT_NOT_FOUND", "Product not found."));
    }
    if (product.stock <= 0) {
      return reply.code(409).send(errorBody("OUT_OF_STOCK", "This product is out of stock."));
    }
    stores.cart.addItem(user.id, product.id, parsed.data.quantity, product.stock);
    return { data: { cart: resolvedCartFor(stores.catalog, stores.cart, user.id) } };
  });

  app.put<{ Params: { productId: string } }>(
    "/api/cart/items/:productId",
    async (request, reply) => {
      const stores = storesFor(request, reply);
      if (!stores) return reply;
      const user = requireUser(request, reply, stores.auth);
      if (!user) return reply;
      const parsed = setCartItemBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(validationErrorBody(parsed.error));
      }
      const { quantity } = parsed.data;
      if (quantity > 0) {
        const product = stores.catalog.findByIdOrSlug(request.params.productId);
        const storedId = product?.id ?? request.params.productId;
        // Lowering a line that already sits above the current stock
        // (or whose product sold out / was removed after it entered
        // the cart) always succeeds: moving towards availability must
        // never be blocked step by step (5 -> 4 -> 3 -> 2 at stock 2).
        // Re-setting the quantity the line already has is likewise a
        // no-op success, even when the line is currently unavailable:
        // PUT is idempotent, so a retry must not turn into a 409.
        // Only growing a line — or creating one — is stock-checked.
        const isReductionOrSame = quantity <= stores.cart.quantityOf(user.id, storedId);
        if (!isReductionOrSame) {
          if (!product) {
            return reply.code(404).send(errorBody("PRODUCT_NOT_FOUND", "Product not found."));
          }
          if (product.stock <= 0) {
            return reply.code(409).send(errorBody("OUT_OF_STOCK", "This product is out of stock."));
          }
          if (quantity > product.stock) {
            return reply
              .code(409)
              .send(errorBody("INSUFFICIENT_STOCK", "Quantity exceeds the available stock."));
          }
        }
        stores.cart.setItem(user.id, storedId, quantity);
      } else {
        // Removing never requires the product to still exist.
        stores.cart.removeItem(user.id, request.params.productId);
      }
      return { data: { cart: resolvedCartFor(stores.catalog, stores.cart, user.id) } };
    },
  );

  app.delete<{ Params: { productId: string } }>(
    "/api/cart/items/:productId",
    async (request, reply) => {
      const stores = storesFor(request, reply);
      if (!stores) return reply;
      const user = requireUser(request, reply, stores.auth);
      if (!user) return reply;
      stores.cart.removeItem(user.id, request.params.productId);
      return { data: { cart: resolvedCartFor(stores.catalog, stores.cart, user.id) } };
    },
  );

  // Undo a removal: restore the line exactly as it was, resolving as
  // unavailable when the product sold out, stock dropped below the
  // quantity, or the product is gone. `POST /items` cannot do this —
  // it rightly rejects out-of-stock/unknown products and caps at
  // stock, which would lose or silently shrink the removed line.
  // Deliberately no tombstone: the server does not record removals or
  // demand proof one happened, it trusts the client's quantity
  // (bounded by the schema). That is safe here because restore only
  // ever writes to the caller's own cart, an unavailable line is
  // never charged (checkout refuses it), and the guest-cart merge
  // already lets a client put unavailable lines in its own cart the
  // same way — a tombstone would add state and expiry rules to
  // protect against a user editing their own cart.
  app.post<{ Params: { productId: string } }>(
    "/api/cart/items/:productId/restore",
    async (request, reply) => {
      const stores = storesFor(request, reply);
      if (!stores) return reply;
      const user = requireUser(request, reply, stores.auth);
      if (!user) return reply;
      const parsed = restoreCartItemBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(validationErrorBody(parsed.error));
      }
      const product = stores.catalog.findByIdOrSlug(request.params.productId);
      stores.cart.restoreItem(
        user.id,
        product?.id ?? request.params.productId,
        parsed.data.quantity,
      );
      return { data: { cart: resolvedCartFor(stores.catalog, stores.cart, user.id) } };
    },
  );

  // Guest cart merge at sign-in: equal items sum capped at stock,
  // out-of-stock/unknown items stay and resolve as unavailable.
  app.post("/api/cart/merge", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    const parsed = mergeCartBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const stockByProductId = new Map(
      stores.catalog.list().map((product) => [product.id, product.stock]),
    );
    stores.cart.merge(user.id, parsed.data.items, stockByProductId);
    return { data: { cart: resolvedCartFor(stores.catalog, stores.cart, user.id) } };
  });

  // --- Account profile / saved address -----------------------------------
  // Both are scoped to the session user: there is no user id in the
  // path or body to tamper with, and another user's data is simply
  // unreachable. The saved address only prefills checkout; placing an
  // order never writes it back, and orders snapshot their own address.

  app.patch("/api/account/profile", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    const parsed = profileBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const updated = stores.auth.updateName(user.id, parsed.data.name);
    if (!updated) {
      return reply.code(401).send(errorBody("UNAUTHORIZED", "Authentication required."));
    }
    return { data: { user: updated } };
  });

  app.get("/api/account/address", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    return { data: { address: stores.accountAddress.get(user.id) } };
  });

  app.put("/api/account/address", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    const parsed = savedAddressBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    return { data: { address: stores.accountAddress.put(user.id, parsed.data) } };
  });

  app.delete("/api/account/address", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    stores.accountAddress.delete(user.id);
    return reply.code(204).send();
  });

  // --- Checkout / orders --------------------------------------------------
  // Identification is mandatory: checkout and orders require the session.
  // Payment is simulated (no gateway, no cost, no full card number).

  app.post("/api/orders", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;

    // Safe retries: a repeated Idempotency-Key returns the original
    // order instead of charging stock twice for one checkout — but only
    // for the *same* purchase. Reusing the key with a different payload
    // or a different cart is a client bug and answers an explicit 409
    // instead of silently pretending the new purchase happened (the
    // Stripe-style contract). A key only exists once an order was
    // created, so a checkout refused by validation/stock checks never
    // burns the key: fixing the problem and retrying with it works.
    const idempotencyKey = request.headers["idempotency-key"];
    if (
      idempotencyKey !== undefined &&
      (typeof idempotencyKey !== "string" ||
        !/^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/.test(idempotencyKey))
    ) {
      return reply
        .code(400)
        .send(errorBody("INVALID_IDEMPOTENCY_KEY", "Invalid Idempotency-Key header."));
    }

    const parsed = checkoutBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    const { shippingAddress, payment } = parsed.data;

    if (idempotencyKey) {
      const existing = stores.orders.findByIdempotencyKey(user.id, idempotencyKey);
      if (existing) {
        const cart = resolvedCartFor(stores.catalog, stores.cart, user.id);
        if (!isSamePurchase(existing, shippingAddress, payment, cart)) {
          return reply
            .code(409)
            .send(
              errorBody(
                "IDEMPOTENCY_KEY_REUSED",
                "This Idempotency-Key was already used for a different purchase. " +
                  "Use a new key for a new checkout.",
              ),
            );
        }
        return reply.code(200).send({ data: { order: toPublicOrder(existing) } });
      }
    }
    const expiryEnd = Date.UTC(payment.expiryYear, payment.expiryMonth, 1);
    if (expiryEnd <= now()) {
      return reply
        .code(400)
        .send(errorBody("CARD_EXPIRED", "The card expiry date is in the past."));
    }
    const cart = resolvedCartFor(stores.catalog, stores.cart, user.id);
    if (cart.items.length === 0) {
      return reply.code(409).send(errorBody("EMPTY_CART", "The cart is empty."));
    }
    if (cart.unavailableCount > 0) {
      return reply
        .code(409)
        .send(
          errorBody(
            "CART_HAS_UNAVAILABLE",
            "The cart has unavailable items. Remove them or lower the quantity.",
          ),
        );
    }
    const lines = cart.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));
    if (!stores.catalog.decrementStock(lines)) {
      return reply
        .code(409)
        .send(errorBody("INSUFFICIENT_STOCK", "Stock changed while checking out."));
    }
    const order = stores.orders.create({
      userId: user.id,
      items: cart.items.map((item) => ({
        productId: item.productId,
        slug: item.slug as string,
        name: item.name as { en: string; "pt-BR": string },
        priceCents: item.priceCents as number,
        quantity: item.quantity,
        lineTotalCents: item.lineTotalCents,
      })),
      totals: computeOrderTotals(cart.subtotalCents),
      shippingAddress,
      payment,
      now: now(),
      idempotencyKey,
    });
    stores.cart.clearFor(user.id);
    return reply.code(201).send({ data: { order: toPublicOrder(order) } });
  });

  app.get("/api/orders", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    return { data: { orders: stores.orders.listFor(user.id).map(toPublicOrder) } };
  });

  app.get<{ Params: { id: string } }>("/api/orders/:id", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    const user = requireUser(request, reply, stores.auth);
    if (!user) return reply;
    const order = stores.orders.getFor(user.id, request.params.id);
    if (!order) {
      return reply.code(404).send(errorBody("ORDER_NOT_FOUND", "Order not found."));
    }
    return { data: { order: toPublicOrder(order) } };
  });

  // --- Admin: product CRUD --------------------------------------------------
  // Admin role only. Products created/edited here are live catalog data:
  // search, product page, cart resolution and checkout all see them.

  app.get("/api/admin/products", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    if (!requireAdmin(request, reply, stores.auth)) return reply;
    const products = stores.catalog
      .list()
      .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    return { data: { products } };
  });

  app.post("/api/admin/products", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    if (!requireAdmin(request, reply, stores.auth)) return reply;
    const parsed = adminProductBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    if (stores.catalog.findByIdOrSlug(parsed.data.slug)) {
      return reply
        .code(409)
        .send(errorBody("SLUG_ALREADY_EXISTS", "A product with this slug already exists."));
    }
    const product = stores.catalog.insertProduct({
      id: `prod_${parsed.data.slug.replace(/-/g, "_")}`,
      ...parsed.data,
      currency: "USD",
    });
    return reply.code(201).send({ data: { product } });
  });

  app.patch<{ Params: { id: string } }>("/api/admin/products/:id", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    if (!requireAdmin(request, reply, stores.auth)) return reply;
    const existing = stores.catalog.findByIdOrSlug(request.params.id);
    if (!existing || existing.id !== request.params.id) {
      return reply.code(404).send(errorBody("PRODUCT_NOT_FOUND", "Product not found."));
    }
    const parsed = adminProductPatchSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send(validationErrorBody(parsed.error));
    }
    if (parsed.data.slug && parsed.data.slug !== existing.slug) {
      const clash = stores.catalog.findByIdOrSlug(parsed.data.slug);
      if (clash && clash.id !== existing.id) {
        return reply
          .code(409)
          .send(errorBody("SLUG_ALREADY_EXISTS", "A product with this slug already exists."));
      }
    }
    const product = stores.catalog.replaceProduct({ ...existing, ...parsed.data });
    return { data: { product } };
  });

  app.delete<{ Params: { id: string } }>("/api/admin/products/:id", async (request, reply) => {
    const stores = storesFor(request, reply);
    if (!stores) return reply;
    if (!requireAdmin(request, reply, stores.auth)) return reply;
    const existing = stores.catalog.findByIdOrSlug(request.params.id);
    if (!existing || existing.id !== request.params.id) {
      return reply.code(404).send(errorBody("PRODUCT_NOT_FOUND", "Product not found."));
    }
    stores.catalog.purgeById(existing.id);
    return reply.code(204).send();
  });

  if (enableTestApi) {
    app.post("/api/test/reset", async (request, reply) => {
      const namespace = namespaceFor(request, reply);
      if (namespace === undefined) return reply;

      const parsed = seedBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(errorBody("INVALID_SEED", "Invalid seed scenario."));
      }
      const products = namespaces.get(namespace).reset(parsed.data.scenario as SeedScenario);
      // Reset means a predictable namespace: auth state (users, sessions,
      // reset tokens, login counters) is cleared along with the catalog.
      // Catalog seed/purge below deliberately leave auth untouched.
      authNamespaces.get(namespace).clear();
      cartNamespaces.get(namespace).clear();
      orderNamespaces.get(namespace).clear();
      accountAddressNamespaces.get(namespace).clear();
      return { data: { scenario: parsed.data.scenario, products } };
    });

    app.post("/api/test/seed", async (request, reply) => {
      const catalog = catalogFor(request, reply);
      if (!catalog) return reply;

      const parsed = seedBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(errorBody("INVALID_SEED", "Invalid seed scenario."));
      }
      const products = catalog.seed(parsed.data.scenario as SeedScenario);
      return { data: { scenario: parsed.data.scenario, products } };
    });

    app.delete("/api/test/purge", async (request, reply) => {
      const catalog = catalogFor(request, reply);
      if (!catalog) return reply;

      catalog.purge();
      return reply.code(204).send();
    });

    // Purge by ID: deletes only that product from the namespace, never
    // the whole catalog. Idempotent (204 even when already gone) so test
    // cleanup can run unconditionally, mirroring the user purge below.
    app.delete<{ Params: { id: string } }>("/api/test/products/:id", async (request, reply) => {
      const catalog = catalogFor(request, reply);
      if (!catalog) return reply;

      catalog.purgeById(request.params.id);
      return reply.code(204).send();
    });

    // Purge by ID: deletes exactly that order from the namespace.
    // Idempotent, like the product/user purges.
    app.delete<{ Params: { id: string } }>("/api/test/orders/:id", async (request, reply) => {
      const stores = storesFor(request, reply);
      if (!stores) return reply;
      stores.orders.purgeById(request.params.id);
      return reply.code(204).send();
    });

    // Seed a user without a session, so a test can start from a known account
    // and still exercise the real login flow. Same validation as register.
    app.post("/api/test/users", async (request, reply) => {
      const auth = authFor(request, reply);
      if (!auth) return reply;

      const parsed = seedUserBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(validationErrorBody(parsed.error));
      }
      const { name, email, password, role } = parsed.data;
      const result = await auth.createUser(name, email, password, now(), role);
      if (result.status !== "created") {
        return sendCreateUserFailure(reply, result);
      }
      return reply.code(201).send({ data: { user: result.user } });
    });

    // Purge by ID: deletes only that user and their sessions/tokens, never a
    // whole namespace. Idempotent (204 even when already gone) so test
    // cleanup can run unconditionally.
    app.delete<{ Params: { id: string } }>("/api/test/users/:id", async (request, reply) => {
      const stores = storesFor(request, reply);
      if (!stores) return reply;

      stores.auth.purgeUser(request.params.id);
      stores.cart.purgeUser(request.params.id);
      stores.orders.purgeUser(request.params.id);
      stores.accountAddress.purgeUser(request.params.id);
      return reply.code(204).send();
    });

    // The reset token. Email delivery does not exist yet, so in this slice
    // this test-API route is the only way to retrieve it; the route does
    // not exist when the test API is off or in production.
    app.post("/api/test/password-reset-token", async (request, reply) => {
      const auth = authFor(request, reply);
      if (!auth) return reply;

      const parsed = testResetTokenBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(validationErrorBody(parsed.error));
      }
      const entry = auth.testResetToken(parsed.data.email, now());
      if (!entry) {
        return reply
          .code(404)
          .send(errorBody("RESET_TOKEN_NOT_FOUND", "No password reset token for this email."));
      }
      return { data: entry };
    });
  }

  app.setNotFoundHandler(async (_request, reply) => {
    return reply.code(404).send(errorBody("NOT_FOUND", "Route not found."));
  });

  // One error shape for everything, including malformed JSON and 500s.
  // Internal error details are logged, never leaked to the client.
  app.setErrorHandler(async (error, request, reply) => {
    const rawStatus = (error as { statusCode?: unknown }).statusCode;
    const statusCode = typeof rawStatus === "number" && rawStatus >= 400 ? rawStatus : 500;
    if (statusCode >= 500) {
      request.log.error(error);
      return reply.code(500).send(errorBody("INTERNAL_ERROR", "Internal server error."));
    }
    const code = statusCode === 400 ? "BAD_REQUEST" : "REQUEST_ERROR";
    return reply.code(statusCode).send(errorBody(code, "The request could not be processed."));
  });

  return app;
}
