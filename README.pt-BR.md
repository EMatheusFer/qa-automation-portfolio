# QA Automation Portfolio

[English](README.md) | **Português**

Portfólio de automação de testes de **Matheus** ([@EMatheusFer](https://github.com/EMatheusFer)), construído do zero com ferramentas gratuitas e open source.

## Disponível agora

- **Design system e Storybook** — identidade monocromática em cinza, temas claro e escuro desde o início, design tokens como fonte única da verdade, regras WCAG 2.2 AA (controles em loading/pending continuam focáveis com `aria-disabled` em vez de derrubar o foco para o `<body>`, live regions são montadas vazias antes da primeira mensagem e conteúdo atualizando nunca é desbotado abaixo do contraste AA) e painel de acessibilidade axe-core para checagem manual em cada story (checagem automatizada de a11y no CI está planejada, veja abaixo). As regras estão em [docs/design-system.md](docs/design-system.md).
- **Loja (Vue 3 + TypeScript + Vue Router)** — home bilíngue EN/PT-BR com produtos em destaque e página de catálogo completa (`/catalog`): busca sem acentos nos dois idiomas (com debounce e botão de buscar), filtro por categoria, faixa de preço, ordenação (relevância, nome, preço, avaliação), paginação acessível, contagem de resultados anunciada com `aria-live`, limpar filtros e estados de carregando/vazio/erro com tentar de novo. Cada estado do catálogo fica na URL (`/catalog?search=luminaria&category=home&sort=price-asc&page=2`), então pode ser compartilhado e testado diretamente; temas claro/escuro e `data-testid` estáveis e únicos em tudo (por exemplo `add-to-cart-prod_headphones`, `pagination-page-2`). O catálogo consome a API; só quando a API está inalcançável ele usa o catálogo de demonstração documentado, espelho do seed da API — identificado como demonstração, com tentar de novo — enquanto um erro HTTP mostra um estado de erro honesto em vez de mascarar uma API quebrada.
- **Página de produto** — `/products/:slug` com breadcrumb (início / catálogo / categoria / produto), nome e descrição no idioma ativo, avaliação, preço, estado exato de estoque (em estoque com a quantidade, últimas unidades nomeando o que resta, esgotado marcado indisponível com os dois controles desabilitados) e seletor de quantidade limitado ao estoque, em EN/PT-BR e claro/escuro. O nome do produto nos cards da home e do catálogo leva para ela. Mesma honestidade de dados do catálogo: API primeiro (`GET /api/products/:idOrSlug`), fallback demo rotulado só quando a API está inalcançável, `404` real mostra o estado de não encontrado e outros erros HTTP mostram erro com tentar de novo. Adicionar ao carrinho anuncia o resultado com `aria-live`; o título da aba acompanha o nome do produto e o idioma.
- **Carrinho** — o visitante enche o carrinho sem login: os itens persistem no `localStorage` (só id/slug/quantidade) e são resolvidos contra o catálogo para preço e estoque atuais. A página do carrinho (`/cart`) altera quantidades (limitadas ao estoque; diminuir uma linha acima do estoque cai direto no estoque), remove itens com desfazer que restaura a linha exatamente como removida — incluindo linhas indisponíveis, com a quantidade preservada — e mostra o subtotal das linhas disponíveis; sem estoque, estoque insuficiente e produto removido continuam visíveis e fora do subtotal — nunca somem nem são cobrados em silêncio. Cada linha indisponível nomeia o estado exato com um badge ("Sem estoque", "Só X em estoque", "Indisponível"; "Out of stock", "Only X in stock", "Unavailable" em inglês), borda tracejada e uma frase explicativa associada à linha, à quantidade e à ação de remover para tecnologia assistiva — nunca só pela cor — e o aviso do resumo diz quantos itens estão fora e o que fazer enquanto o checkout fica bloqueado. O badge do carrinho no header conta todas as unidades do carrinho, incluindo as indisponíveis, igual à contagem de itens do resumo; só o subtotal exclui as linhas indisponíveis. Ao entrar, o carrinho de visitante se funde ao da conta (iguais somam até o estoque, indisponível fica marcado, preço sempre o atual) e a cópia local só é apagada depois do merge com sucesso. Sair volta ao carrinho de visitante vazio, para o carrinho da conta nunca vazar para o próximo visitante. EN/PT-BR, claro/escuro, `data-testid` único por linha com o slug (`cart-remove-<slug>`).
- **Checkout e pedidos** — `/checkout` exige identificação: o visitante é mandado para o login e volta ao checkout (com o carrinho de visitante se fundindo no caminho). O formulário valida campo a campo (contato/endereço com complemento opcional, número do cartão com Luhn, validade, CVC) no blur depois que o campo é visitado, com erro junto ao campo; um submit inválido foca um resumo de erros cujos links pulam para cada campo inválido, um pedido que falha foca o alerta de erro, e os campos travam em readonly durante o envio para o foco nunca cair. O pagamento é simulado — sem gateway, sem custo, cartão de teste `4242 4242 4242 4242` — e o número completo nunca sai do navegador (só os 4 últimos dígitos e a validade são enviados). Frete grátis a partir de US$ 75, senão US$ 7,99 fixos. Item indisponível bloqueia o checkout com explicação. Confirmar dá baixa no estoque de forma atômica, limpa o carrinho, congela os preços cobrados no pedido e cai na página de confirmação (`/orders/:id`); os pedidos ficam listados em Meus pedidos (`/orders`, do mais recente para o mais antigo), cada linha mostrando o número sequencial amigável do pedido (`#1001`, o `orderNumber` da API — o id interno nunca aparece), selo de status, data por extenso, itens resumidos, quantidade de itens e total, ligando para o detalhe; Minha conta (`/account`) é uma tela separada, as duas compartilham abas da conta, e o legado `/account#orders` redireciona para `/orders`. Retentativas de checkout são idempotentes (`Idempotency-Key`): repetir após falha de rede nunca duplica pedido nem baixa estoque duas vezes. O país de entrega precisa ser um dos oito países suportados (US, BR, PT, ES, DE, GB, CA, AU) e o código postal ter 3–20 caracteres de letras, dígitos, espaços ou hífens, começando com letra ou dígito (estado obrigatório só para US/BR/CA/AU); a API recusa qualquer coisa fora disso com `400 VALIDATION_ERROR` nomeando o campo ofensor (`country`/`postalCode`).
- **Perfil da conta e endereço salvo** — Minha conta (`/account`) edita o nome do perfil (mesma regra do cadastro: obrigatório após trim, máx. 100; Salvar desabilitado sem alteração ou inválido, Cancelar restaura, sucesso anunciado com `aria-live` e refletido no cabeçalho/menu sem reload, erro de API mantém o valor digitado), mostra e-mail/data de criação somente leitura com nota explicativa e gerencia um endereço salvo por usuário (estados loading/vazio/erro, resumo formatado, formulário de adicionar/editar com os mesmos campos/regras do checkout — estado obrigatório só para US/BR/CA/AU, mesmos oito países — erros por campo com foco no primeiro inválido e exclusão com confirmação inline em duas etapas). O checkout pré-preenche nome/endereço a partir do salvo e o e-mail de contato a partir da sessão (tudo editável — o e-mail de contato pode ser outro, por exemplo num presente) sem bloquear se a busca falhar; tudo continua editável, editar no checkout nunca atualiza o salvo, fechar pedido nunca salva automaticamente e editar/excluir o salvo nunca altera pedidos anteriores (eles congelam o próprio endereço). Se o usuário logado trocar em outra aba, rascunho do perfil, formulário de endereço aberto e confirmação de exclusão resetam por usuário, resultados em voo do usuário anterior são descartados e o prefill do checkout reseta e busca de novo — nada do usuário anterior atravessa para a nova sessão. EN/PT-BR, claro/escuro, `data-testid` único (`account-profile-name`, `account-address-add`, `account-address-city`, …), estados novos no Storybook.
- **Admin CRUD de produtos** — `/admin` (protegida, papel admin imposto pela API: visitante `401`, cliente `403`) lista todos os produtos e cria/edita/exclui com formulário bilíngue (slug, nome e descrição EN/PT, categoria, preço, estoque, avaliação), validação por campo, conflito de slug no campo do slug e confirmação de exclusão na própria linha. As mudanças entram na hora no catálogo, na página do produto, na resolução do carrinho e no checkout. O cadastro público sempre cria cliente — não há auto-promoção; nesta demo o admin é criado só pela API de teste (nunca em produção), por exemplo localmente: `curl -X POST http://127.0.0.1:3333/api/test/users -H 'content-type: application/json' -d '{"name":"Admin","email":"admin@example.com","password":"correct-horse-8","role":"admin"}'` e depois entrar com ele.
- **Menu do usuário e entrada do carrinho no cabeçalho** — o visitante vê uma única entrada Entrar (Criar conta é a ação secundária clara na tela de login) e mantém um switch discreto de Modo escuro (`role="switch"`, persistido, seguindo o `prefers-color-scheme` até existir uma escolha salva, aplicado antes da primeira pintura, sem flash de tema) e controles de idioma (EN/PT-BR) no cabeçalho, então preferência nunca exige conta. Depois do login, o cabeçalho recebe o usuário pelo primeiro nome ao lado de um avatar de iniciais (sem foto externa); clicar no avatar abre o menu da conta (nome/e-mail, Minha conta e Meus pedidos como telas distintas, o mesmo switch de Modo escuro como `menuitemcheckbox`, idioma como itens de rádio marcados, Sair) seguindo o padrão menu-button do APG: `aria-haspopup`/`aria-expanded`, setas para cima/baixo com volta ao início/fim, Home/End, Esc fecha e devolve o foco ao avatar, Tab e clique fora fecham. A entrada do carrinho é um ícone SVG com contador ligando para `/cart`, nomeada com a contagem para tecnologia assistiva ("Carrinho, 3 itens"). `data-testid` único em tudo (`header-user-menu-button`, `user-menu-theme-toggle`, `header-cart`, `cart-count`).
- **Telas de autenticação** — cadastro, login (com "lembrar de mim"), esqueci/redefinir senha e página protegida "Minha conta", em EN/PT-BR e claro/escuro, falando com a API de auth real pelo cookie de sessão httpOnly (`credentials: "include"`). De propósito **não há fallback demo para auth**: se a API estiver fora, as telas mostram um erro de conexão honesto em vez de simular login. O cabeçalho reflete o `GET /api/auth/me`, o visitante mandado para o login volta para a página que pediu por um parâmetro `redirect` protegido contra open redirect, e-mail duplicado erra no campo de e-mail, erro de login continua genérico e a mensagem de bloqueio usa o `Retry-After` da API. Erros de formulário ficam junto ao campo, em texto (nunca só cor), o foco vai para o primeiro erro e cada componente e estado novo entra no Storybook no mesmo PR.
- **API de catálogo (Node.js + TypeScript + Fastify)** — seed determinístico de 24 produtos (seis por categoria) com lista e detalhe, busca por termos sem acentos em nomes, descrições e categorias EN/PT, filtros por categoria e faixa de preço, ordenação determinística (relevância, nome por idioma, preço, avaliação — sempre com desempate por slug) e metadados de paginação, além de endpoints de teste seed/reset/purge (incluindo purge de um único produto por ID) para automação. Os parâmetros de query são validados de forma estrita com Zod: valores desconhecidos, repetidos ou malformados respondem o `400` padrão. Workers paralelos são isolados pelo header `x-test-run-id`: o purge de um worker nunca vaza para o catálogo do outro. Contrato abaixo.
- **API de autenticação** — cadastro (conta ativa na hora, já entra logado), login/logout, "quem sou eu", bloqueio por tentativas e redefinição de senha, com cookie de sessão httpOnly e hash de senha scrypt (recursos nativos do Node, sem biblioteca nova). Usuários, sessões e tokens de recuperação são isolados por namespace `x-test-run-id` como o catálogo, com endpoints de teste para seed de usuário e purge por ID. O estado é em memória e o token de recuperação ainda não é entregue por e-mail — veja as limitações no contrato abaixo.
- **CI com GitHub Actions** — lint, checagem de formatação, typecheck, testes unitários da API e da loja, builds dos apps e build do Storybook em todo pull request e em pushes para a `main`.

## Planejado

- Entrega por e-mail do token de recuperação de senha e persistência de usuários e sessões em banco de dados (hoje o estado é em memória e o token só pode ser obtido pela API de teste — veja as limitações abaixo).
- **Suíte Cypress (JavaScript)** e **suíte Playwright (TypeScript)** cobrindo os mesmos cenários, UI e API, para comparar as abordagens lado a lado: captura de endpoints, seed/purge via requisições, simulação de rede, paralelismo com isolamento de dados e artefatos de falha (screenshots, vídeos, traces).
- Testes automatizados de acessibilidade do Storybook com `@storybook/addon-vitest`, para violações do axe-core quebrarem o CI em vez de só aparecerem no painel manual de a11y.
- Demo publicada no GitHub Pages.

## Escopo fechado (decisões de produto)

Decidido com o dono do produto após o pente fino caixa-preta de QA (`docs/qa/`, PR #13) e fechado para esta fatia — são limites deliberados, não funcionalidades faltando:

- **Sem ciclo de vida de pedido**: o pedido nasce `confirmed` e fica assim. Sem cancelamento, envio, entrega ou reembolso.
- **Sem cupom e sem imposto**: o total é subtotal + frete (grátis a partir de US$ 75, senão US$ 7,99), nada além disso.
- **Um endereço salvo por usuário** (adicionar/editar/excluir), usado só para pré-preencher o checkout.
- **Limiar de últimas unidades é 5**: "Últimas unidades" / "Só X em estoque" aparece quando o estoque é **5 ou menos** (e maior que zero), nos cards e na página do produto.
- **Slug antigo redireciona**: quando o admin renomeia o slug, o antigo responde `308` para o canônico (a URL da loja é reescrita para o slug canônico) e fica reservado enquanto o redirect existir.
- **Base de isolamento dos testes** é dado único por teste + seed/purge por ID via requisição; o namespace `x-test-run-id` é só camada extra para cenários de catálogo controlado, e cenários de segurança/concorrência rodam sem ele (ver `AGENTS.md`).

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
│   ├── api/               # API de catálogo + autenticação Node/TypeScript com endpoints de teste
│   └── storefront/        # loja Vue 3 (catálogo + telas de auth) + Storybook
├── docs/                  # regras do design system e decisões
└── .github/workflows/     # pipeline de CI
# Planejado: tests/cypress (JS) e tests/playwright (TS)
```

## Roadmap

- [x] Definir objetivo, stack e restrição de custo zero
- [x] Criar o repositório público no GitHub
- [x] Design system e Storybook (monocromático, temas claro e escuro)
- [x] API de catálogo com seed/reset/purge isolados por namespace para workers paralelos
- [x] API de autenticação: sessões, bloqueio, fluxo de token de recuperação de senha, usuários de teste por namespace (estado em memória; entrega por e-mail e banco de dados ainda planejados)
- [x] Vitrine da loja consumindo a API (fallback de demonstração documentado)
- [x] Catálogo completo: busca, filtros de categoria/preço, ordenação, paginação e estado sincronizado com a URL na loja; validação estrita de query, faixa de preço, ordenação por relevância/nome e purge de produto por ID na API
- [x] Telas de autenticação: cadastro, login, recuperação de senha, página de conta protegida e cabeçalho ciente da sessão (sem fallback demo para auth)
- [x] CI: lint, formatação, typecheck, testes, builds e build do Storybook
- [ ] Entrega por e-mail na recuperação de senha e estado de autenticação em banco de dados
- [x] Página de produto: breadcrumb, quantidade limitada ao estoque, estados exatos de estoque, fallback demo rotulado
- [x] Carrinho: persistência de visitante, API do carrinho da conta, merge no login limitado ao estoque, indisponíveis fora dos totais
- [x] Checkout com validação por campo, pagamento simulado, regra de frete, baixa de estoque, pedidos em Meus pedidos
- [x] Admin CRUD de produtos com papel imposto (admin só via API de teste)
- [x] Edição de perfil e um endereço salvo por usuário, com prefill no checkout que nunca grava de volta
- [x] Menu do usuário no cabeçalho (avatar de iniciais, saudação, tema/idioma dentro do menu) e ícone de carrinho com contador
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

### Configuração da loja

| Variável            | Padrão                  | Para quê                                                        |
| ------------------- | ----------------------- | --------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:3333` | URL base da API gravada no build (catálogo e auth compartilham) |

Rotas: `/` (home com produtos em destaque), `/catalog` (catálogo completo; estado na query string, ex.: `/catalog?category=audio&sort=price-asc&page=2`), `/products/:slug` (página de produto), `/cart`, `/checkout`, `/orders`, `/orders/:id` e `/admin` (protegidas), `/register`, `/login`, `/forgot-password`, `/reset-password?token=...` e a protegida `/account`. O roteador usa history mode, então qualquer hospedagem estática precisa servir o `index.html` como fallback para caminhos desconhecidos (os servidores dev/preview do Vite já fazem isso).

### Configuração da API

| Variável          | Padrão                           | Para quê                                                                                                                                                                                                                                     |
| ----------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`            | `3333`                           | Porta da API (validada, 1-65535)                                                                                                                                                                                                             |
| `HOST`            | `127.0.0.1`                      | Endereço de bind; expor a API na rede é uma decisão explícita                                                                                                                                                                                |
| `CORS_ORIGINS`    | origens locais da loja/Storybook | Origens de navegador permitidas, separadas por vírgula                                                                                                                                                                                       |
| `ENABLE_TEST_API` | desligado                        | Liga os endpoints `/api/test/*` listados abaixo. Nunca ligue em produção (a API recusa)                                                                                                                                                      |
| `NODE_ENV`        | não definido                     | **Precisa ser `production` em qualquer deploy real**: é o que força a API de teste desligada e liga o atributo `Secure` do cookie de sessão. Sem isso, `ENABLE_TEST_API` poderia expor os endpoints de teste e o cookie ficaria sem `Secure` |

Base de isolamento dos testes: cada teste cria os próprios dados únicos e faz purge só do que criou, por ID, via requisição — é isso que os cenários de segurança e concorrência usam, sem namespace, para provar o comportamento real compartilhado. O header `x-test-run-id` (1-64 caracteres: letras, dígitos, `-`, `_`) é uma camada extra para cenários que precisam do catálogo inteiro controlado (vazio, tudo esgotado, seed determinístico). Sem o header, as requisições usam o namespace `default`. Com a API de teste desligada (sempre em produção), o header é ignorado por completo e nunca devolvido na resposta.

### API de catálogo

`GET /api/products` devolve `{ data: [...], meta: { page, pageSize, perPage, total, totalPages } }`. O seed é determinístico: 24 produtos, seis por categoria (`audio`, `wearables`, `home`, `gaming`), nomes/descrições bilíngues, preços em centavos inteiros (`priceCents`, USD). `GET /api/products/:idOrSlug` devolve um produto ou `404`; o slug antigo de um produto renomeado responde `308` com `Location: /api/products/<slug-canônico>` e `{ data: { slug } }`, e fica reservado (criar/renomear outro produto para ele é `409 SLUG_ALREADY_EXISTS`) até o produto ser excluído.

| Parâmetro                         | Valores / padrão                                                                                                                                                                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`                          | Texto livre, máx. 100 caracteres. Busca por termos (AND), sem acentos e sem diferenciar maiúsculas, em nomes, descrições, slug e categorias EN/PT (`luminaria`, `óculos` e `áudio` encontram)                                                                                |
| `category`                        | `audio` \| `wearables` \| `home` \| `gaming`                                                                                                                                                                                                                                 |
| `minPriceCents` / `maxPriceCents` | Limites de preço inclusivos em centavos inteiros; mínimo acima do máximo é `400`                                                                                                                                                                                             |
| `sort`                            | `relevance` (padrão; nome vence categoria, que vence descrição, depois avaliação — sem busca, é a ordem de destaque do seed), `name-asc`, `name-desc`, `price-asc`, `price-desc`, `rating-desc`, além do legado `featured`. Toda ordem é determinística (desempate por slug) |
| `locale`                          | `en` (padrão) \| `pt-BR`; escolhe o nome usado na ordenação por nome. A busca sempre cobre os dois idiomas                                                                                                                                                                   |
| `page`                            | Página a partir de 1, padrão `1`. Página além do fim devolve `data` vazio com metadados honestos                                                                                                                                                                             |
| `pageSize`                        | 1-50, padrão `12` (a loja pede `8`). `perPage` é o nome original, mantido como alias depreciado e espelhado no `meta`; enviar os dois com valores diferentes é `400`                                                                                                         |

A validação é estrita: parâmetros desconhecidos ou repetidos, números fracionários/científicos/vazios, categoria/ordenação/idioma desconhecidos e faixa de preço invertida respondem `400 { error: { code: "INVALID_QUERY", message } }`, nomeando o campo quando é seguro ecoá-lo. Endpoints de catálogo só de teste (nunca em produção): `POST /api/test/seed` e `POST /api/test/reset` com `{ scenario: "default" | "out-of-stock" | "empty" }`, `DELETE /api/test/purge` (catálogo inteiro do namespace) e `DELETE /api/test/products/:id` (um produto, idempotente). Todos respeitam o namespace `x-test-run-id`.

### API de autenticação

Respostas de sucesso usam `{ data: ... }`; erros usam `{ error: { code, message } }`. A sessão é um token opaco no cookie `qa_portfolio_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, mais `Secure` em produção); no servidor fica guardado só o hash dele. Senhas têm hash scrypt (salt por senha) e nunca aparecem nas respostas.

| Endpoint                         | Corpo / observações                                                                                                                                      | Sucesso                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/register`        | `{ name, email, password }` — senha com no mínimo 8 caracteres, sem exigir símbolo e não só de espaços; conta ativa na hora e a resposta já entra logado | `201 { data: { user } }` + cookie de sessão; `409` se o e-mail (sem espaços, em minúsculas) já existe; `400` em validação                     |
| `POST /api/auth/login`           | `{ email, password, rememberMe? }`                                                                                                                       | `200 { data: { user } }` + cookie de sessão; `401` genérico para senha errada ou e-mail inexistente; `429` + `Retry-After` durante o bloqueio |
| `POST /api/auth/logout`          | Invalida a sessão no servidor e limpa o cookie (mesmo sem sessão)                                                                                        | `204`                                                                                                                                         |
| `GET /api/auth/me`               | Usuário da sessão atual                                                                                                                                  | `200 { data: { user } }`, ou `401`                                                                                                            |
| `POST /api/auth/password/forgot` | `{ email }` — sempre a mesma resposta genérica, exista ou não o cadastro                                                                                 | `200 { data: { message } }`                                                                                                                   |
| `POST /api/auth/password/reset`  | `{ token, password }` — token de uso único, válido por 1 hora, guardado como hash; a troca invalida todas as sessões existentes                          | `200`; `400` para token inválido/expirado/reutilizado                                                                                         |

Corpo vazio enviado com `Content-Type: application/json` conta como sem corpo (padrão comum de cliente HTTP): rotas sem corpo, como logout e os `DELETE`, funcionam normalmente; rotas que precisam de campos respondem o `400` de validação normal; JSON realmente malformado responde `400 BAD_REQUEST`. Respostas privadas (auth, conta, carrinho, pedidos, admin, API de teste) carregam `Cache-Control: no-store`; toda resposta da API carrega `X-Content-Type-Options: nosniff`. O catálogo público continua cacheável.

Duração da sessão: sem `rememberMe` (e no cadastro), o cookie é de sessão do navegador (sem `Max-Age`, some ao fechar o navegador) com sessão no servidor expirando em no máximo 7 dias; `rememberMe: true` gera cookie persistente de 30 dias, igual à sessão no servidor.

Bloqueio de login: 5 falhas consecutivas bloqueiam novas tentativas por 15 minutos (`429`, mesmo com a senha correta); login correto antes do limite zera o contador. E-mails inexistentes bloqueiam do mesmo jeito, então o bloqueio não serve para descobrir quais e-mails têm cadastro. Tentativas ainda em verificação contam para o limite, então uma rajada paralela de senhas erradas recebe no máximo cinco respostas `401` e `429` com `Retry-After` no excedente, em vez de furar o bloqueio.

Endpoints só de teste (API de teste ligada, nunca em produção): `POST /api/test/seed`, `POST /api/test/reset` (também limpa usuários/sessões/tokens do namespace), `DELETE /api/test/purge` (só o catálogo), `DELETE /api/test/products/:id` (purge só daquele produto do namespace, `204` idempotente), `POST /api/test/users` (seed de usuário sem sessão, `201`), `DELETE /api/test/users/:id` (purge só daquele usuário, suas sessões/tokens, carrinho, pedidos e endereço salvo, `204` idempotente) e `POST /api/test/password-reset-token` com `{ email }`, que devolve o token de recuperação (`404` quando não há). Esse token só é exposto por esse endpoint.

### API da conta

Perfil e endereço salvo são escopados ao usuário da sessão — não há id de usuário no caminho nem no corpo — e isolados por namespace `x-test-run-id`; o reset de teste limpa os endereços salvos e o purge de um usuário apaga o dele. Falha de validação responde `400 { error: { code: "VALIDATION_ERROR", message } }` nomeando o campo; sem sessão, todo endpoint responde `401`.

| Endpoint                      | Corpo / notas                                                                                                                                                                                                                                                    | Sucesso                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `PATCH /api/account/profile`  | `{ name }` — mesma regra do cadastro (trim, 1–100 caracteres); corpo estrito, e-mail não muda aqui                                                                                                                                                               | `200 { data: { user } }`                                      |
| `GET /api/account/address`    | Endereço salvo do usuário logado, se houver                                                                                                                                                                                                                      | `200 { data: { address } }` com `address: null` quando não há |
| `PUT /api/account/address`    | Upsert `{ fullName, addressLine, addressLine2?, city, state, postalCode, country }` — regras de endereço do checkout (estado obrigatório só para US/BR/CA/AU, país entre US/BR/PT/ES/DE/GB/CA/AU, complemento vazio significa ausente); nenhum e-mail é guardado | `200 { data: { address } }`                                   |
| `DELETE /api/account/address` | Remoção idempotente                                                                                                                                                                                                                                              | `204`                                                         |

### API do carrinho

O carrinho da conta exige o cookie de sessão (`401` sem ele) e guarda só `{ productId, quantity }` por linha (quantidade 1–99; `productId` também aceita o slug do produto e resolve para o id canônico): nome, preço e estoque são resolvidos do catálogo a cada leitura, então o preço é sempre o atual e um produto esgotado ou removido resolve como `availability: "out-of-stock" | "insufficient-stock" | "not-found"` com `lineTotalCents: 0`, fora do `subtotalCents`.

| Endpoint                                  | Corpo / notas                                                                                                                                                          | Sucesso                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `GET /api/cart`                           | Carrinho do usuário logado                                                                                                                                             | `200 { data: { cart } }` |
| `POST /api/cart/items`                    | `{ productId, quantity? }` — soma unidades, limitado ao estoque; `404` produto desconhecido, `409 OUT_OF_STOCK`                                                        | `200 { data: { cart } }` |
| `PUT /api/cart/items/:productId`          | `{ quantity }` — define a linha (`0` remove); crescer acima do estoque é `409 INSUFFICIENT_STOCK`, diminuir ou repetir a quantidade de linha existente sempre funciona | `200 { data: { cart } }` |
| `DELETE /api/cart/items/:productId`       | Remoção idempotente, mesmo se o produto sumiu                                                                                                                          | `200 { data: { cart } }` |
| `POST /api/cart/items/:productId/restore` | `{ quantity }` — desfaz remoção: restaura a quantidade exata, resolvendo como indisponível sem estoque, acima do estoque ou produto sumido                             | `200 { data: { cart } }` |
| `POST /api/cart/merge`                    | `{ items: [{ productId, quantity }] }` — carrinho de visitante no login: soma limitada ao estoque, indisponível fica                                                   | `200 { data: { cart } }` |

Carrinhos são isolados por namespace `x-test-run-id` e por usuário; o reset de teste limpa os carrinhos e o purge de um usuário apaga o carrinho dele. O restore não guarda tombstone: o servidor não registra remoções nem exige prova de que uma aconteceu, confia na quantidade do cliente (limitada pelo schema) — seguro porque só escreve no carrinho do próprio usuário, linha indisponível nunca é cobrada (o checkout recusa) e o merge do carrinho de visitante já permite ao cliente colocar linhas indisponíveis no próprio carrinho do mesmo jeito.

### API de pedidos

Checkout e pedidos exigem o cookie de sessão. O pagamento é simulado: a API aceita só `{ method: "card", last4, expiryMonth, expiryYear }` — número completo de cartão é rejeitado na validação e nunca guardado. Frete grátis a partir de US$ 75,00 de subtotal, senão US$ 7,99.

| Endpoint              | Corpo / notas                                                                                                                                                                                                                                                                                                                                                                                                                             | Sucesso                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `POST /api/orders`    | `{ shippingAddress, payment }` (`shippingAddress.email` é obrigatório; na loja ele vem pré-preenchido da sessão, mas pode ser outro) + header opcional `Idempotency-Key` (8–128 caracteres: letras, dígitos, `-`, `_`, começando alfanumérico; malformada é `400 INVALID_IDEMPOTENCY_KEY`); `409 EMPTY_CART`, `409 CART_HAS_UNAVAILABLE`, `400 CARD_EXPIRED`. Baixa de estoque tudo-ou-nada, limpa o carrinho, congela os preços cobrados | `201 { data: { order } }` (`200` com o mesmo pedido numa retentativa idempotente) |
| `GET /api/orders`     | Pedidos do usuário logado, mais recentes primeiro                                                                                                                                                                                                                                                                                                                                                                                         | `200 { data: { orders } }`                                                        |
| `GET /api/orders/:id` | Só pedidos próprios; pedido de outro usuário é `404`                                                                                                                                                                                                                                                                                                                                                                                      | `200 { data: { order } }`                                                         |

Contrato de idempotência: a mesma chave com a mesma compra (mesmo endereço de entrega, mesmo resumo de pagamento e mesmas linhas do carrinho; carrinho vazio é o formato normal da retentativa, pois o primeiro checkout o limpou) devolve o pedido original com `200`, sem duplicar pedido nem baixar estoque de novo. A mesma chave com uma compra **diferente** responde `409 IDEMPOTENCY_KEY_REUSED` e não muda nada — compra nova pede chave nova. As chaves são por usuário, e um checkout recusado por validação ou estoque nunca queima a chave.

Todo pedido também carrega `orderNumber`, um número sequencial para o cliente, por namespace, a partir de 1001 (exibido como `#1001`); o `id` interno continua sendo o identificador de API/testes. O endereço salvo só pré-preenche o checkout: fechar pedido nunca cria nem atualiza o salvo, e edição/exclusão posterior nunca reescreve o snapshot do pedido. Pedidos são isolados por namespace `x-test-run-id` e por usuário; o reset de teste limpa, o purge do usuário apaga os pedidos dele, e `DELETE /api/test/orders/:id` apaga exatamente um pedido (idempotente).

### API de admin

Papel admin obrigatório (`401` visitante, `403` cliente). O cadastro sempre cria `customer`; o único caminho para admin nesta demo é semear um pela API de teste (`POST /api/test/users` com `"role": "admin"`), que nunca roda em produção.

| Endpoint                         | Corpo / notas                                                                                                                                                                                                             | Sucesso                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `GET /api/admin/products`        | Todos os produtos, em ordem de slug                                                                                                                                                                                       | `200 { data: { products } }` |
| `POST /api/admin/products`       | `{ slug, name: {en, "pt-BR"}, description: {en, "pt-BR"}, category, priceCents, stock, rating }` (`priceCents` mínimo 1 — sem produto de preço zero); slug duplicado ou reservado (renomeado) é `409 SLUG_ALREADY_EXISTS` | `201 { data: { product } }`  |
| `PATCH /api/admin/products/:id`  | Atualização parcial (pelo menos um campo); conflito de slug é `409`; renomear o slug mantém o antigo como alias de redirect `308`                                                                                         | `200 { data: { product } }`  |
| `DELETE /api/admin/products/:id` | `404` se não existe; carrinhos com ele o marcam indisponível                                                                                                                                                              | `204`                        |

Mudanças do admin são dados vivos do catálogo, isoladas por namespace `x-test-run-id` como tudo. Atenção: o fallback demo da loja espelha só o catálogo seed, então produto criado no admin só existe com a API respondendo (o estado demo é rotulado).

Limitações conhecidas desta fatia:

- **Ainda sem entrega por e-mail.** `POST /api/auth/password/forgot` cria um token de recuperação, mas fora da API de teste o token não é entregue em lugar nenhum. Por isso a tela de "esqueci minha senha" diz honestamente que um token "foi criado", nunca que um e-mail foi enviado, e de forma idêntica para e-mails com e sem cadastro; localmente, o token é obtido pela API de teste e aberto como `/reset-password?token=...` para concluir a recuperação na tela de redefinição. A entrega por e-mail está planejada.
- **Estado em memória.** Usuários, sessões, tokens de recuperação e contadores de login (assim como o catálogo) vivem na memória do processo e somem quando a API reinicia. A persistência em banco de dados está planejada.
- **Requisito de deploy.** Qualquer deploy real precisa definir `NODE_ENV=production`: tanto a API de teste forçada desligada quanto o atributo `Secure` do cookie de sessão dependem disso.

## Licença

MIT. Veja [LICENSE](LICENSE).
