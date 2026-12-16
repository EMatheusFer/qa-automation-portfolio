import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { z } from "zod";
import {
  CatalogNamespaces,
  DEFAULT_TEST_RUN_ID,
  type CatalogStore,
  type SeedScenario,
} from "./catalog.js";

export interface BuildAppOptions {
  enableTestApi?: boolean;
  logger?: boolean;
  corsOrigins?: string[];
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

const productQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(["audio", "wearables", "home", "gaming"]).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "rating-desc"]).default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(50).default(12),
});

function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/** Accent- and case-insensitive comparison, so "luminaria" finds "Luminária". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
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
  const namespaces = new CatalogNamespaces();
  const enableTestApi = resolveTestApi(options);
  const corsOrigins = parseCorsOrigins(options);

  await app.register(cors, {
    origin: (origin, callback) => {
      // Non-browser clients (curl, Cypress/Playwright request) send no Origin.
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type", TEST_RUN_ID_HEADER],
    exposedHeaders: [TEST_RUN_ID_HEADER],
  });

  if (enableTestApi) {
    app.log.warn(
      "Test API enabled: /api/test/reset, /api/test/seed and /api/test/purge are exposed. " +
        "Never enable this outside local/CI test runs.",
    );
  }

  /**
   * Resolves the isolated catalog for the request's test-run namespace.
   * Sends a 400 and returns undefined when the header value is invalid.
   *
   * Namespaces are a test-only feature: with the test API disabled (always
   * the case in production) the header is ignored entirely — public routes
   * always serve the default catalog, never create a namespace, never error
   * on a malformed value and never echo the received value back.
   */
  function catalogFor(request: FastifyRequest, reply: FastifyReply): CatalogStore | undefined {
    if (!enableTestApi) {
      return namespaces.get(DEFAULT_TEST_RUN_ID);
    }
    const header = request.headers[TEST_RUN_ID_HEADER];
    if (header === undefined) {
      reply.header(TEST_RUN_ID_HEADER, DEFAULT_TEST_RUN_ID);
      return namespaces.get(DEFAULT_TEST_RUN_ID);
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
    return namespaces.get(parsed.data);
  }

  app.get("/health", async () => ({
    data: { status: "ok", service: "qa-portfolio-api" },
  }));

  app.get("/api/products", async (request, reply) => {
    const catalog = catalogFor(request, reply);
    if (!catalog) return reply;

    const parsed = productQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send(errorBody("INVALID_QUERY", "Invalid product query parameters."));
    }

    const { search, category, sort, page, perPage } = parsed.data;
    const normalizedSearch = search ? normalizeSearchText(search) : undefined;
    let products = catalog.list();

    if (category) {
      products = products.filter((product) => product.category === category);
    }
    if (normalizedSearch) {
      products = products.filter((product) =>
        normalizeSearchText(
          [
            product.name.en,
            product.name["pt-BR"],
            product.description.en,
            product.description["pt-BR"],
            product.slug,
            product.category,
          ].join(" "),
        ).includes(normalizedSearch),
      );
    }

    products = [...products].sort((a, b) => {
      if (sort === "price-asc") return a.priceCents - b.priceCents;
      if (sort === "price-desc") return b.priceCents - a.priceCents;
      if (sort === "rating-desc") return b.rating - a.rating;
      return 0;
    });

    const total = products.length;
    const start = (page - 1) * perPage;
    return {
      data: products.slice(start, start + perPage),
      meta: { page, perPage, total, totalPages: Math.max(1, Math.ceil(total / perPage)) },
    };
  });

  app.get<{ Params: { idOrSlug: string } }>("/api/products/:idOrSlug", async (request, reply) => {
    const catalog = catalogFor(request, reply);
    if (!catalog) return reply;

    const product = catalog.findByIdOrSlug(request.params.idOrSlug);
    if (!product) {
      return reply.code(404).send(errorBody("PRODUCT_NOT_FOUND", "Product not found."));
    }
    return { data: product };
  });

  if (enableTestApi) {
    app.post("/api/test/reset", async (request, reply) => {
      const catalog = catalogFor(request, reply);
      if (!catalog) return reply;

      const parsed = seedBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send(errorBody("INVALID_SEED", "Invalid seed scenario."));
      }
      const products = catalog.reset(parsed.data.scenario as SeedScenario);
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
