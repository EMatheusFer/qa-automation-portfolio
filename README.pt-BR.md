# QA Automation Portfolio

[English](README.md) | **Português**

Portfólio de automação de testes de **Matheus** ([@EMatheusFer](https://github.com/EMatheusFer)), construído do zero com ferramentas gratuitas e open source.

## Objetivo

Mostrar, na prática, automação de testes de ponta a ponta:

- Aplicações web próprias, em **JavaScript** e **TypeScript**, desenhadas para serem testáveis.
- Suíte **Cypress** (JavaScript) e suíte **Playwright** (TypeScript) cobrindo os mesmos cenários, para comparar abordagens.
- **CI/CD com GitHub Actions** em repositório público: lint e testes a cada push e pull request, com relatórios e artefatos de falha.
- Versionamento com Git, fluxo de branches e pull requests.

## Custo: zero

Todo o projeto usa apenas ferramentas e serviços gratuitos:

| Peça | Ferramenta | Custo |
| --- | --- | --- |
| Repositório e CI/CD | GitHub + GitHub Actions (repo público, runners padrão) | Grátis |
| Testes E2E | Cypress (open source, sem Cypress Cloud) | Grátis |
| Testes E2E | Playwright | Grátis |
| Apps | Node.js + Vite | Grátis |
| Publicação da demo | GitHub Pages | Grátis |

## Estrutura planejada

```text
qa-automation-portfolio/
├── apps/                  # aplicações web testáveis (JS e TS)
├── tests/
│   ├── cypress/           # suíte Cypress em JavaScript
│   └── playwright/        # suíte Playwright em TypeScript
├── docs/                  # decisões, arquitetura e roadmap
└── .github/workflows/     # pipelines de CI/CD
```

## Roadmap

- [x] Definir objetivo, stack e restrição de custo zero
- [x] Criar o repositório público no GitHub
- [ ] Primeira aplicação web testável (login, CRUD, formulários, busca)
- [ ] Suíte Cypress (JS) com page objects e testes de API
- [ ] Suíte Playwright (TS) com fixtures e testes de API
- [ ] CI rodando as duas suítes em push e PR, com artefatos
- [ ] Deploy da demo no GitHub Pages (CD)
- [ ] README final com badges, como rodar local e decisões técnicas

## Como rodar

Em breve, conforme as aplicações e suítes forem adicionadas.

## Licença

MIT. Veja [LICENSE](LICENSE).
