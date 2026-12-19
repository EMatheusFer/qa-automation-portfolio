# Relatório — Correção dos achados médios do pente fino e escopo fechado

Data: 2026-12-19 · Decisões de produto: Matheus (aprovação das
recomendações do pente fino) · Implementação: Diego Ferreira ·
Revisão independente: Bruno Carvalho · Relatório: Lucas Mendes

Branch `fix/idempotency-conflict-and-empty-json-body`. Antes desta
fatia, os documentos do pente fino caixa-preta foram publicados e
mergeados (PR #13). Este relatório explica, em linguagem simples, o
que foi corrigido, por quê, e o que ficou de fora de propósito.

## O que mudou

### 1. ACH-U1 — Chave de idempotência reusada com compra diferente agora é recusada (médio)

**O problema.** A `Idempotency-Key` existe para a retentativa segura:
se a rede cair depois que o servidor confirmou a compra, repetir a
requisição com a mesma chave devolve o mesmo pedido, sem duplicar
pedido nem baixar estoque de novo. Mas o comportamento antigo devolvia
o pedido antigo **para qualquer** reuso da chave — inclusive se a
pessoa enchesse o carrinho de novo, com outra compra, e reusasse a
chave por engano. A resposta era `200` (sucesso) com o pedido velho: a
"segunda compra" nunca acontecia, e nada avisava. Sucesso fingido em
operação de dinheiro é exatamente o caso que um entrevistador sênior
explora.

**A correção** (contrato no estilo Stripe, que é o padrão de mercado
aqui):

- Mesma chave + **mesma compra** (mesmo endereço de entrega, mesmo
  resumo de pagamento e mesmas linhas do carrinho; carrinho vazio é o
  formato normal da retentativa, porque o primeiro checkout o limpou)
  → `200` com o pedido original, sem duplicar nada.
- Mesma chave + **compra diferente** (endereço, pagamento ou carrinho
  diferentes) → `409 IDEMPOTENCY_KEY_REUSED`, sem mudar nada: carrinho
  intacto, estoque intacto, nenhum pedido novo. Compra nova pede chave
  nova — a loja já gera uma chave por tentativa de checkout.
- Preço **não** entra na comparação: o pedido congela o preço cobrado,
  e uma mudança de preço no catálogo entre as tentativas não pode
  transformar retentativa legítima em conflito.
- A chave é **por usuário**: a mesma chave em outra conta é o checkout
  daquela conta, nunca uma janela para o pedido alheio.
- Checkout **recusado** (validação, estoque, carrinho vazio) **não
  queima a chave**: corrigir o problema e repetir com a mesma chave
  funciona. Isso fecha a parte do CON-033 que estava bloqueada.

### 2. ACH-U2 — Logout com corpo vazio JSON não falha mais em silêncio (médio)

**O problema.** Muitos clientes HTTP mandam sempre
`Content-Type: application/json`, mesmo sem corpo. O parser JSON
padrão do Fastify rejeitava corpo vazio com `400` **antes** de a rota
rodar. Nos `DELETE` isso era só chato; no **logout** era grave: a
resposta era erro e **a sessão continuava viva** — ação de segurança
falhando em silêncio.

**A correção** é geral, no parser, não um remendo na rota de logout:
corpo vazio (ou só espaços) com `Content-Type: application/json` conta
como "sem corpo". Rotas sem corpo (logout, `DELETE`s) funcionam e o
logout responde `204` encerrando a sessão, repetível sem erro. Rotas
que precisam de campos respondem o `400` de validação normal,
nomeando o campo. JSON realmente malformado continua `400 BAD_REQUEST`
— honestidade mantida dos dois lados.

### 3. Slug antigo redireciona (decisão de escopo, implementada)

Verificamos: **não redirecionava** — renomear o slug no admin fazia o
link antigo responder `404`. Agora o slug antigo vira um **alias**:
`GET /api/products/<slug-antigo>` responde `308` (redirect permanente)
para o slug canônico, a tela do produto reescreve a URL para o slug
atual sem criar entrada no histórico, e o slug antigo fica **reservado**
enquanto o redirect existir (outro produto não pode tomá-lo:
`409 SLUG_ALREADY_EXISTS`). Renomear de volta inverte os papéis;
excluir o produto mata os aliases (`404` honesto); reset/purge limpam;
seed preserva o redirect em vez de matá-lo em silêncio (achado do
Bruno na revisão, corrigido com teste).

### 4. Achados baixos baratos que entraram junto

- **ACH-U6** — Respostas privadas (auth, conta, carrinho, pedidos,
  admin, API de teste) agora carregam `Cache-Control: no-store`, e toda
  resposta da API carrega `X-Content-Type-Options: nosniff`. O catálogo
  público continua cacheável.
- **ACH-U9** — Senha só de espaços (8 espaços passavam na regra de
  tamanho) agora é recusada no cadastro e na troca de senha.
- **ACH-U5 / ACH-U7 / ACH-U10 (documentação)** — O README dizia que o
  e-mail do checkout era "sempre da sessão", mas a API aceita outro
  (legítimo, ex.: presente): a documentação foi corrigida para contar a
  verdade (pré-preenchido da sessão, editável). Também documentamos o
  contrato que faltava: quantidade máxima 99 por linha, `priceCents`
  mínimo 1 (sem produto de preço zero), `shippingAddress.email`
  obrigatório, formato da `Idempotency-Key` e que `productId` do
  carrinho também aceita o slug.

### 5. Escopo fechado e isolamento, documentados

- `AGENTS.md`: a base de isolamento dos testes é **dado único por teste
  - seed/purge por ID via requisição** (o padrão da empresa do
    Matheus); o namespace `x-test-run-id` é só camada extra para catálogo
    controlado, e segurança/concorrência rodam **sem** namespace.
- `README.md` e `README.pt-BR.md`, seção nova **Closed scope / Escopo
  fechado**: sem ciclo de vida de pedido (nasce `confirmed` e fica),
  sem cupom, sem imposto, um endereço salvo por usuário, limiar de
  últimas unidades **≤ 5** (já era o comportamento do código —
  `LOW_STOCK_THRESHOLD = 5` — agora está escrito como regra), slug
  antigo redireciona.

## O que ficou de fora, de propósito

- **ACH-U3** (adicionar acima do estoque capa em silêncio na resposta):
  a quantidade final é observável e a tela limita o seletor; sinalizar
  na resposta é mudança de contrato do carrinho — fica para decidir
  junto da passada de UI, como o Bruno recomendou.
- **ACH-U4** (restore/merge criam linha de produto inexistente):
  comportamento documentado e justificado (só o próprio carrinho, nunca
  cobrado). É decisão confirmada, não bug escondido.
- **ACH-U8** (sem rate-limit em forgot/register): sem entrega de e-mail,
  o risco hoje é teórico; entra junto com a entrega de e-mail, quando o
  limite certo puder ser medido. O login já tem lockout.
- **ACH-U10 (restante)**: `"state":""` × ausente e método errado → `404`
  (sem `405`) são leniências consistentes e documentadas como aceitáveis
  na matriz; recusar agora quebraria clientes sem ganho de segurança.

## Revisão do Bruno

Revisão independente sobre o diff inteiro. Dois achados reais, os dois
corrigidos antes do PR: (1) o comentário da defesa CSRF tinha ficado
sobre o bloco de headers novos, descrevendo o código errado; (2) o
seed do catálogo matava o redirect de slug em silêncio — agora o slug
renomeado vira alias também no seed, com teste unitário. Sem achados
bloqueantes restantes.

## Testes

- Antes: 383 testes (127 API + 256 loja). Depois: **390** (134 API +
  256 loja) — 7 testes novos de API cobrindo os dois achados médios
  (conflito de chave com carrinho/endereço diferentes, chave não
  queimada, chave de outro usuário, logout com corpo vazio JSON e
  sessão morta, corpo vazio × JSON malformado), o redirect de slug
  (308, reserva, renomear de volta, exclusão) e os baixos (headers,
  senha de espaços, alias no seed).
- Lint, `format:check`, typecheck, suíte completa e builds verdes
  localmente; CI do GitHub verde no PR.

## Glossário rápido

- **Idempotência**: repetir a mesma operação produz o mesmo resultado
  uma única vez — retentativa segura sem duplicar pedido/estoque.
- **409 Conflict**: "o pedido faz sentido, mas conflita com o estado
  atual" — aqui, a chave já pertence a outra compra.
- **308 Permanent Redirect**: "este endereço mudou para sempre, use o
  novo" — navegadores e clientes HTTP seguem automaticamente.
- **Alias de slug**: o nome antigo do produto, guardado só para
  redirecionar para o nome atual.
- **`no-store` / `nosniff`**: "não guarde esta resposta em cache" /
  "não tente adivinhar outro tipo de conteúdo para este JSON".
- **Namespace (`x-test-run-id`)**: gaveta isolada de dados por execução
  de teste — camada extra, não a base do isolamento.
