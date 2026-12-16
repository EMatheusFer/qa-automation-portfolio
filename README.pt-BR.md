# QA Automation Portfolio

[English](README.md) | **Português**

Portfólio de automação de testes de **Matheus** ([@EMatheusFer](https://github.com/EMatheusFer)), construído do zero com ferramentas gratuitas e open source.

## Disponível agora

- **Design system e Storybook** — identidade monocromática em cinza, temas claro e escuro desde o início, design tokens como fonte única da verdade, regras WCAG 2.2 AA e painel de acessibilidade axe-core para checagem manual em cada story (checagem automatizada de a11y no CI está planejada, veja abaixo). As regras estão em [docs/design-system.md](docs/design-system.md).
- **Vitrine da loja (Vue 3 + TypeScript)** — grade de produtos bilíngue EN/PT-BR, busca sem acentos nos dois idiomas, alternância de tema e `data-testid` estáveis e únicos (por exemplo `add-to-cart-prod_headphones`). Consome a API quando disponível e usa um catálogo de demonstração documentado, espelho do seed da API, como fallback.
- **API de catálogo (Node.js + TypeScript + Fastify)** — lista e detalhe de produtos com busca, filtro por categoria, ordenação e paginação, além de endpoints de teste seed/reset/purge para automação. Workers paralelos são isolados pelo header `x-test-run-id`: o purge de um worker nunca vaza para o catálogo do outro.
- **CI com GitHub Actions** — lint, checagem de formatação, typecheck, testes da API, builds dos apps e build do Storybook em todo pull request e em pushes para a `main`.

## Planejado

- Fluxos completos de e-commerce: autenticação, carrinho, checkout com validação de formulário, pedidos e área administrativa.
- **Suíte Cypress (JavaScript)** e **suíte Playwright (TypeScript)** cobrindo os mesmos cenários, UI e API, para comparar as abordagens lado a lado: captura de endpoints, seed/purge via requisições, simulação de rede, paralelismo com isolamento de dados e artefatos de falha (screenshots, vídeos, traces).
- Testes automatizados de acessibilidade do Storybook com `@storybook/addon-vitest`, para violações do axe-core quebrarem o CI em vez de só aparecerem no painel manual de a11y.
- Demo publicada no GitHub Pages.

## Custo: zero

Todo o projeto usa apenas ferramentas e serviços gratuitos:

| Peça                   | Ferramenta                                                 | Custo  |
| ---------------------- | ---------------------------------------------------------- | ------ |
| Repositório e CI/CD    | GitHub + GitHub Actions (repo público, runners padrão)     | Grátis |
| Testes E2E (planejado) | Cypress (open source, sem Cypress Cloud) e Playwright      | Grátis |
| Apps                   | Node.js, Vue 3, Vite, Fastify                              | Grátis |
| Design system          | Storybook com addons gratuitos (docs, a11y, pseudo-states) | Grátis |
| Lint e formatação      | ESLint e Prettier                                          | Grátis |
| Publicação da demo     | GitHub Pages                                               | Grátis |

## Estrutura

```text
qa-automation-portfolio/
├── apps/
│   ├── api/               # API de catálogo Node/TypeScript com endpoints de teste
│   └── storefront/        # loja Vue 3 + design system no Storybook
├── docs/                  # regras do design system e decisões
└── .github/workflows/     # pipeline de CI
# Planejado: tests/cypress (JS) e tests/playwright (TS)
```

## Roadmap

- [x] Definir objetivo, stack e restrição de custo zero
- [x] Criar o repositório público no GitHub
- [x] Design system e Storybook (monocromático, temas claro e escuro)
- [x] API de catálogo com seed/reset/purge isolados por namespace para workers paralelos
- [x] Vitrine da loja consumindo a API (fallback de demonstração documentado)
- [x] CI: lint, formatação, typecheck, testes, builds e build do Storybook
- [ ] Fluxos completos da loja (login, carrinho, checkout, pedidos, admin)
- [ ] Suíte Cypress (JS) com page objects e testes de API
- [ ] Suíte Playwright (TS) com fixtures e testes de API
- [ ] CI rodando as duas suítes E2E com artefatos de falha
- [ ] Deploy da demo no GitHub Pages (CD)
- [ ] README final com badges e decisões técnicas

## Como rodar

Requer Node.js 22.12 ou superior.

```bash
npm install
npm run dev:api     # API em http://127.0.0.1:3333 (endpoints de teste ligados no dev local)
npm run dev:web     # loja em http://127.0.0.1:5173
npm run storybook   # design system em http://localhost:6006
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npm run build-storybook
```

### Configuração da API

| Variável          | Padrão                           | Para quê                                                                                             |
| ----------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `PORT`            | `3333`                           | Porta da API (validada, 1-65535)                                                                     |
| `HOST`            | `127.0.0.1`                      | Endereço de bind; expor a API na rede é uma decisão explícita                                        |
| `CORS_ORIGINS`    | origens locais da loja/Storybook | Origens de navegador permitidas, separadas por vírgula                                               |
| `ENABLE_TEST_API` | desligado                        | Liga `/api/test/seed`, `/api/test/reset` e `/api/test/purge`. Nunca ligue em produção (a API recusa) |

Workers de teste isolam os dados com o header `x-test-run-id` (1-64 caracteres: letras, dígitos, `-`, `_`). Sem o header, as requisições usam o namespace `default`.

## Licença

MIT. Veja [LICENSE](LICENSE).
