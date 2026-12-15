# QA Automation Portfolio

**English** | [Português](README.pt-BR.md)

End-to-end test automation portfolio by **Matheus** ([@EMatheusFer](https://github.com/EMatheusFer)), built from scratch with free, open-source tools only.

## What this project shows

- **Testable web applications** built in **JavaScript** and **TypeScript**, designed for automation from day one: stable `data-testid` selectors, predictable seed data, and state reset.
- **Cypress suite (JavaScript)** and **Playwright suite (TypeScript)** covering the same user journeys, so the two approaches can be compared side by side.
- **UI and API testing** for the same flows: authentication, CRUD, form validation, search and filtering, cart and checkout.
- **CI/CD with GitHub Actions** on a public repository: lint and both test suites on every push and pull request, with failure artifacts (screenshots, videos, traces) and a live demo deployed to GitHub Pages.
- **Professional Git workflow**: protected `main`, feature branches, pull requests with green CI, and small descriptive commits.

## Zero cost, by design

Every piece of this stack is free:

| Piece | Tool | Cost |
| --- | --- | --- |
| Repository and CI/CD | GitHub + GitHub Actions (public repo, standard runners) | Free |
| E2E tests | Cypress (open source, no Cypress Cloud) | Free |
| E2E tests | Playwright | Free |
| Applications | Node.js + Vite | Free |
| Demo hosting | GitHub Pages | Free |

## Planned structure

```text
qa-automation-portfolio/
├── apps/                  # testable web applications (JS and TS)
├── tests/
│   ├── cypress/           # Cypress suite in JavaScript
│   └── playwright/        # Playwright suite in TypeScript
├── docs/                  # architecture decisions and roadmap
└── .github/workflows/     # CI/CD pipelines
```

## Roadmap

- [x] Define the goal, the stack, and the zero-cost constraint
- [x] Create the public GitHub repository
- [ ] First testable web application (auth, CRUD, forms, search)
- [ ] Cypress suite (JS) with page objects and API tests
- [ ] Playwright suite (TS) with fixtures and API tests
- [ ] CI running both suites on push and PR, with artifacts
- [ ] Demo deployment to GitHub Pages (CD)
- [ ] Final README with badges, local setup, and technical decisions

## Running locally

Coming soon, as the applications and suites land.

## License

MIT. See [LICENSE](LICENSE).
