# Relatório — Perfil editável, endereço salvo e prefill no checkout

Data: 2026-12-18 · Decisão de produto: Sofia Almeida (PR 2) ·
Implementação: Diego Ferreira · Relatório: Lucas Mendes

Branch `feat/account-profile-address`, criada a partir de
`feat/single-sign-in-button`. Este relatório explica, em linguagem
simples, o que mudou, por quê, e o que é padrão de mercado de
verdade versus escolha nossa desta casa.

## O que a pessoa usuária ganha

### 1. Perfil editável em Minha conta (`/account`)

- A seção **Profile** (Perfil) mostra o nome pré-preenchido e
  editável. **Save** (Salvar) fica desabilitado enquanto nada mudou
  ou o nome está inválido; **Cancel** (Cancelar) restaura o nome
  salvo e devolve o foco ao campo.
- A validação é **a mesma do cadastro**, na tela e na API:
  obrigatório depois de remover espaços das pontas (trim), no
  máximo 100 caracteres. Nome só com espaços não salva.
- **E-mail e "member since"** (conta criada em) são somente
  leitura, com uma nota explicando que não podem ser alterados
  ali. Trocar e-mail é outro fluxo (confirmação, segurança) e ficou
  fora desta fatia de propósito.
- Ao salvar, uma mensagem de sucesso é anunciada para leitor de
  tela (`aria-live`) e o **nome novo aparece na hora no cabeçalho e
  no menu da conta, sem recarregar a página**: a resposta da API
  atualiza a sessão guardada no front.
- Se a API falhar, aparece um alerta e **o valor digitado fica**,
  para tentar de novo sem redigitar.

### 2. Um endereço salvo por usuário

- Sem endereço: estado vazio com **Add address** (Adicionar
  endereço). Com endereço: resumo formatado (nome, rua, complemento,
  cidade/estado/CEP, país por extenso no idioma da tela), **Edit**
  (Editar) e **Delete** (Excluir).
- Excluir pede **confirmação inline em duas etapas**: primeiro o
  clique em Delete, depois a pergunta com **Yes, delete** (Sim,
  excluir) e Cancelar. Nada de janela modal; o foco vai para a
  confirmação e volta para o botão certo ao cancelar/concluir.
- O formulário usa **os mesmos campos e regras do checkout**:
  nome completo, endereço, complemento opcional, cidade, estado,
  código postal e país. Estado é obrigatório só para US/BR/CA/AU
  (onde a transportadora espera); para PT/ES/DE/GB ele é opcional e
  o rótulo diz isso. A lista de países é a mesma de 8 do checkout.
- Erro fica junto ao campo, em texto, e um envio inválido **move o
  foco para o primeiro campo inválido**. Durante o envio vale o
  padrão da casa: campos readonly, botão em estado de carregamento
  focável (`aria-disabled`/`aria-busy`), Cancelar travado sem
  derrubar o foco.
- Estados de carregando, vazio e erro de leitura têm tela própria,
  com **Try again** (Tentar de novo) no erro.

### 3. Checkout pré-preenchido, sem gravar nada de volta

- Com endereço salvo, o checkout abre com **nome e endereço
  preenchidos**; o e-mail vem sempre da sessão (o endereço salvo
  nem guarda e-mail).
- Tudo continua **editável**, e editar no checkout **não atualiza**
  o endereço salvo. Fechar o pedido **não salva** endereço
  automaticamente. Editar ou excluir o salvo **não altera pedidos
  anteriores**, porque cada pedido congela (snapshot) o endereço
  usado na compra.
- A busca do endereço salvo roda em paralelo e **não bloqueia o
  checkout**: se ela falhar, o formulário abre em branco como
  antes. Se ela chegar atrasada, preenche só os campos que a
  pessoa ainda não tocou — nunca sobrescreve o que foi digitado.

### 4. Troca de usuário em outra aba não vaza nada

- A loja revalida a sessão quando a aba volta ao foco. Se outra aba
  fez logout/login com outra pessoa, a tela aberta descobre a troca
  — e nada da pessoa anterior pode atravessar: **rascunho do
  perfil, formulário de endereço aberto e confirmação de exclusão
  armada são descartados**, e o checkout **reseta o prefill e busca
  o endereço da nova pessoa** (campos digitados e cartão também
  somem).
- Como funciona, em linguagem simples: as seções de perfil/endereço
  e o formulário de checkout são **remontados do zero a cada troca
  de usuário** (a chave do componente é o id do usuário da sessão),
  o prefill é limpo antes da remontagem e buscado de novo, e cada
  operação assíncrona (salvar perfil, salvar/excluir endereço)
  **captura o id de quem a iniciou e descarta a resposta** se a
  sessão já trocou — uma resposta atrasada da pessoa anterior nunca
  sobrescreve o endereço nem anuncia sucesso na tela da nova.

## API nova

| Endpoint                      | Comportamento                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `PATCH /api/account/profile`  | `{ name }` → `200 { data: { user } }`; `401` sem sessão; `400 VALIDATION_ERROR` nomeando o campo |
| `GET /api/account/address`    | `200 { data: { address } }`, com `address: null` quando não há                                   |
| `PUT /api/account/address`    | Upsert (cria ou substitui) → `200 { data: { address } }`; mesmas regras do checkout              |
| `DELETE /api/account/address` | `204`, idempotente (excluir de novo continua sucesso)                                            |

- Tudo é escopado ao **usuário da sessão**: não existe id de
  usuário no caminho nem no corpo para adulterar, e o endereço de
  outra pessoa é simplesmente inalcançável.
- Isolamento de testes igual ao resto: namespace `x-test-run-id`,
  endereço some no **reset** do namespace e no **purge por ID** do
  usuário (o purge agora apaga também o endereço salvo, junto de
  sessões, carrinho e pedidos).
- A regra de endereço virou **uma fonte única** compartilhada entre
  checkout e endereço salvo, na API e no front: mesmos tamanhos
  máximos, mesmo formato de código postal, mesma lista de 8 países.
  Antes, a API do checkout aceitava qualquer país de 2 letras e
  código postal sem formato; agora ela impõe a mesma regra que a
  tela sempre impôs.
- O erro de validação nomeia o **campo-folha** (o campo final onde
  o problema está), não o objeto pai: é o `validationErrorBody`
  pegando o último pedaço do caminho do erro. País fora da lista
  de 8 no checkout responde `400 VALIDATION_ERROR` com
  `Invalid or missing value for "country".` — e não
  `"shippingAddress"` — e código postal fora do formato (3–20
  caracteres de letras, dígitos, espaços ou hífens, começando com
  letra ou dígito) nomeia `"postalCode"`. É isso que permite à tela
  destacar o controle certo; os dois casos estão pinados em teste
  em `apps/api/test/orders.test.ts`.

## Testabilidade

`data-testid` únicos e estáveis, um por elemento:
`account-profile`, `account-profile-form`, `account-profile-name`,
`account-profile-save`, `account-profile-cancel`,
`account-profile-success`, `account-profile-error`,
`account-profile-readonly-note`, `account-address`,
`account-address-loading`,
`account-address-empty`, `account-address-error`,
`account-address-add`, `account-address-edit`,
`account-address-delete`, `account-address-confirm-delete`,
`account-address-cancel-delete`,
`account-address-delete-confirmation`, `account-address-summary`,
`account-address-form`, `account-address-full-name`,
`account-address-address-line`, `account-address-address-line-2`,
`account-address-city`, `account-address-state`,
`account-address-postal-code`, `account-address-country`,
`account-address-save`, `account-address-cancel`,
`account-address-success`, `account-address-save-error`,
`account-address-delete-error`, `account-address-retry`.

## Padrão de mercado × escolha nossa

**Padrão de mercado de verdade:**

- Endereço salvo para pré-preencher checkout, editável na hora, é o
  comportamento reconhecível de e-commerce (Amazon, Shopify e
  afins). Pedido guardar snapshot do endereço e não mudar quando o
  cadastro muda também é o padrão — histórico não se reescreve.
- `PUT` como upsert de um recurso único ("o meu endereço") e
  `DELETE` idempotente são semântica HTTP padrão. `PATCH` para
  atualizar um campo do perfil, idem.
- Erro junto ao campo, em texto, com foco no primeiro inválido, e
  sucesso anunciado em região viva (`aria-live`) são prática
  estabelecida de acessibilidade (WCAG 2.2 AA).
- Salvar desabilitado sem alteração é comum em formulários de
  perfil; confirmação em duas etapas antes de excluir, também.

**Escolha nossa (defensável, mas é nossa):**

- **Um** endereço por usuário, sem apelido nem lista. Mercado
  grande costuma ter vários endereços com um padrão; aqui a fatia
  foi desenhada simples para o portfólio e para os testes.
- Fechar pedido **não** oferece salvar o endereço nem salva
  sozinho. Muitas lojas perguntam "salvar este endereço?"; a regra
  desta fatia é não gravar nada sem a pessoa ir em Minha conta.
- A confirmação de exclusão é **inline**, não modal. Modal também
  é comum; inline combina com o padrão já usado no admin e evita
  armadilha de foco.
- E-mail somente leitura sem fluxo de troca nesta fatia, e nome do
  perfil sem confirmação por senha. Loja real costuma exigir
  reautenticação para dados sensíveis; nome é o campo menos
  sensível e a sessão já é exigida.
- Os nomes de `data-testid`, os nonces de sucesso/erro entre tela e
  componentes, o prefill que só toca campo não editado e a
  remontagem por chave = id do usuário (com guarda por id capturado
  nas operações em voo) são desenho interno nosso, pensado para
  teste determinístico e para a troca de usuário em outra aba não
  vazar estado.

## Testes e validações

- API: 9 testes novos em `apps/api/test/account.test.ts` (sessão
  obrigatória, rename só do usuário da sessão, validação nomeando
  campo, upsert/delete idempotente, regra de estado por país,
  isolamento por usuário e namespace, reset/purge, checkout não
  salva e pedido não muda) e 2 em `apps/api/test/orders.test.ts`
  pinando país fora da lista de 8 e código postal inválido no
  checkout, ambos `400` nomeando o campo-folha. Suíte da API:
  **127 testes**.
- Front: cliente da conta (4), sessão `updateUser` (1 novo),
  validação compartilhada (1 novo), DOM de perfil/endereço/
  prefill (9) e DOM de troca de usuário montando as telas reais
  (5: formulário aberto + rascunho, confirmação de exclusão,
  resultados em voo de salvar/excluir e prefill do checkout —
  os 5 falham sem a correção). Suíte da loja: **256 testes**.
  Total: **383**.
- Storybook: estados novos de `AccountProfileForm` (padrão, PT,
  alterado, inválido — com play function que visita e sai do campo
  para mostrar o erro de verdade —, enviando, salvo, erro, mobile),
  `AccountAddressSection` (salvo, PT, loading, vazio, erro, forms,
  enviando, erros, confirmação, salvo/excluído, mobile) e
  `CheckoutForm` com endereço salvo EN/PT.
- Verdes: lint, format check, typecheck, testes, build das duas
  apps e build do Storybook. Nenhuma biblioteca nova, custo zero,
  sem Cypress/Playwright nesta fatia.

## Glossário rápido

- **Prefill**: preencher o formulário automaticamente com dados já
  conhecidos, deixando tudo editável.
- **Upsert**: "update + insert" — a mesma chamada cria se não
  existe e substitui se existe.
- **Snapshot**: cópia congelada dos dados no momento da compra.
- **Idempotente**: repetir a operação dá o mesmo resultado, sem
  efeito colateral extra.
- **Trim**: remover espaços do começo e do fim do texto.
- **Namespace**: gaveta isolada de dados por execução de teste
  (`x-test-run-id`), para workers paralelos não se atropelarem.
