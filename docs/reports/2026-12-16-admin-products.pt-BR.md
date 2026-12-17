# Relatório — Admin CRUD de produtos (fatia 6 da loja)

Data: 2026-12-16 · Implementação: Diego Ferreira · Revisão: Bruno Carvalho · Relatório: Lucas Mendes

## O que entrou

- **Papel (role) no usuário**: `customer` ou `admin`, presente na
  sessão e nas respostas de auth. O cadastro público **sempre** cria
  cliente — mandar `role: "admin"` no cadastro é erro de validação,
  sem caminho de auto-promoção. Nesta demo, admin só nasce semeado
  pela API de teste (`POST /api/test/users` com `"role": "admin"`),
  que nunca roda em produção. Como criar um admin local está no README.
- **API admin** (`/api/admin/products`): listar tudo, criar, editar
  (parcial) e excluir produtos, com o papel imposto no servidor —
  visitante `401`, cliente `403`. Slug duplicado é
  `409 SLUG_ALREADY_EXISTS`; payload estrito e bilíngue (nome e
  descrição EN/PT obrigatórios, preço em centavos com teto, estoque e
  avaliação limitados).
- **Página `/admin`** em EN/PT-BR e claro/escuro: tabela com todos os
  produtos (testids por slug: `admin-edit-<slug>`,
  `admin-delete-<slug>`), formulário de criar/editar com validação por
  campo e foco no primeiro inválido, conflito de slug mostrado no
  campo do slug, e exclusão com confirmação na própria linha avisando
  que carrinhos com o produto vão marcá-lo indisponível. Cliente logado
  vê estado "acesso de admin necessário" honesto; o link Admin no
  cabeçalho só aparece para admin.
- **Mudança ao vivo**: produto criado/editado aparece na hora no
  catálogo, na página do produto, na resolução do carrinho (preço
  atual) e no checkout. Excluído vira indisponível no carrinho e 404
  na página — comportamento já coberto pelas fatias anteriores.
- Stories de `AdminProductForm` (criar, editar, slug ocupado, PT-BR,
  mobile) e do cabeçalho admin neste PR.

## Decisões (padrão de mercado, documentadas)

- **Autorização no servidor, sempre**: esconder o link no front é só
  UX; quem barra é a API (`401`/`403`), com teste nas quatro rotas.
- **Admin só via seed de teste**: sem tela de "promover usuário" nesta
  demo, o caminho seguro e testável é a API de teste — o mesmo padrão
  de seed/purge que as suítes Cypress/Playwright vão usar.
- **Preço digitado em dólares, convertido para centavos** na borda
  (`45,99` e `45.99` funcionam): float nunca chega à API.
- **Fallback demo não conhece produto do admin** (ele espelha só o
  seed): com a API fora, o estado demo continua rotulado e o produto
  novo simplesmente não existe ali — documentado no README.

## Revisão do Bruno (achados e correções)

1. Tipo de retorno do `requireUser` não incluía `role` (o helper novo
   de admin não compilava contra ele): trocado pelo `PublicUser`
   compartilhado, fonte única do formato.
2. Fixtures de usuário nas stories/testes precisaram do papel com
   `as const` para o tipo fechar sem afrouxar o `AuthUser`.

## Testes

- API (integração): cadastro sem auto-promoção, `401`/`403` nas quatro
  rotas, CRUD completo ao vivo no catálogo público, slug duplicado,
  validação estrita campo a campo, isolamento por namespace —
  4 novos (108 no total).
- Loja (unitário + integração): validação do formulário (slug,
  bilíngue, preço→centavos, estoque, avaliação), cliente admin com
  conflito/forbidden/rede, rota `/admin` protegida com retorno —
  8 novos (127 no total).
- Suíte completa: **235 testes**. Com isso o e-commerce está completo:
  catálogo, página de produto, carrinho com merge, checkout com
  pagamento simulado, pedidos e admin. Cypress/Playwright continuam
  fora, aguardando a direção do Matheus.

## Como rodar local

```bash
npm install
npm run dev:api   # API em http://127.0.0.1:3333 (test API ligada no dev)
# crie o admin (uma vez):
curl -X POST http://127.0.0.1:3333/api/test/users -H 'content-type: application/json' \
  -d '{"name":"Admin","email":"admin@example.com","password":"correct-horse-8","role":"admin"}'
npm run dev:web   # loja em http://127.0.0.1:5173 — entre como admin e abra /admin
npm run storybook # Components/AdminProductForm
npm test && npm run lint && npm run typecheck && npm run build && npm run build-storybook
```
