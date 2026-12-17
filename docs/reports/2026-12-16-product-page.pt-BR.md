# Relatório — Página de produto (fatia 3 da loja)

Data: 2026-12-16 · Implementação: Diego Ferreira · Revisão: Bruno Carvalho · Relatório: Lucas Mendes

## O que entrou

- Rota `/products/:slug`, aberta para visitante, com breadcrumb
  Início → Catálogo → Categoria → Produto (o item atual não é link e
  leva `aria-current="page"`; a categoria volta ao catálogo já filtrado).
- Detalhe completo em EN/PT-BR e claro/escuro pelos tokens existentes:
  nome, descrição, categoria, avaliação, preço formatado no idioma e
  estado exato de estoque — em estoque com a quantidade de unidades,
  últimas unidades (5 ou menos) nomeando o que resta, e esgotado
  marcado como indisponível com seletor e botão desabilitados. O estado
  é sempre texto, nunca só cor (WCAG 2.2 AA).
- Seletor de quantidade (`QuantitySelector`) com botões −/+ e campo
  numérico: nunca emite 0 com estoque, fração ou mais do que o estoque.
  A regra pura mora em `src/product/productDetail.ts`
  (`clampQuantity`/`stockState`), testável sem montar a tela.
- Nome do produto nos cards da home e do catálogo vira link para a
  página (`product-link-<id>`, testid único por item da lista).
- Adicionar ao carrinho soma a quantidade escolhida ao contador e
  anuncia o resultado com `aria-live` ("Adicionados 3 × …"). O carrinho
  de verdade é a próxima fatia; aqui o contador continua provisório.
- Título da aba acompanha nome do produto + idioma.

## Decisões (padrão de mercado, documentadas)

- **Mesma honestidade de dados do catálogo**: API primeiro
  (`GET /api/products/:idOrSlug`, que já existia); fallback para o
  catálogo demo só quando a API está inalcançável, sempre rotulado
  (`product-source` com `data-source`, aviso + tentar de novo). Um 404
  real mostra "Produto não encontrado" — nunca é mascarado com demo.
- **Quantidade limitada ao estoque na tela** (e de novo na API, na fatia
  do carrinho/checkout): o seletor desabilita o "+" no limite em vez de
  deixar o usuário errar e receber erro depois.
- **Sem biblioteca nova**: breadcrumb, seletor e detalhe são componentes
  próprios do design system, com stories no Storybook neste PR
  (em estoque, últimas unidades, esgotado, PT-BR, mobile).

## Revisão do Bruno (achados e correções)

1. O estado "produto não encontrado" não tinha `h1` (o `EmptyState`
   renderizava `h2`), quebrando a ordem de títulos e o foco
   pós-navegação do roteador. Correção: `EmptyState` ganhou
   `headingLevel` e a página usa nível 1 com `tabindex="-1"`.
2. O contador provisório do carrinho passou a receber quantidade, mas
   home/catálogo emitiam o id do produto — o clique deixaria de somar.
   Correção: os handlers somam 1 explicitamente até a fatia do carrinho.

## Testes

- Unitários: `clampQuantity`/`stockState` (limites de estoque, fração,
  NaN, esgotado) — 6 novos.
- Integração/cliente de API: `catalogApi.get` (slug, 404 tipado, payload
  malformado) e `loadProduct` (API, fallback demo só em falha de rede,
  404 nunca mascarado) — 6 novos.
- Rota: visitante abre `/products/:slug` — 1 novo.
- Total da loja: 95 testes (eram 82); API inalterada com 90. Suíte
  completa: 185 testes.

## Como rodar local

```bash
npm install
npm run dev:api   # API em http://127.0.0.1:3333
npm run dev:web   # loja em http://127.0.0.1:5173 — abra /catalog e clique num produto
npm run storybook # componentes novos em Components/ProductDetail etc.
npm test && npm run lint && npm run typecheck && npm run build && npm run build-storybook
```
