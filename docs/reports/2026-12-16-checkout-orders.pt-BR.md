# Relatório — Checkout e pedidos (fatia 5 da loja)

Data: 2026-12-16 · Implementação: Diego Ferreira · Revisão: Bruno Carvalho · Relatório: Lucas Mendes

## O que entrou

- **Identificação obrigatória**: `/checkout` é rota protegida — o
  visitante é mandado para o login e volta ao checkout depois de
  entrar (o carrinho de visitante se funde ao da conta no caminho,
  regra da fatia anterior). A API também exige sessão: visitante não
  cria nem lê pedido (`401`).
- **Formulário com validação por campo**: contato/endereço de entrega
  e pagamento, erro em texto junto ao campo, foco no primeiro campo
  inválido, `autocomplete` correto em cada campo (WCAG 2.2 AA).
  Cartão validado com Luhn, validade MM/AA (vale até o fim do mês) e
  CVC de 3–4 dígitos.
- **Pagamento simulado, custo zero, sem gateway**: cartão de teste
  `4242 4242 4242 4242`. O número completo **nunca sai do navegador**:
  a API recebe só os 4 últimos dígitos e a validade — e rejeita número
  completo na validação. Não há PAN para guardar, vazar ou logar.
- **Resumo com frete**: grátis a partir de US$ 75 de subtotal, senão
  US$ 7,99 fixos, com aviso de quanto falta para o frete grátis. A
  mesma regra roda na API (fonte da verdade) e na tela (prévia).
- **Item indisponível bloqueia** o checkout com explicação e volta ao
  carrinho — nada é removido ou cobrado em silêncio.
- **Confirmação de pedido** (`/orders/:id`): baixa de estoque
  tudo-ou-nada (nenhuma linha curta deixa o catálogo meio baixado),
  carrinho limpo, preços cobrados congelados no pedido (snapshot),
  endereço e cartão final. **Pedidos em Minha conta**, mais recentes
  primeiro; pedido de outra conta responde não-encontrado, sem vazar
  existência.
- **Idempotência**: cada tentativa de checkout leva uma
  `Idempotency-Key`; se a rede falhar depois de o pedido entrar, a
  retentativa devolve o mesmo pedido sem duplicar nem baixar estoque
  de novo. Stories de `CheckoutForm`, `OrderSummary` e `OrderDetails`
  neste PR, EN/PT-BR e claro/escuro.

## Decisões (padrão de mercado, documentadas)

- **Frete grátis ≥ US$ 75 / US$ 7,99 abaixo**: regra simples, comum em
  e-commerce, fácil de testar nas bordas (74,99 vs 75,00 têm teste).
- **Snapshot no pedido**: pedido é documento histórico; mudar preço no
  catálogo depois não reescreve o que foi cobrado.
- **Idempotency-Key no checkout**: padrão de APIs de pagamento para
  retry seguro; aqui protege estoque e evita pedido duplicado.

## Revisão do Bruno (achados e correções)

1. A página do pedido mostrava o título "Pedido confirmado" também no
   estado não-encontrado, com dois `h1`. Correção: título condicional.
2. Checkout com merge do carrinho falho tentaria comprar a partir do
   carrinho da conta (possivelmente vazio) em vez de explicar.
   Correção: estado de erro do carrinho bloqueia com tentar de novo.
3. Copy morta da fatia anterior ("checkout na próxima fatia") removida.

## Testes

- API (unitário + integração): regra de frete nas bordas, visitante
  barrado, confirmação com baixa de estoque + carrinho limpo +
  snapshot, frete fixo abaixo do limite, carrinho vazio/indisponível/
  cartão vencido/número completo rejeitados sem tocar o estoque,
  idempotência, isolamento por usuário/namespace, purge por ID —
  7 novos (104 no total).
- Loja (unitário + integração): validação campo a campo, Luhn,
  validade, payload só com final do cartão, cliente de pedidos com
  chave de idempotência, rota protegida com retorno pós-login —
  12 novos (119 no total).
- Suíte completa: **223 testes**.

## Como rodar local

```bash
npm install
npm run dev:api   # API em http://127.0.0.1:3333
npm run dev:web   # loja em http://127.0.0.1:5173 — encha o carrinho, entre, feche com 4242 4242 4242 4242
npm run storybook # Components/CheckoutForm, OrderSummary, OrderDetails
npm test && npm run lint && npm run typecheck && npm run build && npm run build-storybook
```
