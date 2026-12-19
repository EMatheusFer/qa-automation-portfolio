# QA Automation Portfolio

**English** | [Português](README.pt-BR.md)

End-to-end test automation portfolio by **Matheus** ([@EMatheusFer](https://github.com/EMatheusFer)), built from scratch with free, open-source tools only.

## Available now

- **Design system and Storybook** — monochrome grayscale identity, light and dark themes from day one, design tokens as the single source of truth, WCAG 2.2 AA rules (loading/pending controls stay focusable with `aria-disabled` instead of dropping focus to `<body>`, live regions are mounted empty before their first message, and refreshing content is never faded below AA contrast), and an axe-core accessibility panel for manual checks on each story (automated a11y checks in CI are planned, see below). Rules live in [docs/design-system.md](docs/design-system.md).
- **Storefront (Vue 3 + TypeScript + Vue Router)** — bilingual EN/PT-BR home with featured products and a full catalog page (`/catalog`): accent-insensitive search in both languages (debounced and submittable), category filter, price range, sorting (relevance, name, price, rating), accessible pagination, result counts announced with `aria-live`, clear filters, and loading/empty/error states with retry. Every catalog state lives in the URL (`/catalog?search=luminaria&category=home&sort=price-asc&page=2`), so it is shareable and directly testable; light/dark themes and stable, unique `data-testid` selectors throughout (for example `add-to-cart-prod_headphones`, `pagination-page-2`). The catalog consumes the API; only when the API cannot be reached at all does it fall back to the documented demo catalog that mirrors the API seed — labelled as demo, with a retry — while an HTTP error shows an honest error state instead of masking a broken API.
- **Product page** — `/products/:slug` with breadcrumb (home / catalog / category / product), localized name and description, rating, price, exact stock state (in stock with unit count, low stock naming the remaining units, out of stock marked unavailable with both controls disabled) and a quantity selector bounded by stock, in EN/PT-BR and light/dark. Product names on the home and catalog cards link to it. Same data honesty as the catalog: API first (`GET /api/products/:idOrSlug`), labelled demo fallback only when the API cannot be reached, a real `404` shows the not-found state, and other HTTP errors show an error with retry. Adding announces the result with `aria-live`; the document title follows the product name and locale.
- **Cart** — visitors fill the cart without signing in: guest items persist in `localStorage` (ids/slug/quantity only) and resolve against the catalog for the current price and stock. The cart page (`/cart`) changes quantities (bounded by stock; stepping down from an above-stock line lands on the stock), removes items with an undo that restores the line exactly as removed — unavailable lines included, quantity preserved — and shows the subtotal of available lines; out-of-stock, insufficient-stock and removed products stay visible and excluded from the subtotal — never silently dropped or charged. Each unavailable line names its exact state with a badge ("Out of stock", "Only X in stock", "Unavailable"; "Sem estoque", "Só X em estoque", "Indisponível" in PT-BR), a dashed border and an explanatory sentence associated with the line, quantity and remove action for assistive tech — never color alone — and the summary warning says how many items are out and what to do while checkout stays blocked. The header cart badge counts every unit in the cart, unavailable included, matching the summary item count; only the subtotal excludes unavailable lines. At sign-in the guest cart merges into the account cart (equal items sum capped at stock, unavailable items kept, current price always) and the local copy is cleared only after a successful merge. Sign-out returns to the empty guest cart so an account cart never leaks to the next visitor. EN/PT-BR, light/dark, unique slug-based `data-testid`s per line (`cart-remove-<slug>`).
- **Checkout and orders** — `/checkout` requires identification: visitors are sent to sign in and return to checkout (guest cart merging on the way). The form validates field by field (contact/shipping address with optional address line 2, card number with Luhn, expiry, CVC) on blur once a field is visited, with errors next to each field; a failed submit focuses an error summary whose links jump to each invalid field, a failed order focuses its error alert, and fields lock readonly while submitting so focus is never dropped. Payment is simulated — no gateway, no cost, test card `4242 4242 4242 4242` — and the full card number never leaves the browser (only last-4 + expiry are sent). Shipping is free at/above US$ 75, otherwise a flat US$ 7.99. Unavailable cart items block checkout with an explanation. Confirming decrements stock atomically, clears the cart, snapshots the charged prices into the order and lands on the confirmation page (`/orders/:id`); orders are listed in My orders (`/orders`, newest first), each row showing the friendly sequential order number (`#1001`, the API `orderNumber` — the internal id is never shown), a status badge, the long date, summarized items, item count and total, linking to the detail; My account (`/account`) is a separate screen, the two share account tabs, and the legacy `/account#orders` redirects to `/orders`. Checkout retries are idempotent (`Idempotency-Key`), so a network retry never duplicates an order or double-decrements stock. The shipping country must be one of the eight supported countries (US, BR, PT, ES, DE, GB, CA, AU) and the postal code 3–20 characters of letters, digits, spaces or hyphens, starting with a letter or digit (state required only for US/BR/CA/AU); the API rejects anything else with `400 VALIDATION_ERROR` naming the offending field (`country`/`postalCode`).
- **Account profile and saved address** — My account (`/account`) edits the profile name (same rule as registration: required after trim, max 100; Save disabled while unchanged/invalid, Cancel restores, success announced with `aria-live` and reflected in the header/menu without reload, API errors keep the typed value), shows email/member-since read-only with an explanatory note, and manages one saved address per user (loading/empty/error states, formatted summary, add/edit form with the exact checkout fields/rules — state required only for US/BR/CA/AU, same eight countries — per-field errors focusing the first invalid field, and two-step inline delete confirmation). Checkout prefills name/address from the saved address and the contact email from the session (all editable — the contact email may legitimately differ, e.g. a gift) without blocking on a failed lookup; everything stays editable, editing at checkout never updates the saved address, placing an order never saves one automatically, and editing/deleting the saved address never changes past orders (they snapshot their own address). If the signed-in user switches in another tab, profile drafts, the open address form and any delete confirmation reset per user, in-flight results for the previous user are dropped, and the checkout prefill resets and refetches — nothing from the previous user carries into the new session. EN/PT-BR, light/dark, unique `data-testid`s (`account-profile-name`, `account-address-add`, `account-address-city`, …), Storybook states for every new state.
- **Admin product CRUD** — `/admin` (protected, admin role enforced by the API: visitor `401`, customer `403`) lists every product and creates/edits/deletes with a bilingual form (slug, EN/PT name and description, category, price, stock, rating), per-field validation, slug-conflict errors on the slug field and inline delete confirmation. Changes are live in the catalog, product page, cart resolution and checkout immediately. Public registration always creates a customer — there is no self-promotion; in this demo an admin is seeded through the test API only (never in production), e.g. locally: `curl -X POST http://127.0.0.1:3333/api/test/users -H 'content-type: application/json' -d '{"name":"Admin","email":"admin@example.com","password":"correct-horse-8","role":"admin"}'` and then sign in with it.
- **Header user menu and cart entry** — visitors see a single Sign in entry (Create account is the clear secondary action on the login screen) and keep a discreet Dark mode switch (`role="switch"`, persisted, following `prefers-color-scheme` until a choice is stored, applied before first paint so there is no theme flash) and language (EN/PT-BR) controls in the header, so preferences never require an account. After sign-in the header greets the user by first name next to an initials avatar (no external photo); clicking the avatar opens the account menu (name/email, My account and My orders as distinct screens, the same Dark mode switch as a `menuitemcheckbox`, language as checked radio items, Sign out) following the APG menu-button pattern: `aria-haspopup`/`aria-expanded`, ArrowUp/ArrowDown with wrap-around, Home/End, Escape closes and refocuses the avatar, Tab and outside clicks close it. The cart entry is an SVG icon with a count badge linking to `/cart`, named with its count for assistive tech ("Cart, 3 items"). Unique `data-testid`s throughout (`header-user-menu-button`, `user-menu-theme-toggle`, `header-cart`, `cart-count`).
- **Authentication screens** — register, sign in (with "remember me"), forgot/reset password and a protected "My account" page, in EN/PT-BR and light/dark, talking to the real auth API with the httpOnly session cookie (`credentials: "include"`). There is deliberately **no demo fallback for auth**: if the API is down, the screens show an honest connection error instead of simulating a login. The header reflects `GET /api/auth/me`, visitors sent to sign in return to the page they asked for through an open-redirect-safe `redirect` parameter, duplicate emails error on the email field, login errors stay generic, and the lockout message uses the API's `Retry-After`. Form errors sit next to their field in text (never color alone), focus moves to the first error, and every new component and form state is in Storybook in the same PR.
- **Catalog API (Node.js + TypeScript + Fastify)** — deterministic 24-product seed (six per category) with product list/detail, tokenized accent-insensitive search across EN/PT names, descriptions and category labels, category and price-range filters, deterministic sorting (relevance, name per locale, price, rating — all with slug tie-breaks) and pagination metadata, plus test-only seed/reset/purge (including purge of a single product by id) for automation. Query parameters are validated strictly with Zod: unknown, repeated or malformed values answer the standard `400` shape. Parallel test workers are isolated by the `x-test-run-id` header, so one worker's purge never leaks into another worker's catalog. Contract below.
- **Authentication API** — registration (active immediately, signed in on sign-up), login/logout, "who am I", login lockout and password reset, with an httpOnly session cookie and scrypt password hashing (Node built-ins, no extra dependency). Users, sessions and reset tokens are isolated per `x-test-run-id` namespace like the catalog, with test-only user seed/purge-by-id endpoints. State is in-memory and reset tokens have no email delivery yet — see the limitations under the contract below.
- **CI with GitHub Actions** — lint, formatting check, typecheck, API and storefront unit tests, app builds and the Storybook build on every pull request and on pushes to `main`.

## Planned

- Email delivery for password reset tokens, and database persistence for users and sessions (today the state is in-memory and reset tokens are only retrievable through the test API — see limitations below).
- **Cypress suite (JavaScript)** and **Playwright suite (TypeScript)** covering the same user journeys, UI and API, so the two approaches can be compared side by side: endpoint capture, seed/purge through requests, network simulation, parallelism with data isolation, and failure artifacts (screenshots, videos, traces).
- Automated Storybook accessibility tests with `@storybook/addon-vitest`, so axe-core violations fail CI instead of only appearing in the manual a11y panel.
- Live demo deployed to GitHub Pages.

## Closed scope (product decisions)

Decided with the product owner after the black-box QA fine-tooth review (`docs/qa/`, PR #13) and closed for this slice — these are deliberate boundaries, not missing features:

- **No order lifecycle**: an order is born `confirmed` and stays that way. No cancellation, shipping, delivery or refund states.
- **No coupons and no taxes**: totals are subtotal + shipping (free at/above US$ 75, otherwise US$ 7.99), nothing else.
- **One saved address per user** (add/edit/delete), used only to prefill checkout.
- **Low-stock threshold is 5**: "Low stock" / "Only X units left" appears when stock is **5 or fewer** (and above zero), on cards and on the product page.
- **Renamed product slugs redirect**: when an admin rename changes a slug, the old slug answers `308` to the canonical one (the storefront URL is rewritten to the canonical slug), and the old slug stays reserved while that redirect exists.
- **Test isolation base** is unique data per test + seed/purge by ID through requests; the `x-test-run-id` namespace is an extra layer for controlled-catalog scenarios only, and security/concurrency scenarios run without it (see `AGENTS.md`).

## Zero cost, by design

Every piece of this stack is free:

| Piece                | Tool                                                    | Cost |
| -------------------- | ------------------------------------------------------- | ---- |
| Repository and CI/CD | GitHub + GitHub Actions (public repo, standard runners) | Free |
| E2E tests (planned)  | Cypress (open source, no Cypress Cloud) and Playwright  | Free |
| Applications         | Node.js, Vue 3, Vite, Fastify                           | Free |
| Design system        | Storybook with free addons (docs, a11y, pseudo-states)  | Free |
| Lint and formatting  | ESLint and Prettier                                     | Free |
| Demo hosting         | GitHub Pages                                            | Free |

## Structure

```text
qa-automation-portfolio/
├── apps/
│   ├── api/               # Node/TypeScript catalog + auth API with test endpoints
│   └── storefront/        # Vue 3 storefront (catalog + auth screens) + Storybook
├── docs/                  # design system rules and decisions
└── .github/workflows/     # CI pipeline
# Planned: tests/cypress (JS) and tests/playwright (TS)
```

## Roadmap

- [x] Define the goal, the stack, and the zero-cost constraint
- [x] Create the public GitHub repository
- [x] Design system and Storybook (monochrome, light and dark themes)
- [x] Catalog API with namespaced seed/reset/purge for parallel workers
- [x] Authentication API: sessions, lockout, password reset token flow, namespaced test users (in-memory state; email delivery and database persistence still planned)
- [x] Storefront showcase consuming the API (demo fallback documented)
- [x] Full catalog: search, category/price filters, sorting, pagination and URL-synced state in the storefront; strict query validation, price range, relevance/name sorting and product purge-by-id in the API
- [x] Authentication screens: register, sign in, password recovery, protected account page, session-aware header (no demo fallback for auth)
- [x] CI: lint, format check, typecheck, tests, builds, Storybook build
- [ ] Email delivery for password recovery and database-backed auth state
- [x] Product page: breadcrumb, quantity bounded by stock, exact stock states, demo fallback labelled
- [x] Cart: guest persistence, account cart API, merge at sign-in capped at stock, unavailable lines excluded from totals
- [x] Checkout with per-field validation, simulated payment, shipping rule, stock decrement, orders in My orders
- [x] Admin product CRUD with role enforcement (admin seeded via test API only)
- [x] Account profile editing and one saved address per user, with checkout prefill that never writes back
- [x] Header user menu (initials avatar, greeting, theme/language inside the menu) and cart icon with count badge
- [ ] Cypress suite (JS) with page objects and API tests
- [ ] Playwright suite (TS) with fixtures and API tests
- [ ] CI running both E2E suites with failure artifacts
- [ ] Demo deployment to GitHub Pages (CD)
- [ ] Final README with badges and technical decisions

## Running locally

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev:api     # API at http://127.0.0.1:3333 (test endpoints enabled for local dev)
npm run dev:web     # storefront at http://127.0.0.1:5173
npm run storybook   # design system at http://localhost:6006
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npm run build-storybook
```

### Storefront configuration

| Variable            | Default                 | Purpose                                                         |
| ------------------- | ----------------------- | --------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:3333` | API base URL baked in at build time (catalog and auth share it) |

Routes: `/` (home with featured products), `/catalog` (full catalog; state in the query string, e.g. `/catalog?category=audio&sort=price-asc&page=2`), `/products/:slug` (product page), `/cart`, `/checkout`, `/orders`, `/orders/:id` and `/admin` (protected), `/register`, `/login`, `/forgot-password`, `/reset-password?token=...` and the protected `/account`. The router uses history mode, so any static host must serve `index.html` as the fallback for unknown paths (the Vite dev/preview servers already do).

### API configuration

| Variable          | Default                            | Purpose                                                                                                                                                                                                                    |
| ----------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`            | `3333`                             | API port (validated, 1-65535)                                                                                                                                                                                              |
| `HOST`            | `127.0.0.1`                        | Bind address; exposing the API on the network is an explicit opt-in                                                                                                                                                        |
| `CORS_ORIGINS`    | local storefront/Storybook origins | Comma-separated browser origins allowed to call the API                                                                                                                                                                    |
| `ENABLE_TEST_API` | off                                | Enables the `/api/test/*` endpoints listed below. Never enable in production (the API refuses it there)                                                                                                                    |
| `NODE_ENV`        | unset                              | **Must be `production` in any real deployment**: it force-disables the test API and turns on the `Secure` session cookie. Without it, `ENABLE_TEST_API` could expose the test endpoints and the cookie would lack `Secure` |

Test isolation base: each test creates its own unique data and purges exactly what it created, by ID, through requests — that is what security and concurrency scenarios use, with no namespace, so they prove the real shared behavior. The `x-test-run-id` header (1-64 chars: letters, digits, `-`, `_`) is an extra layer for scenarios that need a whole controlled catalog (empty, all out of stock, deterministic seed). Without the header, requests use the `default` namespace. With the test API off (always in production) the header is ignored entirely and never echoed back.

### Catalog API

`GET /api/products` returns `{ data: [...], meta: { page, pageSize, perPage, total, totalPages } }`. The seed is deterministic: 24 products, six per category (`audio`, `wearables`, `home`, `gaming`), bilingual names/descriptions, prices in integer cents (`priceCents`, USD). `GET /api/products/:idOrSlug` returns one product or `404`; a renamed product's old slug answers `308` with `Location: /api/products/<canonical-slug>` and `{ data: { slug } }`, and stays reserved (creating/renaming another product onto it is `409 SLUG_ALREADY_EXISTS`) until the product is deleted.

| Query parameter                   | Values / default                                                                                                                                                                                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`                          | Free text, max. 100 chars. Tokenized AND search, accent- and case-insensitive, across EN/PT names, descriptions, slug and category labels (`luminaria`, `óculos` and `áudio` all match)                                                                                             |
| `category`                        | `audio` \| `wearables` \| `home` \| `gaming`                                                                                                                                                                                                                                        |
| `minPriceCents` / `maxPriceCents` | Inclusive price bounds in integer cents; `min` above `max` is a `400`                                                                                                                                                                                                               |
| `sort`                            | `relevance` (default; name matches outrank category, then description, then rating — without a search term it is the featured seed order), `name-asc`, `name-desc`, `price-asc`, `price-desc`, `rating-desc`, plus legacy `featured`. Every order is deterministic (slug tie-break) |
| `locale`                          | `en` (default) \| `pt-BR`; chooses the name used by name sorting. Search always covers both languages                                                                                                                                                                               |
| `page`                            | 1-based page, default `1`. A page past the end returns empty `data` with honest metadata                                                                                                                                                                                            |
| `pageSize`                        | 1-50, default `12` (the storefront asks for `8`). `perPage` is the original name, kept as a deprecated alias and mirrored in `meta`; sending both with different values is a `400`                                                                                                  |

Validation is strict: unknown or repeated parameters, fractional/scientific/empty numbers, unknown category/sort/locale and inverted price ranges all answer `400 { error: { code: "INVALID_QUERY", message } }`, naming the offending field when it is safe to echo. Test-only catalog endpoints (never in production): `POST /api/test/seed` and `POST /api/test/reset` with `{ scenario: "default" | "out-of-stock" | "empty" }`, `DELETE /api/test/purge` (whole namespace catalog) and `DELETE /api/test/products/:id` (one product, idempotent). All of them respect the `x-test-run-id` namespace.

### Authentication API

Success responses use `{ data: ... }`; errors use `{ error: { code, message } }`. The session is an opaque token in the `qa_portfolio_session` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, plus `Secure` in production); only its hash is stored server-side. Passwords are hashed with scrypt (per-password salt) and never appear in responses.

| Endpoint                         | Body / notes                                                                                                                                                        | Success                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/register`        | `{ name, email, password }` — password min. 8 chars, no symbol rules, not whitespace-only; account is active immediately and the response already signs the user in | `201 { data: { user } }` + session cookie; `409` if the email (trimmed/lowercased) is taken; `400` on validation                 |
| `POST /api/auth/login`           | `{ email, password, rememberMe? }`                                                                                                                                  | `200 { data: { user } }` + session cookie; generic `401` for wrong password or unknown email; `429` + `Retry-After` while locked |
| `POST /api/auth/logout`          | Invalidates the server session and clears the cookie (also without a session)                                                                                       | `204`                                                                                                                            |
| `GET /api/auth/me`               | User of the current session                                                                                                                                         | `200 { data: { user } }`, or `401`                                                                                               |
| `POST /api/auth/password/forgot` | `{ email }` — always the same generic answer, registered or not                                                                                                     | `200 { data: { message } }`                                                                                                      |
| `POST /api/auth/password/reset`  | `{ token, password }` — token is single-use, valid 1 hour, stored hashed; a reset invalidates all existing sessions                                                 | `200`; `400` for invalid/expired/reused token                                                                                    |

An empty body sent with `Content-Type: application/json` counts as no body (a common HTTP-client pattern): body-less routes such as logout and the `DELETE`s work normally, routes that need fields answer their normal validation `400`, and genuinely malformed JSON answers `400 BAD_REQUEST`. Private responses (auth, account, cart, orders, admin, test API) carry `Cache-Control: no-store`; every API response carries `X-Content-Type-Options: nosniff`. The public catalog stays cacheable.

Session lifetime: without `rememberMe` (and on registration) the cookie is a browser-session cookie (no `Max-Age`, dropped when the browser closes) backed by a server session that expires after 7 days at most; `rememberMe: true` makes a persistent 30-day cookie matching a 30-day server session.

Login lockout: 5 consecutive failures lock further attempts for 15 minutes (`429`, even with the correct password); a successful login before the limit resets the counter. Unknown emails lock identically, so the lockout cannot be used to enumerate registered emails. Attempts still being verified count toward the limit, so a parallel burst of wrong passwords gets at most five `401` answers and `429` with `Retry-After` for the excess instead of bypassing the lock.

Test-only endpoints (test API enabled, never in production): `POST /api/test/seed`, `POST /api/test/reset` (also clears the namespace's users/sessions/tokens), `DELETE /api/test/purge` (catalog only), `DELETE /api/test/products/:id` (purge exactly that product from the namespace, idempotent `204`), `POST /api/test/users` (seed a user without a session, `201`), `DELETE /api/test/users/:id` (purge exactly that user, their sessions/tokens, cart, orders and saved address, idempotent `204`), and `POST /api/test/password-reset-token` with `{ email }` returning the reset token (`404` when none). That token is only ever exposed through this endpoint.

### Account API

Profile and saved address are scoped to the session user — there is no user id in the path or body — and isolated per `x-test-run-id` namespace; the test reset clears saved addresses and purging a user purges theirs. Validation failures answer `400 { error: { code: "VALIDATION_ERROR", message } }` naming the offending field; without a session every endpoint answers `401`.

| Endpoint                      | Body / notes                                                                                                                                                                                                                                  | Success                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `PATCH /api/account/profile`  | `{ name }` — same rule as registration (trimmed, 1–100 chars); strict body, email cannot be changed here                                                                                                                                      | `200 { data: { user } }`                                   |
| `GET /api/account/address`    | The signed-in user's saved address, if any                                                                                                                                                                                                    | `200 { data: { address } }` with `address: null` when none |
| `PUT /api/account/address`    | Upsert `{ fullName, addressLine, addressLine2?, city, state, postalCode, country }` — the checkout address rules (state required only for US/BR/CA/AU, country one of US/BR/PT/ES/DE/GB/CA/AU, empty line 2 means absent); no email is stored | `200 { data: { address } }`                                |
| `DELETE /api/account/address` | Idempotent removal                                                                                                                                                                                                                            | `204`                                                      |

### Cart API

Account carts require the session cookie (`401` otherwise) and store only `{ productId, quantity }` per line (quantity 1–99; `productId` also accepts the product slug, and resolves to the canonical id): name, price and stock are resolved from the catalog on every read, so the price is always current and a sold-out or removed product resolves as `availability: "out-of-stock" | "insufficient-stock" | "not-found"` with `lineTotalCents: 0`, excluded from `subtotalCents`.

| Endpoint                                  | Body / notes                                                                                                                                                      | Success                  |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `GET /api/cart`                           | The signed-in user's cart                                                                                                                                         | `200 { data: { cart } }` |
| `POST /api/cart/items`                    | `{ productId, quantity? }` — adds units, capped at stock; `404` unknown product, `409 OUT_OF_STOCK`                                                               | `200 { data: { cart } }` |
| `PUT /api/cart/items/:productId`          | `{ quantity }` — sets the line (`0` removes); growing above stock is `409 INSUFFICIENT_STOCK`, lowering or re-setting an existing line's quantity always succeeds | `200 { data: { cart } }` |
| `DELETE /api/cart/items/:productId`       | Idempotent removal, even if the product is gone                                                                                                                   | `200 { data: { cart } }` |
| `POST /api/cart/items/:productId/restore` | `{ quantity }` — undo a removal: restores the exact quantity, resolving as unavailable when out of stock, above stock or gone                                     | `200 { data: { cart } }` |
| `POST /api/cart/merge`                    | `{ items: [{ productId, quantity }] }` — guest cart at sign-in: sums capped at stock, unavailable items kept                                                      | `200 { data: { cart } }` |

Carts are isolated per `x-test-run-id` namespace and per user; the test reset clears them and purging a user purges their cart. Restore keeps no tombstone: the server does not record removals or demand proof one happened, it trusts the client's quantity (schema-bounded) — safe because it only writes to the caller's own cart, unavailable lines are never charged (checkout refuses them), and the guest-cart merge already lets a client place unavailable lines in its own cart the same way.

### Orders API

Checkout and orders require the session cookie. Payment is simulated: the API accepts only `{ method: "card", last4, expiryMonth, expiryYear }` — a full card number is rejected by validation and never stored. Shipping is free at/above US$ 75.00 subtotal, otherwise US$ 7.99.

| Endpoint              | Body / notes                                                                                                                                                                                                                                                                                                                                                                                                                          | Success                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `POST /api/orders`    | `{ shippingAddress, payment }` (`shippingAddress.email` is required; it is prefilled from the session in the storefront but may differ) + optional `Idempotency-Key` header (8–128 chars: letters, digits, `-`, `_`, starting alphanumeric; malformed is `400 INVALID_IDEMPOTENCY_KEY`); `409 EMPTY_CART`, `409 CART_HAS_UNAVAILABLE`, `400 CARD_EXPIRED`. Decrements stock all-or-nothing, clears the cart, snapshots charged prices | `201 { data: { order } }` (`200` with the same order on an idempotent retry) |
| `GET /api/orders`     | The signed-in user's orders, newest first                                                                                                                                                                                                                                                                                                                                                                                             | `200 { data: { orders } }`                                                   |
| `GET /api/orders/:id` | Own orders only; another user's order is `404`                                                                                                                                                                                                                                                                                                                                                                                        | `200 { data: { order } }`                                                    |

Idempotency contract: the same key with the same purchase (same shipping address, payment summary and cart lines; an empty cart is the normal retry shape, since the first checkout cleared it) returns the original order with `200`, without duplicating the order or decrementing stock again. The same key with a **different** purchase answers `409 IDEMPOTENCY_KEY_REUSED` and changes nothing — use a new key for a new checkout. Keys are scoped per user, and a checkout refused by validation or stock checks never burns the key.

Every order also carries `orderNumber`, a customer-facing sequential number per namespace starting at 1001 (shown as `#1001`); the internal `id` remains the API/test identifier. The saved address only prefills checkout: placing an order never creates or updates it, and later edits/deletion never rewrite an order snapshot. Orders are isolated per `x-test-run-id` namespace and per user; the test reset clears them, purging a user purges their orders, and `DELETE /api/test/orders/:id` purges exactly one order (idempotent).

### Admin API

Admin role required (`401` visitor, `403` customer). Registration always creates a `customer`; the only admin path in this demo is seeding one through the test API (`POST /api/test/users` with `"role": "admin"`), which never runs in production.

| Endpoint                         | Body / notes                                                                                                                                                                                                               | Success                      |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `GET /api/admin/products`        | Every product, slug order                                                                                                                                                                                                  | `200 { data: { products } }` |
| `POST /api/admin/products`       | `{ slug, name: {en, "pt-BR"}, description: {en, "pt-BR"}, category, priceCents, stock, rating }` (`priceCents` minimum 1 — no zero-price products); duplicate or reserved (renamed-away) slug is `409 SLUG_ALREADY_EXISTS` | `201 { data: { product } }`  |
| `PATCH /api/admin/products/:id`  | Partial update (at least one field); slug clash is `409`; renaming the slug keeps the old one as a `308` redirect alias                                                                                                    | `200 { data: { product } }`  |
| `DELETE /api/admin/products/:id` | `404` when absent; carts holding it resolve it as unavailable                                                                                                                                                              | `204`                        |

Admin changes are live catalog data, isolated per `x-test-run-id` namespace like everything else. Note the storefront demo fallback mirrors only the seed catalog, so admin-created products exist only when the API answers (the demo state is labelled as such).

Known limitations of this slice:

- **No email delivery yet.** `POST /api/auth/password/forgot` creates a reset token, but outside the test API the token is not delivered anywhere. The forgot-password screen therefore says honestly that a token "has been created" (never that an email was sent), identically for registered and unregistered emails; locally, the token is retrieved through the test API and opened as `/reset-password?token=...` to complete recovery on the reset screen. Email delivery is planned.
- **In-memory state.** Users, sessions, reset tokens and login counters (like the catalog) live in process memory and disappear when the API restarts. Database persistence is planned.
- **Deployment requirement.** Any real deployment must set `NODE_ENV=production`: the test API being force-disabled and the session cookie's `Secure` attribute both depend on it.

## License

MIT. See [LICENSE](LICENSE).
