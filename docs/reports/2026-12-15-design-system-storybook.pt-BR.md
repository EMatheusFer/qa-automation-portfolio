# Relatório do PR: fundação do portfólio, design system e Storybook

**Branch:** `feat/design-system-storybook` · **Data:** 15/12/2026 · **Autor do relatório:** Lucas Mendes (mentor)

Matheus, este é o relatório explicativo do primeiro PR grande do portfólio. A ideia é você conseguir ler, entender o que foi construído e aprovar (ou questionar) com segurança, mesmo sem programar. Onde aparecer um termo em inglês, ele está explicado no glossário no fim.

## 1. O que este PR entrega, em linguagem simples

Pense neste PR como a **fundação e a planta da casa**, não a casa pronta. Ele entrega quatro coisas:

1. **Uma loja de vitrine** (a "storefront"): uma página que mostra uma grade de produtos, com busca, troca de idioma EN/PT-BR e troca de tema claro/escuro. Ainda não é a loja completa: não tem login, carrinho de verdade nem checkout. É a vitrine que prova que a identidade visual funciona.
2. **O cérebro de dados da loja** (a "API"): um programa que guarda o catálogo de 8 produtos (nome e descrição em inglês e português) e responde perguntas como "me lista os produtos", "busca por fone", "filtra por categoria", "ordena por preço", "me dá a página 2". É ele que os seus testes vão interrogar depois.
3. **O manual de identidade visual** (o "design system") **e a prateleira onde ele fica exposto** (o "Storybook"): as regras de cor, fonte, espaçamento e acessibilidade que você aprovou, mais uma página navegável mostrando cada componente (botão, campo de texto, selo, card de produto, botão de tema) em todos os estados, nos dois idiomas e em tamanhos de celular, tablet e desktop.
4. **O fiscal automático** (o "CI"): a cada mudança proposta, o GitHub roda sozinho uma bateria de verificações (estilo de código, formatação, tipos, testes, builds). Se algo quebrar, o PR fica vermelho e não entra. Tudo gratuito, como você exigiu.

Resumo de uma frase: **antes deste PR existia só a ideia e o repositório vazio; depois dele existe um sistema pequeno, mas real, testável e com regras, pronto para receber Cypress e Playwright.**

## 2. Por que cada peça existe

### Design system: a lei visual do projeto

Sem um design system, cada tela nasce com um cinza diferente, um botão de cada tamanho, e em três meses a loja parece um Frankenstein. O design system é o conjunto de regras que você aprovou: identidade monocromática em cinza, sem gradiente, sem roxo/azul de IA, sem emoji como ícone, superfícies planas com borda fina, e acessibilidade como critério de aceite, não como enfeite. As regras estão escritas em `docs/design-system.md` e valem para todo mundo: quem descumprir, o Bruno barra no code review.

### Tokens: os nomes oficiais das decisões

Token é um valor com nome. Em vez de cada componente escrever "a cor de fundo é #FAFAFA", ele escreve "a cor de fundo é `--color-background`", e esse nome aponta para o valor certo. Parece detalhe, mas é isso que permite o dark mode: para trocar o tema, trocamos o valor por trás dos nomes, e nenhum componente precisa mudar. Também é o que impede o "cinza inventado na hora": se a cor não tem token, ela não entra.

### Dark mode desde o início

Você pediu, e foi a decisão certa: tema escuro colocado depois vira retrabalho em todas as telas. Aqui os dois temas nasceram juntos, com a mesma estrutura. A loja respeita a preferência do sistema operacional da pessoa, tem botão manual de troca e lembra a escolha. Regra da casa: componente que só funciona em um tema não está pronto.

### Storybook: a prateleira dos componentes

O Storybook é uma página separada da loja onde cada componente aparece isolado, em todos os estados: normal, com o mouse em cima (hover), focado pelo teclado, desativado, carregando, com erro, vazio, em inglês e português, em largura de celular e de desktop. Para você, ele serve para aprovar a cara do sistema sem precisar navegar a loja inteira. Para o QA, ele é ouro: cada estado vira um cenário testável depois. Ele também tem um painel de acessibilidade (axe-core) que aponta problemas de contraste e de leitura por leitor de tela em cada componente.

### API de teste: seed, reset e purge

Aqui está o coração do seu portfólio. Teste bom precisa de **estado conhecido**: você quer saber exatamente quais produtos existem antes de testar a busca. Para isso a API tem três endpoints especiais, só para teste:

- **Seed** ("semear"): coloca a loja num cenário conhecido. Existem três cenários prontos: `default` (os 8 produtos normais), `out-of-stock` (tudo sem estoque, para testar o estado "esgotado") e `empty` (catálogo vazio, para testar a tela vazia).
- **Reset**: volta o catálogo para um cenário conhecido, apagando o que o teste anterior bagunçou.
- **Purge** ("expurgar"): apaga tudo, deixando o catálogo vazio.

É exatamente o que você pediu: preparar e limpar o terreno por requisição, sem clicar na tela para montar cenário. E tem trava de segurança dupla: esses endpoints **nascem desligados** (só ligam com uma configuração explícita, usada no seu computador e no CI) e **são proibidos em produção**, mesmo que alguém ligue a configuração por engano. Endpoint que apaga dados não pode existir no ar.

### Namespace e o header `x-test-run-id`: paralelismo sem pisar no pé

Quando Cypress e Playwright rodarem testes em paralelo, vários testes vão usar a mesma API ao mesmo tempo. Sem isolamento, o purge de um teste apaga os produtos que outro teste está usando, e o resultado vira loteria (o famoso teste "flaky", que passa e falha sem mudar nada).

A solução: cada execução de teste se identifica com um **header** chamado `x-test-run-id` (header é um bilhete que acompanha cada requisição). A API usa esse bilhete para separar os dados em "gavetas" isoladas, os **namespaces**: o seed e o purge de uma gaveta nunca vazam para a outra. Quem não manda o bilhete cai na gaveta padrão, que é o que a vitrine usa. Detalhe de segurança que o review exigiu: quando a API de teste está desligada, esse header é **ignorado por completo** nas rotas públicas. Ninguém de fora consegue criar gaveta nem bagunçar o catálogo mandando um header esperto.

### CI: o fiscal que não dorme

CI (integração contínua) é o robô do GitHub que, a cada PR e a cada push na `main`, instala o projeto do zero e roda: lint (regras de estilo e erros comuns), checagem de formatação, typecheck (conferência de tipos), os 11 testes da API, o build dos dois apps e o build do Storybook. Se qualquer passo falhar, o PR fica marcado em vermelho. Para o seu portfólio, isso prova duas coisas para um recrutador: o projeto se constrói sozinho, do zero, e ninguém (nem a gente) consegue empurrar código quebrado para a `main`. Custo: zero, porque o repositório é público e usamos só os runners padrão.

### Monorepo: um repositório, vários projetos organizados

A loja e a API moram no mesmo repositório, em pastas separadas (`apps/storefront` e `apps/api`), mas compartilham comandos: um único `npm install` na raiz instala tudo, e um único `npm test` roda os testes de todos. Isso se chama monorepo com npm workspaces. Para o portfólio é o formato ideal: quem abre o GitHub vê o sistema inteiro de uma vez.

## 3. Mapa dos arquivos e pastas principais

| Caminho                                 | O que é, em linguagem simples                                                                                                                                   |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md` / `README.pt-BR.md`         | A página de apresentação do portfólio, em inglês (principal) e português. Separam com honestidade o que já existe ("Available now") do que é plano ("Planned"). |
| `AGENTS.md`                             | As regras da casa para quem trabalha no projeto: custo zero, convenções de teste, idioma, fluxo de Git.                                                         |
| `docs/design-system.md`                 | O manual da identidade visual: paleta dos dois temas, fontes, espaçamentos, regras anti-clichê e de acessibilidade.                                             |
| `docs/reports/`                         | Onde moram estes relatórios explicativos em português, um por PR.                                                                                               |
| `apps/api/src/catalog.ts`               | O catálogo: os 8 produtos bilíngues e a lógica de seed/reset/purge por gaveta (namespace).                                                                      |
| `apps/api/src/app.ts`                   | As rotas da API: listar/buscar produtos, detalhe, saúde (`/health`) e os endpoints de teste com as travas de segurança.                                         |
| `apps/api/src/server.ts`                | O "liga a tomada" da API: porta, endereço local e configurações.                                                                                                |
| `apps/api/test/api.test.ts`             | Os 11 testes automáticos da API (o que eles provam está na seção 5).                                                                                            |
| `apps/storefront/src/App.vue`           | A vitrine: grade de produtos, busca, troca de idioma e de tema.                                                                                                 |
| `apps/storefront/src/components/`       | As peças reutilizáveis: `BaseButton`, `BaseInput`, `BaseBadge`, `ProductCard`, `ThemeToggle`, cada uma com seu arquivo `.stories.ts` para o Storybook.          |
| `apps/storefront/src/styles/tokens.css` | Os tokens: todos os valores nomeados de cor, fonte e espaçamento, nos temas claro e escuro.                                                                     |
| `apps/storefront/src/data/products.ts`  | A ponte com a API: busca os produtos nela e, se ela estiver fora do ar, usa o catálogo de demonstração (fallback).                                              |
| `apps/storefront/.storybook/`           | A configuração do Storybook: temas claro/escuro na barra, tamanhos de tela e painel de acessibilidade.                                                          |
| `.github/workflows/ci.yml`              | A receita do fiscal automático (CI).                                                                                                                            |
| `package.json` (raiz)                   | O painel de comandos do projeto inteiro: `dev:api`, `dev:web`, `storybook`, `test`, `lint` etc.                                                                 |

## 4. Como rodar localmente, passo a passo

Pré-requisito: **Node.js 22.12 ou mais novo** instalado (o arquivo `.nvmrc` registra a versão 22). Depois, no terminal, dentro da pasta do projeto:

```bash
npm install
```

Isso baixa todas as dependências (bibliotecas gratuitas) da loja e da API de uma vez. Só precisa rodar na primeira vez e quando algo novo for adicionado.

Para ver o sistema funcionando, abra **dois terminais**:

```bash
# Terminal 1: liga a API em http://127.0.0.1:3333
# (localmente ela já sobe com os endpoints de teste ligados)
npm run dev:api

# Terminal 2: liga a vitrine em http://127.0.0.1:5173
npm run dev:web
```

Abra `http://127.0.0.1:5173` no navegador: você vê a grade de produtos vinda da API, pode buscar (a busca ignora acento e funciona nos dois idiomas: "fone" e "headphones" acham o mesmo produto), trocar EN/PT e alternar o tema claro/escuro. A página mostra de onde vieram os dados: se a API estiver desligada, ela avisa que está exibindo o catálogo de demonstração.

Para ver o design system:

```bash
npm run storybook
```

Isso abre o Storybook em `http://localhost:6006`. Navegue pelos componentes, troque o tema na barra superior, mude o tamanho da tela (celular/tablet/desktop) e abra o painel de acessibilidade para ver a checagem do axe-core.

Para rodar as verificações que o CI roda:

```bash
npm run lint          # regras de estilo e erros comuns
npm run format:check  # formatação do código
npm run typecheck     # conferência de tipos
npm test              # os 11 testes da API
npm run build         # constrói API e loja para produção
npm run build-storybook
```

Se todos passarem no seu computador, o CI tende a passar também, porque ele roda exatamente esses comandos.

## 5. O que o code review pegou, e por que isso protege você

O processo funcionou como combinamos: o Diego implementou, o Bruno revisou com o regulamento embaixo do braço e **bloqueou o PR com 8 achados**. O Diego corrigiu, o Bruno re-revisou e ainda pediu **1 correção final de segurança**, que foi feita já com teste provando a correção. Isso não é burocracia: cada bloqueio era um problema que, se entrasse, viraria dor de cabeça sua depois, como QA ou como dono do portfólio. Em linguagem simples, os bloqueios giraram em torno destes temas:

- **Endpoint de teste perigoso demais.** Seed/purge apaga dados. O review exigiu as travas que você leu na seção 2: desligado por padrão, proibido em produção mesmo se a configuração vazar, e o header de isolamento ignorado quando a API de teste está desligada. Sem isso, um dia esse projeto no ar poderia ter o catálogo apagado por qualquer pessoa. A correção final de segurança foi justamente nesse ponto, e entrou com teste automático: "nunca expõe endpoints de teste em produção, mesmo se pedirem".
- **Isolamento que vazava.** Paralelismo sem gaveta separada gera teste flaky, e teste flaky destrói a credibilidade de um portfólio de QA. O review garantiu que seed/purge de um namespace não encosta no outro, com teste provando.
- **Quem pode chamar a API.** Por padrão, qualquer site poderia chamar a API pelo navegador. Agora só os endereços locais da loja e do Storybook são aceitos (lista de permissão, o CORS), e a API só escuta na própria máquina, a menos que alguém peça o contrário explicitamente.
- **Seletores repetidos.** Botão "adicionar ao carrinho" repetido em 8 cards com o mesmo `data-testid` é pesadelo de automação: o teste não sabe em qual clicou. Agora cada item repetido carrega o id do produto no seletor (ex.: `add-to-cart-prod_headphones`), único e estável. Isso é regra de QA sua, aplicada desde o primeiro componente.
- **Acessibilidade de verdade, não de fachada.** Contraste de borda de campo, tamanho mínimo de toque de 44px em todas as variantes, nome acessível contendo o texto visível. O review barrou atalhos aqui porque acessibilidade é critério de aceite que você aprovou, e porque recrutador de QA repara nisso.
- **Honestidade da documentação.** README prometendo o que não existe é o tipo de coisa que queima um portfólio numa entrevista. O review exigiu separar "disponível agora" de "planejado", documentar o fallback de demonstração e deixar claro que a checagem de acessibilidade do Storybook hoje é manual, não automática no CI.

Os 11 testes da API que ficaram como rede de proteção cobrem, entre outros: catálogo e busca com filtro/ordenação, busca sem acento nos dois idiomas, seed/purge/reset funcionando, endpoints de teste invisíveis quando desligados, isolamento entre namespaces, header inválido rejeitado, CORS só para origens permitidas, produção nunca expondo endpoint de teste e erro padronizado para JSON malformado. Se alguém quebrar qualquer uma dessas garantias no futuro, o CI fica vermelho antes do merge.

## 6. Glossário EN → PT

| Termo                       | Significado                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| branch                      | "Ramo": uma linha de trabalho separada da principal. Mudanças nascem numa branch e só entram na `main` depois de revisadas. |
| pull request (PR)           | O pedido formal para juntar uma branch na `main`, com descrição, revisão e CI. É onde este relatório mora.                  |
| merge                       | O ato de juntar a branch aprovada na `main`. Só você aprova.                                                                |
| code review                 | A revisão do código por outra pessoa (aqui, o Bruno) antes do merge. Pode aprovar ou bloquear com achados.                  |
| token                       | Valor de design com nome oficial (ex.: `--color-background`). Componentes usam o nome, não o valor solto.                   |
| seed                        | "Semear": colocar dados conhecidos no sistema para testar. Aqui, cenários prontos de catálogo.                              |
| purge                       | "Expurgar": apagar os dados, deixando o catálogo vazio.                                                                     |
| reset                       | Voltar os dados para um estado conhecido, desfazendo a bagunça do teste anterior.                                           |
| namespace                   | "Gaveta" isolada de dados. Cada execução de teste usa a sua, sem interferir nas outras.                                     |
| header                      | Bilhete que acompanha uma requisição. O nosso é o `x-test-run-id`, que diz a qual gaveta a requisição pertence.             |
| endpoint                    | Um endereço da API que faz uma coisa (ex.: `POST /api/test/seed`).                                                          |
| request                     | Requisição: o pedido que um programa faz a outro (a loja pedindo produtos à API, o teste pedindo um seed).                  |
| lint                        | Fiscal de estilo e erros comuns do código. Aponta problema antes de virar bug.                                              |
| typecheck                   | Conferência de tipos: garante que ninguém passou texto onde se esperava número, por exemplo.                                |
| build                       | A construção da versão final e otimizada do programa, pronta para publicar.                                                 |
| CI (continuous integration) | O robô que roda lint, testes e builds a cada PR. Verde libera, vermelho bloqueia.                                           |
| fallback                    | Plano B automático. Aqui: se a API estiver fora do ar, a vitrine mostra o catálogo de demonstração e avisa.                 |
| viewport                    | O tamanho da "janela" simulada no Storybook: celular (375px), tablet (768px) ou desktop (1280px).                           |
| flaky                       | Teste instável: passa e falha sem o código mudar. É o inimigo número um da automação confiável.                             |
| data-testid                 | Etiqueta invisível e estável num elemento da tela, feita para o teste encontrar o elemento sem depender de texto ou estilo. |
| story                       | No Storybook, cada exemplo de um componente num estado específico (ex.: botão desativado em português).                     |
| monorepo                    | Um repositório só guardando vários projetos organizados (loja + API, e depois os testes).                                   |

## 7. O que ainda NÃO existe, e os próximos passos

Para não vender gato por lebre, o que este PR **não** entrega:

- **Cypress e Playwright**: ainda não há nenhuma suíte E2E. A fundação foi feita para recebê-las (seletores únicos, seed/purge, namespaces), mas os testes de interface são o próximo capítulo, com a Camila (Cypress em JavaScript) e o Thiago (Playwright em TypeScript).
- **Loja completa**: sem autenticação/cadastro, sem carrinho de verdade (hoje o botão só soma um contador na vitrine), sem checkout com validação de formulário, sem pedidos e sem área administrativa de CRUD de produtos.
- **Demo pública**: nada publicado ainda no GitHub Pages.
- **Acessibilidade automática no CI**: hoje a checagem é manual no painel do Storybook (ver ressalvas).

Próximos passos sugeridos, na ordem que combinamos de definir antes de codar: primeiro fechar com você o escopo e as regras de negócio do próximo fluxo (minha sugestão: catálogo completo com página de produto e carrinho), depois Diego implementa em branch própria, Camila e Thiago cobrem com E2E capturando endpoints e usando seed/purge por requisição, Bruno revisa, e eu entrego o próximo relatório neste mesmo formato.

## 8. Ressalvas honestas

Três limitações que você precisa conhecer para defender este projeto numa entrevista sem ser pego de surpresa:

1. **O isolamento hoje é só na API.** As gavetas (namespaces) separam os dados do catálogo, mas a vitrine ainda não manda o header `x-test-run-id`. Quando as suítes E2E chegarem, será preciso fazer a loja repassar esse identificador (ou o teste injetá-lo), senão os testes de interface vão todos enxergar a gaveta padrão. Está mapeado, não esquecido.
2. **O fallback de demonstração pode mascarar problema.** Se a API cair, a vitrine mostra o catálogo demo e avisa na tela, o que é ótimo para demonstração, mas perigoso para teste: um teste distraído poderia passar olhando dados de mentira com a API morta. Por isso a página expõe a origem dos dados (`data-testid="catalog-source"`) e as suítes futuras devem afirmar que a origem é a API, não o demo. Regra para a Camila e o Thiago desde já.
3. **Acessibilidade do Storybook é checagem manual por enquanto.** O painel do axe-core mostra violações para quem abrir e olhar, mas uma violação nova **não** deixa o CI vermelho hoje. A automação disso (com `@storybook/addon-vitest`) está planejada junto com as suítes E2E e está declarada como plano no README, não como fato.

## O que olhar para aprovar este PR

Matheus, para aprovar com consciência, sugiro esta ordem:

1. **Abra o Storybook** (`npm run storybook`) e confira se a identidade é a que você aprovou: cinza monocromático, temas claro e escuro, componentes nos dois idiomas e em tamanho de celular. Se algo fugir do que você imaginou, é aqui que você barra.
2. **Abra a vitrine** (`npm run dev:api` e `npm run dev:web`) e teste a busca nos dois idiomas e a troca de tema. Confira o aviso de origem dos dados.
3. **Leia o README** e veja se a separação "disponível agora" versus "planejado" está honesta e se você se sente confortável defendendo cada linha numa entrevista.
4. **Confira o CI verde** no PR: é a prova de que lint, formatação, tipos, os 11 testes e os builds passaram numa máquina limpa, sem depender do computador de ninguém.
5. **Tire as dúvidas deste relatório** comigo antes de aprovar. Pergunta nenhuma aqui é boba: se um termo não ficou claro, o relatório falhou, não você.

Se estiver tudo de acordo, você aprova o merge e a fundação entra na `main`. Aí a gente define juntos o próximo fluxo, antes de qualquer linha de código nova, como você gosta de trabalhar.

— Lucas
