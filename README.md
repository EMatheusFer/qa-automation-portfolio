# QA Automation Portfolio

**English** | [Português](README.pt-BR.md)

End-to-end test automation portfolio by **Matheus** ([@EMatheusFer](https://github.com/EMatheusFer)), built from scratch with free, open-source tools only.

## Available now

- **Design system and Storybook** — monochrome grayscale identity, light and dark themes from day one, design tokens as the single source of truth, WCAG 2.2 AA rules, and an axe-core accessibility panel for manual checks on each story (automated a11y checks in CI are planned, see below). Rules live in [docs/design-system.md](docs/design-system.md).
- **Storefront showcase (Vue 3 + TypeScript)** — bilingual EN/PT-BR product grid with accent-insensitive search in both languages, theme toggle, and stable, unique `data-testid` selectors (for example `add-to-cart-prod_headphones`). It consumes the API when available and falls back to a documented demo catalog that mirrors the API seed.
- **Catalog API (Node.js + TypeScript + Fastify)** — product list/detail with search, category filter, sorting and pagination, plus test-only seed/reset/purge endpoints for automation. Parallel test workers are isolated by the `x-test-run-id` header, so one worker's purge never leaks into another worker's catalog.
- **CI with GitHub Actions** — lint, formatting check, typecheck, API tests, app builds and the Storybook build on every pull request and on pushes to `main`.

## Planned

- Full e-commerce flows: authentication, cart, checkout with form validation, orders, and an admin area.
- **Cypress suite (JavaScript)** and **Playwright suite (TypeScript)** covering the same user journeys, UI and API, so the two approaches can be compared side by side: endpoint capture, seed/purge through requests, network simulation, parallelism with data isolation, and failure artifacts (screenshots, videos, traces).
- Automated Storybook accessibility tests with `@storybook/addon-vitest`, so axe-core violations fail CI instead of only appearing in the manual a11y panel.
- Live demo deployed to GitHub Pages.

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
│   ├── api/               # Node/TypeScript catalog API with test endpoints
│   └── storefront/        # Vue 3 storefront + Storybook design system
├── docs/                  # design system rules and decisions
└── .github/workflows/     # CI pipeline
# Planned: tests/cypress (JS) and tests/playwright (TS)
```

## Roadmap

- [x] Define the goal, the stack, and the zero-cost constraint
- [x] Create the public GitHub repository
- [x] Design system and Storybook (monochrome, light and dark themes)
- [x] Catalog API with namespaced seed/reset/purge for parallel workers
- [x] Storefront showcase consuming the API (demo fallback documented)
- [x] CI: lint, format check, typecheck, tests, builds, Storybook build
- [ ] Full store flows (auth, cart, checkout, orders, admin)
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

### API configuration

| Variable          | Default                            | Purpose                                                                                                               |
| ----------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `PORT`            | `3333`                             | API port (validated, 1-65535)                                                                                         |
| `HOST`            | `127.0.0.1`                        | Bind address; exposing the API on the network is an explicit opt-in                                                   |
| `CORS_ORIGINS`    | local storefront/Storybook origins | Comma-separated browser origins allowed to call the API                                                               |
| `ENABLE_TEST_API` | off                                | Enables `/api/test/seed`, `/api/test/reset`, `/api/test/purge`. Never enable in production (the API refuses it there) |

Test workers isolate their data with the `x-test-run-id` header (1-64 chars: letters, digits, `-`, `_`). Without the header, requests use the `default` namespace.

## License

MIT. See [LICENSE](LICENSE).
