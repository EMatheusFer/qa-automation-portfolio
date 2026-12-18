# Relatório — Sign in único, interruptor de modo escuro e Minha conta / Meus pedidos separados

Data: 2026-12-18 · Pedido: Matheus Ferreira · Decisão de produto:
Sofia Almeida (opção B) · Implementação: Diego Ferreira · Revisão:
Bruno Carvalho · Relatório: Lucas Mendes

Branch `feat/single-sign-in-button`. Este relatório explica, em
linguagem simples, o que mudou e por quê. Os termos novos em inglês
estão traduzidos no glossário no fim.

## O pedido do Matheus

Três ajustes de experiência, juntos na mesma branch:

1. **Um único botão de entrada no cabeçalho** para o visitante:
   só **Sign in** (Entrar). Quem ainda não tem conta cria a conta
   dentro da tela de login, sem dois botões competindo no topo.
2. **Modo escuro como interruptor** (toggle switch, o botãozinho
   liga/desliga), no lugar das opções separadas Claro/Escuro.
3. **Tirar o "Continue shopping" (Continuar comprando) da tela
   Minha conta** — ali ele não fazia sentido.

No caminho, a Sofia levantou um problema maior na área da conta, e
a decisão dela (opção B, abaixo) entrou nesta mesma PR, junto com
um número de pedido amigável para a lista de pedidos não mostrar
mais o código interno cru.

## 1. Sign in único no header, Create account dentro do login

- Para o visitante, o cabeçalho agora mostra **um único botão
  principal: Sign in**. O antigo botão **Create account** saiu do
  cabeçalho (o testid `header-create-account` não existe mais).
- Na tela de login, abaixo do formulário, ficou a pergunta "New to
  QA Store?" (Novo na QA Store?) e um **botão secundário de largura
  total, com borda: Create account** (Criar conta). Antes era só um
  link de texto discreto; agora é uma ação secundária clara — visível
  para quem não tem conta, sem competir com o botão principal de
  entrar.
- Por baixo, continua sendo um **link** (navega para `/register`),
  não um botão de envio: ele não submete o formulário de login.
  E ele **preserva o destino pós-login**: se a pessoa foi mandada
  ao login porque tentou abrir o checkout, criar a conta no meio do
  caminho ainda devolve a pessoa ao checkout depois.
- Por quê: dois botões de conta lado a lado no topo obrigam o
  visitante a decidir antes de saber o que quer, e ocupam o espaço
  mais nobre da loja. Uma entrada só, com a criação de conta como
  passo seguinte óbvio dentro do login, é o desenho mais comum em
  lojas grandes — e o cabeçalho fica mais limpo, principalmente no
  celular.

## 2. Toggle switch de modo escuro acessível

O controle de tema virou um **interruptor de verdade**, o mesmo
componente nos dois lugares onde ele aparece:

- **No cabeçalho do visitante**: papel acessível `role="switch"`,
  com o rótulo visível **Dark mode** (Modo escuro) e o estado em
  `aria-checked`: ligado = modo escuro ativo, desligado = modo
  claro. O rótulo não muda (não é mais "Claro"/"Escuro" nomeando o
  destino); quem diz o estado é o interruptor — trilho e bolinha
  deslizando, com ícone de sol/lua dentro da bolinha.
- **Dentro do menu da conta (logado)**: o mesmo interruptor visual,
  mas com papel `role="menuitemcheckbox"`. Por quê a diferença? O
  padrão de acessibilidade para menus (APG, o guia de padrões da
  W3C) só aceita certos papéis como filhos de um menu — um
  `switch` solto dentro de um menu é inválido para o leitor de
  tela; o item de menu marcável (`menuitemcheckbox`) é o
  equivalente correto ali, com o mesmo `aria-checked`. Visual,
  estado e comportamento são idênticos; muda só a "etiqueta" que o
  leitor de tela lê.
- As antigas opções **Light/Dark como itens de rádio**
  (`menuitemradio`, escolher um de dois) saíram: modo escuro é
  sim/não, e interruptor comunica isso melhor que duas opções.
- Detalhes que importam: o rótulo visível é o nome acessível
  (regra WCAG de "rótulo no nome" — quem usa comando de voz fala o
  que vê); a linha inteira é o alvo de toque (44px); Espaço/Enter
  ativam pelo teclado; as setas do menu incluem o interruptor na
  navegação; o menu continua aberto ao alternar, para a pessoa ver
  o tema mudar; e quem prefere menos movimento
  (`prefers-reduced-motion`) não vê a animação de deslizar.

## 3. Remoção do Continue shopping da Minha conta

O link **Continue shopping** (Continuar comprando) saiu da tela
Minha conta, junto com o texto dele no arquivo de mensagens. A
Minha conta é a tela de **quem você é** (nome, e-mail, desde
quando); mandar a pessoa "continuar comprando" dali era ruído — o
catálogo já está no cabeçalho, a um clique, em qualquer tela.
Atenção ao escopo: ele saiu **só da Minha conta**. Onde faz sentido
continuar comprando — por exemplo na tela de pedidos vazia
("Browse the catalog", Ver o catálogo) e no detalhe do pedido — a
ação continua existindo.

## 4. Decisão da Sofia (opção B): Minha conta e Meus pedidos separados

### O problema

Antes, **My account** (Minha conta) e **My orders** (Meus pedidos)
no menu do avatar levavam para **a mesma tela**: a conta, com a
lista de pedidos embutida embaixo e uma âncora (`/account#orders`)
rolando até ela. Dois rótulos no menu, um destino só — a pessoa
clica em "Meus pedidos", cai numa tela intitulada "Minha conta" e
precisa entender que os pedidos estão mais abaixo. É um
**anti-padrão** (um desenho conhecido por confundir): o nome do
clique promete uma tela e entrega outra.

### A decisão e o motivo de mercado

A Sofia propôs opções e a escolhida foi a **opção B: separar as
duas telas de verdade**, que é o padrão reconhecível de e-commerce
— lojas em Shopify e a Amazon tratam conta/perfil e pedidos como
áreas distintas, cada uma com sua página, seu título e seu
endereço. Com isso:

- **`/account` — Minha conta**: nome, e-mail e "conta criada em",
  somente leitura nesta PR.
- **`/orders` — Meus pedidos**: a lista de pedidos confirmados, do
  mais recente para o mais antigo, com título, subtítulo, estados
  de carregando/erro/vazio próprios.
- As duas telas compartilham uma **navegação de abas** (Minha conta
  | Meus pedidos) para trocar de área sem voltar ao menu. São links
  para rotas reais, não abas ARIA de mentira: cada tela é uma
  página, o histórico do navegador funciona normal e
  `aria-current="page"` marca onde a pessoa está.
- Os itens do menu do avatar agora apontam cada um para sua tela, e
  as duas continuam protegidas: visitante é mandado ao login e
  volta para a tela que pediu.

### PR 1 agora, PR 2 depois — o que ficou fora

Esta é a **PR 1** da decisão: separar as telas e arrumar a lista de
pedidos. A **PR 2, futura e fora desta PR**, é o que dá conteúdo
novo à Minha conta: **perfil editável** (editar nome etc.),
**endereço salvo** na conta e **usar esse endereço no checkout**
(preencher a entrega a partir dele). Nada disso entrou aqui — a
Minha conta segue somente leitura, de propósito, para a separação
ser revisável sozinha.

## 5. Número de pedido amigável (#1001) e linha redesenhada

- Cada pedido ganhou um **número amigável sequencial**: `#1001`,
  `#1002`, `#1003`… A API atribui o número na criação do pedido,
  **por namespace** (o espaço isolado de cada execução de teste,
  `x-test-run-id`): cada namespace começa do `#1001` e numera sem
  reutilizar número enquanto ele vive; resetar o namespace volta a
  numeração ao início, para os cenários de teste verem números
  previsíveis.
- O **id interno** (`ord_` + UUID, aquele código longo e feio)
  continua existindo — é ele que a API, os testes e o endereço do
  detalhe (`/orders/:id`) usam — mas **nunca mais aparece na tela**.
  Na lista ele só vive no `data-testid` da linha, que é ferramenta
  de teste, não interface.
- A **linha do pedido foi redesenhada** no padrão reconhecível de
  lista de pedidos: número `#1001` em destaque com **selo de status**
  (Confirmed/Confirmado), **data por extenso** no idioma ativo,
  **resumo dos itens** (os dois primeiros, com "+N a mais" quando
  há mais), **total**, **quantidade de itens** e um **View details**
  (Ver detalhes) com setinha. A linha inteira é um link para o
  detalhe, e o nome acessível dela carrega número, data, status,
  quantidade e total — o leitor de tela ouve o resumo completo.
  O mesmo formato (número, data, total) vale no detalhe do pedido e
  na confirmação do checkout, vindo de um único lugar de formatação.
- **Sem recompra (buy again) e sem miniatura do produto**, por
  decisão de produto: recompra exige regras que ainda não existem
  (estoque atual, preço atual, o que fazer com item que saiu de
  linha) e miniatura exigiria guardar a imagem no pedido ou aceitar
  imagem quebrada quando o produto muda. Inventar isso aqui
  esconderia decisão de negócio dentro de um ajuste visual; fica
  para quando o Matheus quiser, como fatia própria.

## 6. Desvio do `replace` no redirect `/account#orders` (aprovado pelo Bruno)

Links antigos para `/account#orders` (favoritos, menu antigo)
precisam cair em `/orders`. O plano inicial era redirecionar com
`replace` (substituir a entrada atual do histórico). A implementação
**desviou** disso, e o Bruno aprovou o desvio com evidência:

- O redirect acontece na **guarda de rota** (o porteiro que roda
  antes de a navegação ser confirmada): ao ver `/account#orders`,
  ela devolve `/orders` e a URL antiga **nunca entra no histórico**.
- Com `replace`, o efeito seria o contrário do desejado: ele
  **comeria a página anterior** do histórico. Exemplo: a pessoa está
  no catálogo, clica num link antigo `/account#orders` e cai em
  `/orders`; apertando **Back** (Voltar), com `replace` ela pularia
  o catálogo.
- **Evidência**: teste automatizado navega catálogo →
  `/account#orders` → cai em `/orders` (sem hash) → **Back volta
  para o catálogo**, nunca para a URL antiga. E visitante no link
  antigo é mandado ao login já com destino `/orders`.

## 7. Achado do Bruno: empate de timestamp na ordenação dos pedidos

A lista de pedidos é "mais recentes primeiro", ordenada pela data
de criação (`createdAt`). O Bruno achou o furo: dois pedidos criados
**no mesmo milissegundo** empatam na data, e o código antigo
devolvia "empate" (zero) na comparação — ou seja, a ordem entre eles
ficava sendo a **ordem interna de inserção** (o mais antigo dos
empatados primeiro), o contrário do prometido, e dependente de um
detalhe interno, não de uma regra.

Correção: **desempate pelo número do pedido**, do maior para o
menor — empatou na data, o pedido criado depois (número maior) vem
primeiro. Junto veio um **teste determinístico**: ele cria pedidos
com horários fixos escritos no próprio teste (sem depender do
relógio real nem de espera), com `#1002` e `#1003` no exato mesmo
instante, e exige a ordem `[1001, 1003, 1002]` — o `#1001` primeiro
por ter a data mais nova, e entre os empatados o número maior na
frente. É esse teste que soma **+1** na contagem abaixo.

## Padrão de mercado × escolha nossa

Honestidade de sempre: nem tudo aqui é "padrão de mercado" — a
tabela separa o que é prática reconhecível do que é escolha nossa.

| Tema                 | Padrão de mercado                                                           | Escolha nossa                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Entrada do visitante | Uma ação principal de entrada no topo é comum em lojas grandes              | Sign in único como botão principal; Create account vira ação secundária dentro do login, preservando o destino pós-login             |
| Modo escuro          | Interruptor liga/desliga é o controle esperado para sim/não (APG/WCAG)      | Mesmo componente nos dois lugares; `switch` no header e `menuitemcheckbox` no menu, porque `switch` não é filho válido de menu       |
| Conta × pedidos      | Áreas separadas, cada uma com página própria (Shopify, Amazon)              | Opção B da Sofia: `/account` e `/orders` com abas de navegação entre elas; dois rótulos para a mesma tela era o anti-padrão removido |
| Continue shopping    | Ação de continuar comprando onde a pessoa está comprando (carrinho, pedido) | Removido só da Minha conta, onde era ruído; mantido onde faz sentido                                                                 |
| Número do pedido     | Número curto e sequencial para o cliente (`#1001`); id interno fica interno | Sequencial por namespace de teste, começando em 1001 e reiniciando no reset — previsível para automação                              |
| Linha do pedido      | Número, status, data, itens resumidos, total e "ver detalhes"               | Sem recompra e sem miniatura nesta fatia, por decisão de produto (regras ainda não existem)                                          |
| Link antigo          | Redirect de URL legada sem quebrar o botão Voltar                           | Guarda de rota sem `replace`, com teste de Back como evidência (desvio aprovado pelo Bruno)                                          |
| Ordenação            | Mais recentes primeiro, com ordem estável e previsível                      | Desempate por `orderNumber` decrescente + teste com horários fixos, sem relógio real                                                 |

## Testes: 329 → 351 → 352

- Baseline (antes desta branch): **329 testes**.
- Com as mudanças desta PR: **351 testes** (**115 da API + 236 da
  loja**).
- Com o teste determinístico do empate (achado do Bruno, item 7):
  **352 testes** (**116 da API + 236 da loja**) — ou seja, 351 + 1,
  confirmado pelo diff de testes.
- Cobertura nova, entre outras: header do visitante com Sign in
  único; Create account secundário no login em EN/PT-BR, navegando
  e preservando o redirect; interruptor de modo escuro nos dois
  papéis (`switch`/`menuitemcheckbox`, `aria-checked`, teclado);
  telas `/account` e `/orders` separadas e protegidas; redirect do
  link antigo com evidência de Back; numeração sequencial por
  namespace mantendo o id interno; linha do pedido redesenhada sem
  UUID na tela; e o desempate de ordenação.
- Sem Cypress/Playwright nesta fatia, como combinado — as suítes
  E2E continuam esperando a conversa dirigida pelo Matheus.

## Arquivos principais

- `apps/storefront/src/components/AppHeader.vue` — Sign in único do
  visitante; o Create account saiu daqui.
- `apps/storefront/src/components/auth/LoginForm.vue` e
  `AuthLayout.vue` — Create account como ação secundária clara no
  rodapé do login.
- `apps/storefront/src/components/ThemeToggle.vue` — o interruptor
  de modo escuro (`switch` no header, `menuitemcheckbox` no menu).
- `apps/storefront/src/components/UserMenu.vue` — menu da conta com
  o interruptor e My orders apontando para `/orders`.
- `apps/storefront/src/views/AccountView.vue` — Minha conta só com
  perfil somente leitura, sem pedidos e sem Continue shopping.
- `apps/storefront/src/views/OrdersView.vue` (novo) — tela Meus
  pedidos (`/orders`).
- `apps/storefront/src/components/AccountNav.vue` (novo) — abas
  Minha conta | Meus pedidos compartilhadas pelas duas telas.
- `apps/storefront/src/components/OrderListItem.vue`,
  `OrdersList.vue` e `OrderStatusBadge.vue` (novos) — linha
  redesenhada, lista com estados e selo de status.
- `apps/storefront/src/checkout/orderDisplay.ts` (novo) — formatação
  única de número, data, total e resumo de itens.
- `apps/storefront/src/router.ts` — rota `/orders` protegida e
  redirect do legado `/account#orders` na guarda, sem `replace`.
- `apps/api/src/orders.ts` — `orderNumber` sequencial por namespace
  e desempate da ordenação por número.
- `apps/storefront/src/i18n/messages.ts` — textos EN/PT-BR novos e
  removidos (Dark mode/Modo escuro, Create account/Criar conta,
  Meus pedidos etc.).
- Testes: `AppHeader.test.ts`, `ThemeToggle.dom.test.ts`,
  `UserMenu.dom.test.ts`, `LoginForm.dom.test.ts`, `OrdersList.test.ts`,
  `orderDisplay.test.ts`, `router.test.ts` e
  `apps/api/test/orders.test.ts`, além das stories dos componentes
  novos/alterados.

## Como testar na sua máquina (Windows, PowerShell)

Passos completos, sem depender de mensagens anteriores.

1. Abra o **PowerShell** (menu Iniciar → digite `PowerShell` →
   Enter).
2. Entre na pasta do projeto no seu PC. Troque o caminho abaixo pelo
   caminho onde você clonou o repositório, se for diferente:

   ```powershell
   cd C:\Users\Matheus\qa-automation-portfolio
   ```

3. Pegue esta branch e instale as dependências (só ferramentas
   gratuitas, como sempre):

   ```powershell
   git fetch
   git switch feat/single-sign-in-button
   git pull
   npm install
   ```

   (Se a branch já tiver sido mergeada quando você testar, troque
   `feat/single-sign-in-button` por `main` no segundo comando.)

4. Suba a API nesta janela e deixe ela aberta:

   ```powershell
   npm run dev:api
   ```

   Ela roda em `http://127.0.0.1:3333`.

5. Abra uma **segunda janela do PowerShell**, repita o passo 2
   (`cd` para a pasta do projeto) e suba a loja:

   ```powershell
   npm run dev:web
   ```

   Ela roda em `http://127.0.0.1:5173`.

6. No navegador, abra `http://127.0.0.1:5173` **sem estar logado**
   (se estiver, saia pelo menu do avatar). Confira o cabeçalho:
   deve haver **um único botão Sign in** (Entrar) — nada de Create
   account no topo.
7. Ainda como visitante, clique no interruptor **Dark mode** (Modo
   escuro) no cabeçalho: a loja escurece e a bolinha desliza para a
   posição ligada; clique de novo e ela volta ao claro.
8. Clique em **Sign in**. Na tela de login, confira o botão
   secundário **Create account** (Criar conta) abaixo do formulário
   e clique nele: você cai na tela de cadastro.
9. Crie uma conta de teste (nome qualquer, um e-mail que você ainda
   não usou nesta API local, senha com 8+ caracteres). Você entra
   logado direto.
10. Abra o menu do avatar no cabeçalho e confira: **My account** e
    **My orders** como itens separados, e o interruptor **Dark
    mode** dentro do menu — alterne e veja o tema mudar com o menu
    aberto.
11. Clique em **My account**: a tela mostra nome, e-mail e data de
    criação, as abas Minha conta | Meus pedidos no topo — e
    **nenhum** Continue shopping.
12. Clique na aba **Meus pedidos**: tela própria (`/orders`), ainda
    vazia, com a ação de ver o catálogo.
13. Faça uma compra para ver o número amigável: vá ao catálogo,
    adicione um produto com estoque ao carrinho, abra o carrinho,
    vá ao checkout, preencha contato/endereço com dados de teste e
    pague com o cartão simulado `4242 4242 4242 4242`, validade
    futura (ex.: `12/30`) e CVC qualquer de 3 dígitos. Confirme.
14. Na confirmação e depois em **Meus pedidos**, confira o pedido
    como **`#1001`** (ou o próximo número da sequência, se você já
    tiver comprado nesta API local), com selo de confirmado, data
    por extenso, resumo dos itens, total e **Ver detalhes** — sem
    nenhum código longo tipo `ord_...` na tela. Clique na linha
    para abrir o detalhe.
15. Teste o link antigo: na barra de endereços, abra
    `http://127.0.0.1:5173/account#orders`. Você deve cair em
    **Meus pedidos** (`/orders`). Aperte o **Voltar** do navegador:
    ele volta para a página de antes do link antigo, nunca para
    `/account#orders`.
16. Para rodar a suíte completa e as conferências (numa terceira
    janela do PowerShell, depois do passo 2):

    ```powershell
    npm test
    npm run lint
    npm run typecheck
    npm run build
    npm run build-storybook
    ```

17. Para encerrar, volte às janelas da API e da loja (passos 4 e 5)
    e aperte **Ctrl+C** em cada uma.

Observação: tudo roda só na sua máquina, com dados de teste em
memória; nada é publicado e nenhum pagamento real existe.

## Glossário — termos novos em inglês

- **Sign in / Create account** — Entrar / Criar conta.
- **header** — cabeçalho da loja.
- **toggle switch** — interruptor liga/desliga (o botãozinho que
  desliza).
- **dark mode** — modo escuro da interface.
- **role="switch"** — papel acessível de interruptor, lido pelo
  leitor de tela com estado ligado/desligado (`aria-checked`).
- **menuitemcheckbox** — item de menu marcável; é o equivalente do
  interruptor dentro de um menu, onde `switch` não é válido.
- **menuitemradio** — item de menu de escolha única (um de dois ou
  mais); era o desenho antigo Claro/Escuro.
- **APG (ARIA Authoring Practices Guide)** — guia oficial de padrões
  de acessibilidade para componentes como menus e interruptores.
- **label in name** — regra WCAG: o nome acessível do controle
  começa pelo rótulo visível, para comando de voz funcionar.
- **Continue shopping** — Continuar comprando.
- **My account / My orders** — Minha conta / Meus pedidos.
- **anti-pattern** — anti-padrão: desenho conhecido por causar
  confusão ou problema.
- **order number** — número do pedido mostrado ao cliente (`#1001`).
- **UUID** — identificador único longo e aleatório; aqui, parte do
  id interno do pedido, que não aparece mais na tela.
- **namespace** — espaço isolado de dados; cada execução de teste
  tem o seu, e a numeração de pedidos é por namespace.
- **badge** — selo/etiqueta pequena com um estado (ex.: Confirmado).
- **View details** — Ver detalhes.
- **buy again** — recompra: comprar de novo os itens de um pedido
  anterior (fora desta PR).
- **thumbnail** — miniatura de imagem do produto (fora desta PR).
- **redirect / replace** — redirecionamento; `replace` substitui a
  entrada atual do histórico em vez de empilhar uma nova.
- **route guard** — guarda de rota: código que roda antes da
  navegação e pode barrar ou redirecionar (ex.: mandar ao login).
- **Back** — botão Voltar do navegador.
- **timestamp** — marca de tempo (data/hora) de criação; o empate
  dela é o achado do Bruno no item 7.
- **tie-break** — desempate: regra que decide a ordem quando o
  critério principal empata (aqui, o número do pedido).
