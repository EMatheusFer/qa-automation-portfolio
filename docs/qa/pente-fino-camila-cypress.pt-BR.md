# Pente fino caixa-preta — Camila Rocha (Cypress)

> Análise independente, **antes de qualquer automação Cypress**, seguindo a regra do Matheus (2026-12-18):
> caixa-preta de verdade. Não li código-fonte da aplicação (`apps/storefront/src`, `apps/api/src`) nem os
> testes existentes para decidir o que testar. Minhas referências foram: conhecimento de mercado de
> e-commerce, a documentação pública (`README.md`) e o comportamento observável rodando a loja localmente
> (API em `127.0.0.1:3333`, web em `127.0.0.1:5173`) como cliente de API e visitante HTTP, em namespaces
> de teste isolados e descartáveis. Onde o sistema diverge da regra de mercado, registro como **achado
> candidato para o Matheus decidir** — nunca afrouxo a expectativa para caber no comportamento atual.
>
> **Limitação honesta desta rodada:** explorei a API de verdade (centenas de requisições, incluindo
> concorrência) e confirmei as rotas web servidas, mas **não renderizei a UI num navegador**. Tudo que
> depende de tela (textos, foco, aria-live, responsivo, tema) está aqui como regra/cenário a provar na
> automação, não como achado exploratório. Achado só é o que eu observei com evidência (status/payload).

**Prioridades:** P0 = dinheiro, estoque, autenticação, vazamento entre usuários (quebra = prejuízo ou
brecha). P1 = jornada principal ou regra que o usuário percebe e cobra. P2 = borda, robustez, polimento.

---

## 1. Mapa de jornadas ponta a ponta

### 1.1 Visitante (sem conta)

1. Chega na home → vê destaques → entra no catálogo (`/catalog`).
2. Busca (com/sem acento, PT/EN), filtra por categoria e preço, ordena, pagina — estado na URL,
   compartilhável: colar a URL em outra aba reproduz a mesma lista.
3. Abre produto (`/products/:slug`) → preço, avaliação, estoque exato → escolhe quantidade ≤ estoque.
4. Adiciona ao carrinho **sem conta** → badge conta unidades → carrinho persiste ao recarregar/fechar
   e reabrir o navegador (persistência local), sempre com preço/estoque atuais do catálogo.
5. Ajusta quantidades, remove (com desfazer), vê subtotal só do que está disponível.
6. Tenta checkout → é mandado para login **e volta para o checkout** depois de entrar; o carrinho de
   visitante funde com o da conta sem perder nem duplicar item.
7. Troca idioma (EN/PT-BR) e tema (claro/escuro) sem conta; preferência persiste.
8. Tenta acessar `/account`, `/orders`, `/admin` direto pela URL → login (ou recusa), nunca conteúdo alheio.

### 1.2 Cliente (com conta)

1. Cadastra (nome/e-mail/senha) → já entra logado; ou login (com/sem "lembrar de mim").
2. Recupera senha: pede reset → token → nova senha → sessões antigas morrem, senha antiga não entra mais.
3. Compra: catálogo → produto → carrinho → checkout (contato/endereço/cartão) → confirmação com número
   amigável do pedido → pedido aparece em "Meus pedidos" (mais novo primeiro) → detalhe confere item,
   preço cobrado, frete e total.
4. Recompra com endereço salvo: checkout pré-preenchido, editável, sem sobrescrever o endereço salvo.
5. Edita perfil (nome) e endereço salvo (criar/editar/excluir com confirmação); e-mail é somente leitura.
6. Erra: cartão vencido, endereço inválido, item esgotou no meio → erro claro, **nada cobrado, carrinho
   intacto, estoque intacto**, dá para corrigir e concluir.
7. Sai (logout) → carrinho da conta não vaza para o próximo visitante do mesmo navegador; voltar pelo
   botão "voltar" não ressuscita tela autenticada utilizável.

### 1.3 Admin

1. Entra com conta admin (semeada só via API de teste; cadastro público nunca vira admin).
2. Lista produtos → cria (bilíngue, slug, categoria, preço, estoque, avaliação) → produto aparece no
   catálogo/página na hora.
3. Edita preço/estoque → carrinho de quem já tinha o item reflete preço atual e disponibilidade nova;
   pedido antigo **não** muda (snapshot).
4. Exclui produto que está em carrinhos → linha vira "indisponível", fora do subtotal, checkout bloqueado
   até remover — nunca cobrado nem sumido em silêncio.
5. Cliente comum e visitante batendo na área/API admin → 403/401, sem vazar dado.

### 1.4 Jornadas de falha (transversais)

- API fora do ar: catálogo/produto mostram estado demo **rotulado** ou erro honesto com retry; auth
  **nunca** simula login.
- Rede lenta/instável no checkout: retry não duplica pedido nem baixa estoque duas vezes.
- Duas abas / troca de usuário na mesma máquina: nada do usuário anterior (rascunho, endereço, carrinho)
  aparece para o próximo.
- Última unidade disputada por dois compradores: um compra, o outro recebe recusa clara.

---

## 2. Regras de mercado por domínio (esperado × oráculo observável)

Oráculo = como sei que passou **sem olhar código**: tela, status HTTP, payload, header, ou persistência
visível ao recarregar/trocar de conta.

### 2.1 Catálogo, busca e filtros

| Regra de mercado                                                                                 | Oráculo observável                                                                         |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Busca ignora acento e caixa, nos dois idiomas ("luminaria", "ÓCULOS", "audio")                   | `GET /api/products?search=...` retorna o produto certo; tela mostra o mesmo conjunto       |
| Busca multi-termo é AND (todos os termos), ordem dos termos não importa                          | "halo lamp" = "lamp halo" = 1 resultado; "aurora keyboard" = 0 com estado vazio, não erro  |
| Busca vazia = catálogo inteiro; busca sem resultado = lista vazia honesta, total 0               | `meta.total` bate com os cards; tela anuncia contagem (aria-live)                          |
| Filtros combinam (busca + categoria + preço) e limpar filtros volta ao todo                      | URL reflete o estado; recarregar/colando a URL reproduz a lista                            |
| Faixa de preço é inclusiva nas duas pontas; faixa invertida é erro de validação, não lista vazia | min=max=preço retorna o produto; min>max → `400` nomeando o campo                          |
| Ordenação é determinística (empate não embaralha entre chamadas/páginas)                         | Repetir a chamada devolve a mesma ordem; preço asc/desc monotônico; nome segue o idioma    |
| Paginação: páginas não repetem nem pulam item; página além do fim é vazia com metadado honesto   | União das páginas = total, sem duplicado; `meta` coerente (page/pageSize/total/totalPages) |
| Parâmetro inválido/desconhecido/repetido é rejeitado, não ignorado em silêncio                   | `400` com código estável nomeando o campo; nada de 500                                     |
| Produto esgotado continua visível no catálogo, marcado indisponível (não some)                   | Card presente com estado de estoque; adicionar bloqueado                                   |

### 2.2 Produto e estoque

| Regra de mercado                                                                                     | Oráculo observável                                                                   |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Página do produto mostra preço, avaliação e estoque exato (em estoque / últimas unidades / esgotado) | Tela = payload de `GET /api/products/:slug`; esgotado desabilita compra e quantidade |
| Quantidade escolhível é limitada ao estoque (não dá para pedir 999 de quem tem 3)                    | Seletor trava no estoque; API recusa/capa acima dele                                 |
| Slug e id resolvem o mesmo produto; produto inexistente é 404 com tela de "não encontrado"           | `200` idêntico nos dois; `404 PRODUCT_NOT_FOUND`; tela não mostra produto fantasma   |
| Estoque exibido é o atual: depois de uma compra, cai exatamente a quantidade comprada                | GET antes/depois difere só pelo comprado; tela recarregada confirma                  |
| Preço é sempre o atual no carrinho; no pedido, é o preço do momento da compra (snapshot)             | Admin muda preço → carrinho muda, pedido antigo não                                  |

### 2.3 Carrinho

| Regra de mercado                                                                                                                                                          | Oráculo observável                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Visitante monta carrinho sem conta e ele sobrevive a reload; ao logar, funde com o da conta (soma com teto de estoque, sem perder item)                                   | Badge/linhas antes e depois do login; `GET /api/cart` pós-merge                                          |
| Subtotal = Σ preço atual × quantidade **só das linhas disponíveis**; indisponível fica visível, fora da conta, nunca cobrado nem removido em silêncio                     | Recalcular do payload: `subtotalCents` bate; linha indisponível com `lineTotalCents: 0` e motivo nomeado |
| Badge do header conta todas as unidades (inclusive indisponível), igual ao contador do resumo                                                                             | Badge = `totalQuantity` do payload = soma das quantidades na tela                                        |
| Adicionar acima do estoque tem teto claro; definir quantidade acima do estoque é recusado; baixar quantidade sempre funciona (inclusive saindo de linha acima do estoque) | Resposta mostra quantidade final = estoque; `409 INSUFFICIENT_STOCK` ao subir; baixar → `200`            |
| Quantidade inválida (0 ao adicionar, negativa, fracionária, absurda) é validação, não arredondamento silencioso                                                           | `400 VALIDATION_ERROR` nomeando `quantity`; carrinho inalterado                                          |
| Remover é idempotente e desfazer restaura a linha exatamente como era (quantidade e estado)                                                                               | Remover 2× → mesmo carrinho; desfazer → linha idêntica à removida                                        |
| Produto excluído/esgotado no carrinho vira indisponível com motivo, bloqueia checkout com explicação                                                                      | `availability: not-found/out-of-stock/insufficient-stock`; checkout → `409 CART_HAS_UNAVAILABLE`         |
| Carrinho é por usuário: ninguém vê/mexe no carrinho alheio; logout não vaza carrinho da conta ao visitante                                                                | Trocar de conta → carrinho do outro; visitante pós-logout vê carrinho vazio                              |
| Tamper não funciona: cliente não define preço/total do carrinho                                                                                                           | Campo extra de preço → `400`; total sempre recalculado pelo servidor                                     |

### 2.4 Checkout, pagamento e frete

| Regra de mercado                                                                                                                                                    | Oráculo observável                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Checkout exige login e devolve o usuário ao checkout após entrar (sem open-redirect)                                                                                | Visitante em `/checkout` → login → volta; `redirect` externo é ignorado/recusado                 |
| Frete: grátis a partir de US$ 75,00 de subtotal; abaixo, taxa fixa US$ 7,99 — fronteira exata importa                                                               | Subtotal 7499 → `shippingCents: 799`; 7500 → `0`; total = subtotal + frete, na tela e no payload |
| Validação campo a campo (contato, endereço, país suportado, CEP, estado quando exigido, cartão Luhn/validade/CVC) com erro junto ao campo e foco no resumo de erros | Cada inválido → `400` nomeando o campo / erro na tela; nenhum pedido criado; carrinho intacto    |
| Número completo do cartão nunca sai do navegador nem é armazenado; API só aceita método + últimos 4 + validade                                                      | Payload capturado sem PAN; enviar PAN → `400`; pedido só guarda last4/validade                   |
| Cartão vencido (inclusive mês passado deste ano) recusa; validade no mês corrente aprova                                                                            | `400 CARD_EXPIRED` × `201` na fronteira do mês                                                   |
| Confirmar é atômico: baixa estoque, limpa carrinho, grava snapshot — tudo ou nada                                                                                   | Falha no meio → estoque/carrinho/pedidos inalterados; sucesso → os três mudam juntos             |
| Retry/double-click não duplica: mesma chave de idempotência devolve o mesmo pedido sem baixar estoque de novo; sem chave, o segundo clique encontra carrinho vazio  | Dois POSTs → um pedido, um decremento; status `201` depois `200` com o mesmo id                  |
| Carrinho vazio ou com indisponível não fecha compra                                                                                                                 | `409 EMPTY_CART` / `409 CART_HAS_UNAVAILABLE`; nenhum pedido fantasma                            |
| Última unidade: dois compradores simultâneos → exatamente um pedido confirmado                                                                                      | Um `201`, um `409`; estoque final 0, nunca negativo                                              |

### 2.5 Pedidos

| Regra de mercado                                                                                            | Oráculo observável                                                     |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Lista "Meus pedidos" do mais novo para o mais antigo, com número amigável sequencial (sem UUID cru na tela) | Ordem da lista; `#1001`, `#1002`…; detalhe abre pelo clique            |
| Pedido é snapshot: preço, itens, endereço e total não mudam se produto/endereço mudarem depois              | Admin altera/exclui produto e usuário edita endereço → pedido idêntico |
| Pedido alheio é indistinguível de inexistente (sem vazar existência)                                        | Outro usuário em `GET /api/orders/:id` → `404`, igual a id inventado   |
| Status inicial é claro (confirmado) e consistente entre lista, detalhe e API                                | Mesmo status nos três lugares                                          |
| Total do pedido = subtotal + frete, e subtotal = Σ linhas do snapshot                                       | Recalcular do payload do pedido                                        |

### 2.6 Conta e endereço

| Regra de mercado                                                                                                                      | Oráculo observável                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Nome editável com a mesma regra do cadastro (obrigatório após trim, máx. 100); salvar reflete no header sem reload; cancelar restaura | Tela + `GET /api/auth/me` com nome novo; inválido → erro no campo, valor digitado preservado |
| E-mail e "membro desde" são somente leitura com explicação; tentar trocar e-mail pela API é recusado                                  | Campo extra `email` no PATCH → `400`; e-mail inalterado                                      |
| Um endereço salvo por usuário: criar/editar/excluir (com confirmação), mesmas regras do checkout (país/estado/CEP)                    | `GET/PUT/DELETE /api/account/address`; excluir 2× continua `204`                             |
| Endereço salvo só pré-preenche o checkout: editar no checkout não atualiza o salvo; comprar não salva endereço sozinho                | Após compra com endereço editado, salvo continua o antigo (ou inexistente)                   |
| Conta/endereço são do dono: sem sessão `401`; outro usuário nunca vê o endereço alheio                                                | Troca de conta → endereço do outro não aparece; endpoint sem cookie → `401`                  |
| Troca de usuário em outra aba limpa rascunhos/formulários do anterior                                                                 | Nada do usuário A visível/editável na sessão do B                                            |

### 2.7 Autenticação, sessão e segurança observável

| Regra de mercado                                                                                                                          | Oráculo observável                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Cadastro valida nome/e-mail/senha (mín. 8), e-mail normalizado (trim/caixa), duplicado é conflito no campo e-mail                         | `201` + cookie; duplicado com caixa diferente → `409`; inválidos → `400` nomeando campo         |
| Cadastro público nunca cria admin (sem mass-assignment de `role`)                                                                         | Enviar `role:"admin"` → `400`; usuário criado é sempre `customer`                               |
| Login errado e e-mail desconhecido respondem igual (sem enumerar contas)                                                                  | Mesmo status/código/mensagem nos dois casos; "esqueci a senha" idem para conhecido/desconhecido |
| Bloqueio após 5 falhas (15 min), inclusive com a senha certa; sucesso antes do limite zera o contador; e-mail desconhecido bloqueia igual | 5× `401`, 6ª `429` + `Retry-After`; rajada paralela não fura o limite                           |
| Sessão em cookie httpOnly, SameSite, Path=/; "lembrar" = persistente 30 dias; sem lembrar = cookie de sessão                              | Atributos do `Set-Cookie` (sem expor valor); `Max-Age=2592000` só com remember                  |
| Logout invalida no servidor: reusar o cookie antigo não autentica; logout sem sessão é idempotente                                        | `GET /api/auth/me` com cookie velho → `401`; logout repetido → `204`                            |
| Reset de senha: token de uso único, expira, troca invalida todas as sessões e a senha antiga                                              | Reusar token → `400`; sessão antiga → `401`; senha antiga → `401`, nova → `200`                 |
| Autorização em tudo que é privado: visitante `401`, cliente em rota admin `403`, sem vazar dado no erro                                   | Matriz visitante/cliente/admin × endpoints privados                                             |
| Origem estranha não chama a API com credenciais (CORS/CSRF observável)                                                                    | Preflight de origem má sem `Access-Control-Allow-Origin`; POST cross-origin → `403`             |
| Entrada hostil (XSS no nome, injeção na busca, corpo malformado, campo extra) não quebra nem executa                                      | Busca hostil → lista vazia/`400` controlado; nome com `<script>` renderiza como texto na tela   |
| Senha nunca aparece em resposta; número completo do cartão idem                                                                           | Payloads de auth/pedido sem esses campos                                                        |

### 2.8 Admin

| Regra de mercado                                                                                                                                           | Oráculo observável                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| CRUD completo com validação por campo: slug único e bem-formado, nome/descrição bilíngues, categoria válida, preço > 0, estoque ≥ 0 inteiro, avaliação 0–5 | Cada inválido → `400` nomeando campo; slug duplicado → `409 SLUG_ALREADY_EXISTS` no campo slug |
| Mudança admin é imediata no catálogo, página, carrinho e checkout                                                                                          | Criar/editar/excluir e reler pelas rotas públicas                                              |
| Excluir produto em carrinhos degrada para indisponível (não cobra, não some); excluir inexistente é `404`                                                  | Carrinho com `availability: not-found`; checkout bloqueado; segundo delete → `404`             |
| PATCH vazio ou de produto inexistente não finge sucesso                                                                                                    | `400` (vazio) / `404` (inexistente)                                                            |
| Admin também é usuário comum para comprar; cliente nunca ganha poder admin por tela ou API                                                                 | Matriz de autorização; cadastro com `role` recusado                                            |

### 2.9 i18n, tema, acessibilidade e responsivo

| Regra de mercado                                                                                                                                   | Oráculo observável                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| EN/PT-BR completos: navegação, catálogo, produto, carrinho, checkout, conta, admin, erros e anúncios                                               | Trocar idioma muda todos os textos e o `lang` do documento; nenhum texto cru/chave vazando |
| Preço/data formatados no idioma, moeda consistente (USD) sem mudar o valor                                                                         | Mesmo `priceCents` exibido formatado; total da tela = payload                              |
| Tema claro/escuro persiste, respeita preferência do sistema até haver escolha, sem flash na carga                                                  | Recarregar mantém; primeira visita segue `prefers-color-scheme`                            |
| Teclado completo: menu do usuário (setas/Home/End/Esc), foco visível, foco vai ao primeiro erro/resumo, nada de foco perdido no `<body>` ao enviar | Navegar só com teclado; ordem de foco lógica; Esc devolve foco ao avatar                   |
| Erro nunca é só cor: texto junto ao campo, badge + frase para indisponível, aria-live para contagens e confirmações                                | Leitor de tela (manual) + atributos no DOM; contraste AA nos dois temas                    |
| Responsivo: catálogo/carrinho/checkout usáveis em largura de celular sem rolagem horizontal nem ação cortada                                       | Viewports ~360px e desktop; ações principais alcançáveis                                   |
| `data-testid` único por elemento (listas com slug/id) — contrato de testabilidade do projeto                                                       | Varredura do DOM sem testid repetido na mesma tela                                         |

### 2.10 Erros de rede e de API

| Regra de mercado                                                                                                                          | Oráculo observável                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| API inacessível: catálogo/produto mostram demo **rotulado** com retry; erro HTTP mostra erro honesto (não mascara API quebrada como demo) | Interceptar: conexão recusada × `500` produzem estados diferentes e nomeados |
| Auth sem API = erro de conexão honesto, nunca login simulado                                                                              | Login com API fora → erro; header continua visitante                         |
| Erro de API tem formato estável `{error:{code,message}}` e status semanticamente certo (400/401/403/404/409/429)                          | Contrato conferido em cada negativo; nenhum 500 em entrada inválida          |
| Latência não trava a UI nem permite duplo envio; estado de carregamento é anunciado e controles não somem com o foco                      | Interceptar com delay: botão em estado pendente, um único POST               |
| Resposta vazia/lenta/500 no meio do checkout não cria pedido nem limpa carrinho                                                           | Após o erro, carrinho e estoque intactos; retry conclui uma vez              |

---

## 3. Cenários (ID, prioridade por risco, oráculo)

### 3.1 Catálogo, busca e filtros

| ID      | Cenário                                                                          | Pri | Oráculo                                                                     |
| ------- | -------------------------------------------------------------------------------- | --- | --------------------------------------------------------------------------- |
| CAM-001 | Busca sem acento acha produto PT ("luminaria" → luminária) e vice-versa          | P1  | Resultado contém o slug esperado; contagem anunciada = `meta.total`         |
| CAM-002 | Busca multi-termo AND, ordem invertida, termo sem match                          | P1  | Conjuntos iguais nas ordens; sem match = estado vazio, total 0              |
| CAM-003 | Filtro categoria + preço + busca combinados; limpar filtros                      | P1  | Lista = interseção esperada; limpar volta aos 24; URL acompanha             |
| CAM-004 | Estado do catálogo na URL é compartilhável (colar em nova aba)                   | P1  | Mesma lista/ordem/página da URL original                                    |
| CAM-005 | Faixa de preço inclusiva nas pontas (min=max=preço)                              | P2  | Produto da ponta aparece                                                    |
| CAM-006 | Faixa invertida / preço negativo / categoria ou sort inválidos                   | P2  | `400 INVALID_QUERY` nomeando campo; tela mostra erro, não lista vazia       |
| CAM-007 | Ordenações (preço, nome EN/PT, avaliação, relevância) determinísticas com empate | P1  | Ordem monotônica na chave; repetir chamada = mesma ordem                    |
| CAM-008 | Paginação sem repetir/pular; página além do fim                                  | P1  | União das páginas = total sem duplicado; além do fim vazia com meta honesto |
| CAM-009 | Parâmetro desconhecido/repetido/fracionário na query                             | P2  | `400` nomeando campo; nenhum 500                                            |
| CAM-010 | Busca com 101 caracteres / vazia / só espaços                                    | P2  | >100 → `400`; vazia → catálogo inteiro                                      |
| CAM-011 | Busca hostil (injeção, `<script>`, `%`, `_`)                                     | P1  | Lista vazia ou `400` controlado; nada executa, nada vaza                    |
| CAM-012 | Catálogo vazio (seed `empty`) e tudo esgotado (seed `out-of-stock`)              | P1  | Estado vazio nomeado; esgotados visíveis e não compráveis                   |
| CAM-013 | Contagem de resultados e estados loading/erro/vazio anunciados                   | P2  | aria-live com a contagem certa em cada estado                               |
| CAM-014 | Card leva ao produto certo; preço/estoque do card = página = API                 | P1  | Slug, preço e estoque idênticos nos três lugares                            |

### 3.2 Produto e estoque

| ID      | Cenário                                                                            | Pri | Oráculo                                                 |
| ------- | ---------------------------------------------------------------------------------- | --- | ------------------------------------------------------- |
| CAM-015 | Produto por slug e por id; inexistente                                             | P1  | Mesmo payload; inexistente `404` + tela não-encontrado  |
| CAM-016 | Estados de estoque: normal, baixo (nomeando unidades), zero                        | P1  | Texto/badge exatos; zero desabilita quantidade e compra |
| CAM-017 | Seletor de quantidade limitado ao estoque                                          | P1  | Não passa do estoque por clique nem digitando           |
| CAM-018 | Adicionar do produto anuncia resultado e atualiza badge                            | P1  | aria-live + badge = unidades no carrinho                |
| CAM-019 | Breadcrumb e título do documento seguem produto/idioma                             | P2  | Título com nome localizado; trilha clicável             |
| CAM-020 | Estoque cai exatamente o comprado após checkout                                    | P0  | GET produto antes/depois; tela recarregada confirma     |
| CAM-021 | Preço mudou (admin) entre ver e comprar: carrinho cobra o atual, avisado pela tela | P0  | Linha e total com preço novo; pedido com preço novo     |
| CAM-022 | Produto excluído com a página aberta: recarregar mostra não-encontrado             | P2  | `404` + estado nomeado, sem preço fantasma              |

### 3.3 Carrinho

| ID      | Cenário                                                                                          | Pri | Oráculo                                                           |
| ------- | ------------------------------------------------------------------------------------------------ | --- | ----------------------------------------------------------------- |
| CAM-023 | Visitante adiciona, recarrega, fecha/reabre: carrinho persiste com preço atual                   | P0  | Linhas/badge/subtotal iguais após reload                          |
| CAM-024 | Merge no login: soma com teto de estoque, mantém indisponível, limpa cópia local só após sucesso | P0  | `GET /api/cart` pós-login; sem duplicar nem perder linha          |
| CAM-025 | Logout não vaza carrinho da conta ao visitante                                                   | P0  | Visitante vê vazio; relogar devolve o carrinho da conta           |
| CAM-026 | Subtotal só de disponíveis; indisponível visível com motivo, fora da conta                       | P0  | Recálculo do payload; badge conta tudo, subtotal não              |
| CAM-027 | Adicionar acima do estoque (teto) e já no teto                                                   | P1  | Quantidade final = estoque; resposta/tela deixam o teto claro     |
| CAM-028 | Definir quantidade acima do estoque; baixar de linha acima do estoque                            | P1  | Subir → `409`; baixar (mesmo ainda acima) → `200`                 |
| CAM-029 | Quantidades inválidas: 0, -1, 1.5, 100, texto                                                    | P1  | `400` nomeando `quantity`; carrinho inalterado                    |
| CAM-030 | Remover e desfazer (inclusive linha indisponível) restaura exato                                 | P1  | Linha idêntica à removida; subtotal/badge voltam                  |
| CAM-031 | Remover inexistente / remover duas vezes                                                         | P2  | Idempotente: mesmo carrinho, sem erro                             |
| CAM-032 | Produto esgota/é excluído estando no carrinho                                                    | P0  | Linha indisponível com motivo; checkout bloqueado até resolver    |
| CAM-033 | Estoque encolhe abaixo da quantidade no carrinho (admin)                                         | P0  | `insufficient-stock`, fora do subtotal, baixar resolve            |
| CAM-034 | Carrinho de outro usuário é invisível e intocável                                                | P0  | Troca de conta; API só devolve o do dono                          |
| CAM-035 | Tamper de preço/total no add/checkout                                                            | P0  | Campo extra → `400`; totais sempre do servidor                    |
| CAM-036 | Adições paralelas do mesmo usuário não perdem atualização                                        | P1  | 10 adds simultâneos → quantidade 10                               |
| CAM-037 | Merge com duplicado, desconhecido e acima do estoque                                             | P1  | Duplicado soma; desconhecido vira indisponível; teto respeitado   |
| CAM-038 | Restaurar linha nunca removida / acima do estoque / de produto inexistente                       | P2  | Comportamento conforme decisão do Matheus (ver achado ACH-CAM-03) |

### 3.4 Checkout, pagamento e frete

| ID      | Cenário                                                                                                             | Pri | Oráculo                                                             |
| ------- | ------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------------------------------- |
| CAM-039 | Visitante no checkout → login → volta ao checkout com carrinho fundido                                              | P0  | Retorno à rota; merge conferido; sem open-redirect                  |
| CAM-040 | Compra feliz completa: confirmação, estoque, carrinho limpo, pedido listado                                         | P0  | Os quatro efeitos juntos; número amigável na tela                   |
| CAM-041 | Fronteira do frete: subtotal 7499 cobra 799; 7500 é grátis                                                          | P0  | `shippingCents` e total na tela e no payload                        |
| CAM-042 | Validação de endereço: país fora da lista, CEP inválido/curto/longo, estado exigido (US/BR/CA/AU) e dispensado (PT) | P1  | `400` nomeando campo; erro junto ao campo; foco no resumo           |
| CAM-043 | Cartão: Luhn inválido, CVC inválido, mês 0/13, vencido, mês corrente                                                | P0  | Recusas nomeadas; mês corrente aprova; carrinho intacto nas recusas |
| CAM-044 | PAN nunca sai do navegador; API recusa número completo                                                              | P0  | Payload capturado só com last4/validade; PAN → `400`                |
| CAM-045 | Checkout com carrinho vazio / com indisponível                                                                      | P0  | `409 EMPTY_CART` / `CART_HAS_UNAVAILABLE`; nenhum pedido            |
| CAM-046 | Double-click e retry de rede com mesma chave de idempotência                                                        | P0  | Um pedido, um decremento; retry `200` mesmo id                      |
| CAM-047 | Double-submit sem chave (paralelo)                                                                                  | P0  | Um `201`, outro `409 EMPTY_CART`; um pedido só                      |
| CAM-048 | Mesma chave, payload diferente                                                                                      | P1  | Conforme decisão do Matheus (ver achado ACH-CAM-01)                 |
| CAM-049 | Chave de idempotência de outro usuário não colide                                                                   | P1  | Pedido próprio criado; nenhum dado do outro vaza                    |
| CAM-050 | Falha de validação não queima a chave: corrigir e reusar conclui                                                    | P1  | Primeiro `4xx`, segundo `201` com a mesma chave                     |
| CAM-051 | Dois compradores disputam a última unidade                                                                          | P0  | Um `201`, um `409`; estoque 0, nunca negativo                       |
| CAM-052 | Erro 500/latência no POST do pedido: nada muda, retry conclui uma vez                                               | P0  | Estoque/carrinho/pedidos intactos após erro; um pedido no fim       |
| CAM-053 | Campos travados durante envio sem perder foco; erro do pedido recebe foco                                           | P2  | Foco no alerta; sem duplo POST                                      |
| CAM-054 | Endereço pré-preenchido do salvo, editável, sem gravar de volta                                                     | P1  | Checkout editado não altera salvo; compra não cria salvo            |

### 3.5 Pedidos

| ID      | Cenário                                                                                  | Pri | Oráculo                                           |
| ------- | ---------------------------------------------------------------------------------------- | --- | ------------------------------------------------- |
| CAM-055 | Lista mais novo primeiro, número sequencial, resumo e total certos                       | P1  | Ordem e valores = payload; sem UUID na tela       |
| CAM-056 | Detalhe do pedido confere itens/preços/frete/total/status                                | P1  | Recálculo do snapshot; status igual ao da lista   |
| CAM-057 | Pedido de outro usuário e id inventado                                                   | P0  | Ambos `404` idênticos                             |
| CAM-058 | Snapshot imune a mudança de preço/exclusão de produto/edição de endereço                 | P0  | Pedido byte a byte igual nos campos cobrados      |
| CAM-059 | Usuário sem pedidos vê estado vazio nomeado                                              | P2  | Texto de vazio; nenhuma linha fantasma            |
| CAM-060 | Sequência de números não repete nem volta, mesmo com falhas no meio                      | P2  | Números estritamente crescentes por pedido criado |
| CAM-061 | "Meus pedidos" e "Minha conta" são telas distintas; legado `/account#orders` redireciona | P2  | Rotas e abas coerentes                            |
| CAM-062 | Pedido recém-criado aparece sem precisar relogar/recarregar à força                      | P1  | Lista pós-compra já contém o pedido               |

### 3.6 Conta e endereço

| ID      | Cenário                                                                                                                | Pri | Oráculo                                               |
| ------- | ---------------------------------------------------------------------------------------------------------------------- | --- | ----------------------------------------------------- |
| CAM-063 | Editar nome: salvar reflete no header/menu sem reload; cancelar restaura                                               | P1  | Header + `me` com nome novo; anúncio aria-live        |
| CAM-064 | Nome inválido (vazio/espaços/>100): erro no campo, digitado preservado, salvar desabilitado quando inválido/inalterado | P2  | `400` nomeando `name`; tela não perde o texto         |
| CAM-065 | E-mail/membro-desde somente leitura; PATCH tentando trocar e-mail                                                      | P1  | `400`; e-mail inalterado em `me`                      |
| CAM-066 | Endereço salvo: criar, ver resumo, editar, excluir com confirmação em 2 passos                                         | P1  | `GET` reflete cada passo; excluir de novo → `204`     |
| CAM-067 | Validações do endereço salvo = checkout (país/estado/CEP), foco no primeiro inválido                                   | P1  | `400` nomeando campo; foco certo                      |
| CAM-068 | Sem endereço salvo: estado vazio com ação de adicionar; checkout sem pré-preenchimento não trava                       | P2  | Checkout abre editável mesmo se busca do salvo falhar |
| CAM-069 | Endereço de outro usuário invisível; sem sessão `401` em tudo da conta                                                 | P0  | Troca de conta; matriz sem cookie                     |
| CAM-070 | Troca de usuário em outra aba limpa rascunho/formulário/confirmação                                                    | P0  | Nada do usuário anterior na tela do novo              |
| CAM-071 | Erro de API ao salvar perfil/endereço mantém o digitado e avisa                                                        | P2  | Valor preservado; erro nomeado; retry funciona        |
| CAM-072 | Excluir endereço não altera pedidos antigos                                                                            | P1  | Snapshot do pedido intacto                            |

### 3.7 Autenticação, sessão e segurança

| ID      | Cenário                                                                                    | Pri | Oráculo                                                        |
| ------- | ------------------------------------------------------------------------------------------ | --- | -------------------------------------------------------------- |
| CAM-073 | Cadastro feliz já loga; header saúda pelo primeiro nome                                    | P0  | `201` + cookie; header com nome/avatar de iniciais             |
| CAM-074 | Cadastro inválido por campo (nome/e-mail/senha curta)                                      | P1  | `400` nomeando campo; erro junto ao campo na tela              |
| CAM-075 | E-mail duplicado com caixa/espaços diferentes                                              | P1  | `409`; erro no campo e-mail                                    |
| CAM-076 | Mass-assignment: `role:admin` no cadastro/login/perfil                                     | P0  | `400`; papel continua `customer`; admin continua `403`         |
| CAM-077 | Login errado × e-mail desconhecido indistinguíveis                                         | P0  | Mesmo status/código/mensagem                                   |
| CAM-078 | Lockout: 5 falhas → `429` + Retry-After, senha certa também barrada; sucesso zera contador | P0  | Sequência 401×5 → 429; 4 falhas + sucesso + 4 falhas não trava |
| CAM-079 | Rajada paralela de senhas erradas não fura o lockout                                       | P0  | No máximo 5× `401`, resto `429`                                |
| CAM-080 | "Esqueci a senha" igual para e-mail conhecido/desconhecido                                 | P0  | Mesmo status/mensagem; tela não promete e-mail enviado         |
| CAM-081 | Reset: token uso único, reusar falha, sessões e senha antiga morrem                        | P0  | Reuso `400`; cookie antigo `401`; senha nova entra             |
| CAM-082 | Cookie: httpOnly/SameSite/Path; remember = Max-Age 30d; sem remember = sessão              | P0  | Atributos do `Set-Cookie`                                      |
| CAM-083 | Logout invalida no servidor; reusar cookie; logout repetido                                | P0  | `me` com cookie velho `401`; logout `204` sempre               |
| CAM-084 | Cookie forjado/adulterado e sessão de usuário excluído                                     | P0  | `401` genérico, sem vazar motivo                               |
| CAM-085 | Matriz de autorização visitante/cliente/admin nas rotas privadas                           | P0  | `401`/`403`/`200` conforme papel, sem dado no erro             |
| CAM-086 | CORS/CSRF: origem estranha sem credenciais; POST cross-origin recusado                     | P1  | Sem ACAO para origem má; `403 FORBIDDEN_ORIGIN`                |
| CAM-087 | Nome/produto com HTML/JS renderiza como texto (XSS armazenado)                             | P0  | Tela mostra o texto escapado; nenhum script executa            |
| CAM-088 | Redirect pós-login seguro: interno volta, externo é barrado                                | P1  | `redirect=https://evil...` não sai da loja                     |

### 3.8 Admin

| ID      | Cenário                                                                                                                            | Pri | Oráculo                                                  |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------- | --- | -------------------------------------------------------- |
| CAM-089 | Admin cria produto bilíngue → aparece no catálogo/página/busca na hora                                                             | P1  | Rotas públicas refletem sem restart                      |
| CAM-090 | Slug duplicado (criar e editar para slug existente)                                                                                | P1  | `409 SLUG_ALREADY_EXISTS` no campo slug                  |
| CAM-091 | Validações: preço 0/negativo, estoque negativo/fracionário, avaliação fora de 0–5, categoria inválida, nome vazio, slug malformado | P1  | `400` nomeando cada campo; nada criado                   |
| CAM-092 | Fronteiras válidas: preço 1 centavo, estoque 0, avaliação 0 e 5                                                                    | P2  | `201` e exibição coerente (esgotado, etc.)               |
| CAM-093 | Editar preço/estoque reflete em carrinho aberto e checkout                                                                         | P0  | Linha/total/disponibilidade novos; pedido antigo intacto |
| CAM-094 | Excluir produto em carrinhos → indisponível, fora do subtotal, checkout bloqueado                                                  | P0  | `availability: not-found`; `409` no checkout             |
| CAM-095 | Excluir/PATCH inexistente; PATCH vazio                                                                                             | P2  | `404` / `400`, sem fingir sucesso                        |
| CAM-096 | Cliente/visitante no admin (tela e API)                                                                                            | P0  | `403`/`401`; tela não expõe formulário/dados             |
| CAM-097 | Campo extra no CRUD (ex.: `currency`) é recusado                                                                                   | P2  | `400` nomeando campo                                     |
| CAM-098 | Admin compra como cliente sem quebrar papel nem pedidos                                                                            | P2  | Pedido criado; acesso admin continua                     |
| CAM-099 | Lista admin completa e ordenada, incluindo esgotados                                                                               | P2  | Todos os produtos, ordem estável                         |
| CAM-100 | Slug editado: URL antiga deixa de resolver, nova resolve                                                                           | P2  | Antiga `404`, nova `200`                                 |

### 3.9 i18n, tema, acessibilidade e responsivo

| ID      | Cenário                                                                                                 | Pri | Oráculo                                                        |
| ------- | ------------------------------------------------------------------------------------------------------- | --- | -------------------------------------------------------------- |
| CAM-101 | Trocar EN↔PT-BR em todas as telas, inclusive erros e anúncios                                           | P1  | Nenhum texto no idioma errado nem chave crua; `lang` acompanha |
| CAM-102 | Preferência de idioma/tema persiste e não exige conta                                                   | P2  | Reload mantém; visitante consegue trocar                       |
| CAM-103 | Tema segue sistema na 1ª visita, sem flash; escolha manual vence                                        | P2  | `prefers-color-scheme` emulado; sem piscada de tema errado     |
| CAM-104 | Menu do usuário por teclado: setas com wrap, Home/End, Esc devolve foco, Tab/clique fora fecha          | P1  | Foco sempre visível e onde o padrão APG manda                  |
| CAM-105 | Formulários: erro em texto junto ao campo, foco no resumo/primeiro erro, links do resumo pulam ao campo | P1  | Teclado + atributos; nunca só cor                              |
| CAM-106 | Indisponível no carrinho: badge + frase + borda, associado à linha para leitor de tela                  | P1  | Texto nomeia estado e ação; não depende de cor                 |
| CAM-107 | Contraste AA nos dois temas, inclusive estados loading/desabilitado                                     | P2  | axe sem violação crítica; texto legível                        |
| CAM-108 | Celular (~360px): catálogo, carrinho, checkout e admin usáveis sem rolagem horizontal                   | P1  | Ações principais alcançáveis; nada cortado                     |
| CAM-109 | `data-testid` único por tela, listas com slug                                                           | P2  | Varredura DOM sem repetido                                     |
| CAM-110 | Preço/data formatados por idioma sem mudar valor                                                        | P2  | Tela = `priceCents`/data do payload formatados                 |
| CAM-111 | Badge do carrinho nomeado para leitor de tela ("Carrinho, 3 itens")                                     | P2  | Nome acessível com contagem certa                              |
| CAM-112 | Zoom 200% / fonte grande não quebra checkout                                                            | P2  | Sem sobreposição que impeça concluir                           |

### 3.10 Erros de rede e de API

| ID      | Cenário                                                                           | Pri | Oráculo                                                      |
| ------- | --------------------------------------------------------------------------------- | --- | ------------------------------------------------------------ |
| CAM-113 | API fora: catálogo/produto em demo rotulado com retry                             | P1  | Rótulo demo visível; retry com API de volta mostra dado real |
| CAM-114 | API respondendo 500: erro honesto, não demo disfarçado                            | P1  | Estado de erro nomeado com retry                             |
| CAM-115 | Auth com API fora: erro de conexão, nunca login simulado                          | P0  | Header continua visitante; erro claro                        |
| CAM-116 | Latência alta no catálogo/checkout: loading anunciado, sem duplo envio            | P1  | Um POST só; controles em estado pendente focável             |
| CAM-117 | Contrato de erro estável e status certos em todos os negativos                    | P1  | `{error:{code,message}}`; nenhum 500 por entrada inválida    |
| CAM-118 | Corpo malformado / content-type errado / método errado                            | P2  | `400`/`404` controlados, formato estável                     |
| CAM-119 | Resposta vazia/500 ao salvar perfil/endereço/admin mantém o digitado              | P2  | Formulário preservado; erro nomeado                          |
| CAM-120 | Recarregar no meio do checkout não perde carrinho nem cria pedido                 | P1  | Carrinho intacto; nenhum pedido novo                         |
| CAM-121 | Voltar do navegador após logout não reabre área autenticada utilizável            | P1  | Tela pede login; dado privado não aparece                    |
| CAM-122 | Sessão expira no meio da compra: checkout pede login e retoma sem perder carrinho | P1  | Retorno ao checkout; carrinho da conta preservado            |

---

## 4. Minha matriz: o que pego no Cypress, o que deixo para Playwright/API/manual

Critério: **não duplicar tudo por duplicar**. Cypress e Playwright cobrem as mesmas jornadas principais
(proposta do portfólio de comparar as duas abordagens), mas cada suíte tem um centro de gravidade, e a
matriz fina de validação mora na API pura — onde é rápida, precisa e não flaka.

### 4.1 Cypress (minha suíte) — jornada do usuário + rede capturada

- **Jornadas ponta a ponta pela tela** (P0/P1 de UI): visitante busca/filtra/abre produto/adiciona;
  merge no login; checkout feliz e recusas principais (frete na fronteira, cartão vencido, indisponível);
  pedidos; perfil/endereço; admin CRUD refletindo na loja; troca de idioma/tema.
- **`cy.intercept` como oráculo de rede em todo fluxo**: método, payload (ex.: PAN nunca sai — CAM-044),
  status e resposta conferidos junto com a tela; consistência tela × API × pedido no mesmo teste.
- **Simulação de rede**: API fora (demo rotulado × erro honesto), 500, latência, resposta vazia —
  estados que só existem no front (CAM-113 a CAM-116, CAM-119).
- **Arrange via `cy.request`**: seed de usuário/produto, login sem tela, purge por ID — teste de UI
  testa UI, não o caminho até ela.
- **Acessibilidade verificável no DOM**: foco, aria-live, nomes acessíveis, testid único (CAM-104 a
  CAM-107, CAM-109, CAM-111), com axe nas telas principais.
- Por quê Cypress aqui: interceptação de rede de primeira classe, time-travel para depurar, e é a
  ferramenta que o Matheus domina no trabalho — a suíte precisa ser defensável em entrevista por ele.

### 4.2 Playwright (Thiago) — onde ele é estruturalmente melhor

- **Múltiplos contextos/abas de verdade**: troca de usuário em outra aba (CAM-070), dois compradores
  disputando a última unidade com duas sessões reais (CAM-051 pela UI), logout × botão voltar (CAM-121).
- **Matriz de navegadores/dispositivos**: responsivo real (CAM-108, CAM-112), WebKit/Firefox, emulação
  de `prefers-color-scheme`/reduced-motion (CAM-103).
- **Paralelismo nativo com isolamento por worker** e trace para falha — comparar com o modelo do Cypress
  é justamente o valor do portfólio.
- As mesmas jornadas P0 de compra/auth, escritas do jeito idiomático dele (fixtures, TS) — duplicação
  **intencional e limitada** às jornadas principais, não à matriz inteira.

### 4.3 API puro (dentro das duas suítes, via request — sem tela)

- Matrizes finas de validação: query do catálogo (CAM-005/006/009/010), quantidades (CAM-029), endereço/
  país/CEP (CAM-042), CRUD admin (CAM-091/092/097), campos extras/tamper (CAM-035/076).
- Segurança e concorrência que a tela não prova: lockout e rajada (CAM-078/079), enumeração (CAM-077/080),
  matriz de autorização (CAM-085), CORS (CAM-086), idempotência e double-submit (CAM-046 a CAM-050),
  adds paralelos (CAM-036), isolamento entre usuários (CAM-034/057/069).
- Consistência numérica: subtotal/frete/total/snapshot recalculados do payload (CAM-026/041/056/058).
- Por quê: milissegundos por caso, sem flake de renderização, e o oráculo (status/payload) é exato.

### 4.4 Manual (não automatizar, ou só amostrar)

- Leitor de tela real (NVDA/VoiceOver) nas jornadas de compra e erro — automação confere atributo,
  não experiência.
- Julgamento visual dos temas claro/escuro e do responsivo; qualidade dos textos EN/PT.
- Exploratório livre a cada feature nova (foi assim que saíram os achados da seção 6).
- Expiração real de sessão/token (7/30 dias, 1h) — automatizar só com relógio controlado, se existir;
  não esperar tempo real nem fingir.

---

## 5. Estratégia de dados (padrão do Matheus: independente, seed/purge por ID, paralelo sem colisão)

### 5.1 Base — dados únicos por teste + purge por ID (sem depender de namespace)

1. **Cada teste cria o que usa, com identidade única**: usuário com e-mail único por execução
   (`cy-<spec>-<teste>-<sufixo>@example.test`), produto próprio via admin/API de teste com slug único
   quando o cenário mexe em preço/estoque (nunca disputar o estoque do seed compartilhado).
2. **Seed por requisição, não pela tela**: `POST /api/test/users` (inclusive admin), criação de produto,
   `cy.request` para montar carrinho/pedido quando o arrange não é o objeto do teste.
3. **Purge por ID no `afterEach`, mesmo se o teste falhar**: `DELETE /api/test/users/:id` (leva sessões,
   carrinho, pedidos e endereço junto) e `DELETE /api/test/products/:id` / `DELETE /api/test/orders/:id`
   — só apaga o que o próprio teste criou, nunca o vizinho. Purge é idempotente (204 repetido), então
   retry de limpeza é seguro.
4. **Nada de reset global em suíte paralela**: `seed/reset/purge` de namespace inteiro só em teste
   serializado e dono do namespace; em paralelo, reset é a receita clássica de flake por colisão.
5. **Cenário de catálogo controlado** (vazio, esgotado) só via seed em namespace próprio do teste —
   ou produto próprio com estoque 0, que resolve a maioria sem tocar no catálogo dos outros.
6. **Captura/validação de endpoints**: todo fluxo de UI com `cy.intercept` nomeado, assert de método/
   payload/status; login de arrange por request guardando cookie, sem passar pela tela.
7. **Erro/latência/vazio simulados no intercept** (status, delay, corpo vazio), nunca derrubando a API
   compartilhada dos outros workers.
8. **Sem espera fixa, sem ordem entre testes, sem dado de relógio real**: validade de cartão sempre
   relativa ao mês corrente calculado no teste; fronteiras (frete, estoque) com valores exatos criados
   pelo próprio teste (produto de 7499/7500 centavos), não com o seed que pode mudar.

### 5.2 O isolamento, honestamente: namespace/header é camada extra, não a base

A API já documenta isolamento por header `x-test-run-id` (namespace por worker). Minha proposta — **para
o Matheus aprovar, não está aprovada**:

- **Base continua sendo dado único + purge por ID** (5.1). É o padrão da empresa dele, funciona em
  qualquer sistema (inclusive onde não existe header de teste) e é o que ele defende em entrevista.
- **Namespace por worker/spec como camada extra no CI paralelo**, para o que dado único não resolve:
  catálogo seed compartilhado (estoque/preço dos 24 produtos), sequência de número de pedido e
  cenários `empty`/`out-of-stock`. Um namespace por worker, injetado em **todas** as requisições do
  teste (UI via intercept + requests de arrange), com reset só na largada do worker.
- **Risco de mascarar comportamento real — e como não cair nele:**
  - Namespace separa o mundo: teste de vazamento entre usuários, disputa de última unidade e sequência
    de pedidos **precisam compartilhar o mesmo namespace** de propósito (dois usuários/produtos únicos
    dentro dele), senão o isolamento esconde justamente o bug que o teste caça.
  - Header só existe com API de teste ligada e é ignorado em produção (documentado): nenhum teste pode
    **depender** dele para o comportamento do produto ser correto — só para não colidir com o vizinho.
  - Se um teste só passa com namespace próprio e falha no mundo compartilhado com dados únicos, isso é
    achado de isolamento do produto, não motivo para apertar o namespace.
- Alternativa rejeitada: namespace por teste para tudo. Isola demais (esconde vazamento/concorrência),
  multiplica estado e vira muleta que não existe no mercado.

---

## 6. Achados exploratórios reais (rodando a loja como usuária/cliente de API)

Método: subi API+web locais, explorei em namespaces descartáveis (`cam-explore-*`, `cam-probe*`) com
requisições reais — catálogo, auth, carrinho, checkout, pedidos, conta, admin, concorrência e protocolo.
Processos encerrados ao terminar. **Nenhum achado abaixo é de tela** (não renderizei UI nesta rodada);
são todos de comportamento observável de API/rede, com evidência.

### 6.1 Conforme ao mercado (explorei e estava certo — evidência resumida)

- **Catálogo/busca**: "luminaria" e "ÓCULOS" acham os produtos certos; AND multi-termo; faixa de preço
  inclusiva (12999–12999 → 1 produto); invertida/negativa/categoria/sort inválidos, parâmetro repetido,
  desconhecido e `pageSize` 0/51 → `400 INVALID_QUERY` nomeando o campo; página 999 → vazia com meta
  honesto (`total: 24, totalPages: 2`); ordenação determinística entre chamadas; paginação sem repetir.
- **Auth**: cadastro normaliza e-mail (trim/caixa) e duplicado com caixa diferente → `409`; `role:"admin"`
  no cadastro → `400` (sem escalação); login errado × e-mail desconhecido idênticos (`401
INVALID_CREDENTIALS`); lockout 5× `401` → `429` + `Retry-After: 900`, senha certa barrada, e-mail
  desconhecido idem; rajada paralela de 10 → exatamente 5× `401` + 5× `429`; sucesso zera o contador;
  forgot idêntico para conhecido/desconhecido; reset de uso único, mata sessões e senha antiga; cookie
  `HttpOnly; SameSite=Lax; Path=/`, remember com `Max-Age=2592000`, sem remember sem Max-Age; logout
  invalida no servidor (cookie reusado → `401`) e é idempotente.
- **Carrinho**: sem sessão `401`; quantidade 0/-1/1.5 → `400`; teto de estoque no add; `PUT` acima do
  estoque → `409 INSUFFICIENT_STOCK`, baixar de linha acima do estoque → `200`; merge soma duplicado,
  mantém desconhecido como `not-found` fora do subtotal e capa no estoque; produto excluído vira
  `availability:"not-found"`, `lineTotalCents:0`, checkout → `409 CART_HAS_UNAVAILABLE`; estoque
  encolhido abaixo da linha → `insufficient-stock` fora do subtotal; preço no carrinho acompanha
  mudança do admin; 10 adds paralelos → quantidade 10 (sem lost update); tamper de preço → `400`.
- **Checkout/pedidos**: vazio → `409 EMPTY_CART`; fronteira do frete exata (7499 → frete 799, total
  8298; 7500 → frete 0); país inválido, CEP inválido, US sem estado, cartão vencido (`CARD_EXPIRED`),
  last4 com letras, PAN completo → `400` nomeando campo, carrinho intacto; validade no mês corrente
  aprova; idempotência: retry mesma chave → `200` mesmo pedido, estoque baixa uma vez; chave de outro
  usuário não colide; falha de validação não queima a chave; double-submit paralelo sem chave → um
  `201` + um `409`; disputa da última unidade → um `201`, um `409`, estoque final 0; pedido alheio e
  inexistente → mesmo `404`; snapshot imune a mudança de preço posterior; tamper de total → `400`.
- **Conta/endereço**: nome com trim e teto 100; trocar e-mail via PATCH → `400`; endereço PT sem estado
  aceito, país inválido → `400`; endereço do outro usuário invisível; excluir 2× → `204`; sem sessão `401`.
- **Admin**: visitante `401`, cliente `403`; slug duplicado → `409`; preço 0/negativo, estoque
  negativo/fracionário, avaliação 6, slug malformado, categoria inválida, campo extra → `400` nomeando
  campo; fronteiras válidas (1 centavo, estoque 0, avaliação 0 e 5) → `201`; PATCH vazio `400`,
  inexistente `404`; excluir inexistente `404`; mudança reflete na hora nas rotas públicas.
- **Protocolo/segurança**: origem estranha sem `Access-Control-Allow-Origin`, preflight só para origem
  permitida, POST cross-origin → `403 FORBIDDEN_ORIGIN`; busca com injeção/XSS → lista vazia controlada;
  JSON malformado → `400` no formato padrão; rota desconhecida → `404` padrão; namespace de teste
  inválido → `400` explicando o formato; purge de usuário/produto idempotente e derruba a sessão;
  seeds `empty`/`out-of-stock` coerentes; rotas web (`/`, `/catalog`, `/cart`, `/checkout`, `/login`,
  `/account`, `/orders`, `/admin`, produto, rota inexistente) servidas pela SPA.

### 6.2 Divergências e decisões para o Matheus (achados candidatos)

| ID         | Achado (passos → esperado de mercado × obtido)                                                                                                                                                                                                                                                                                                                                                              | Sev.        | Evidência                                                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| ACH-CAM-01 | **Idempotência com payload diferente devolve o pedido original em silêncio.** Comprar com chave K → repetir K mudando a cidade. Mercado (ex.: Stripe): mesma chave + parâmetros diferentes = erro explícito, para o cliente não achar que a segunda versão valeu. Obtido: `200` com o pedido original, sem nenhum sinal da divergência.                                                                     | Média-baixa | Retry com `city:"Dallas"` → `200`, mesmo `id`/`orderNumber`, endereço antigo                                                                  |
| ACH-CAM-02 | **Checkout aceita e-mail de contato diferente do da sessão.** Logado como um usuário, fechar pedido com `email` de terceiro. README diz que no checkout o e-mail vem sempre da sessão; a API aceita qualquer e-mail válido e grava no pedido — confirmação/recibo iria para terceiro e o pedido "parece" de outra pessoa. Pode ser decisão (presente), mas precisa ser decisão consciente e documentada.    | Baixa       | Pedido criado com `shippingAddress.email` ≠ e-mail da conta, `201`                                                                            |
| ACH-CAM-03 | **Restore confia no cliente sem prova de remoção.** `POST /api/cart/items/:id/restore` cria linha nunca removida, acima do estoque e até de produto inexistente. Está documentado no README com justificativa (só afeta o próprio carrinho, indisponível nunca é cobrado) — concordo que o risco é baixo, mas registro para o Matheus confirmar que é aceito, porque um revisor de portfólio vai perguntar. | Baixa       | Restore qty 5 sem remoção prévia → `200` linha criada; qty 50 > estoque 31 → linha `insufficient-stock`; produto fantasma → linha `not-found` |
| ACH-CAM-04 | **Add acima do estoque capa em silêncio.** Adicionar 99 de produto com estoque 24 → `200` com quantidade 24; já no teto, adicionar mais → `200` sem mudar nada. A quantidade final na resposta permite perceber, mas não há sinal explícito (a tela precisa comparar pedido × obtido para avisar "só temos 24"). Mercado costuma sinalizar o teto.                                                          | Baixa       | Add qty 25/50/99 (estoque 24) → `200`, `quantity:24`; add +1 no teto → `200` inalterado                                                       |
| ACH-CAM-05 | **DELETE/logout com corpo vazio e `content-type: application/json` quebram.** Cliente que manda o header JSON por padrão (padrão comum em fetch/axios) recebe `400 BAD_REQUEST` genérico ao remover item/endereço/produto ou deslogar — e a resposta nem ecoa o `x-test-run-id`. Sem o header, funciona. Robustez de cliente real e de suíte de teste.                                                      | Baixa       | `DELETE /api/cart/items/:id` + header JSON sem corpo → `400`; sem header → `200`. Idem `POST /api/auth/logout`                                |
| ACH-CAM-06 | **Respostas autenticadas sem `Cache-Control` (e API sem headers de segurança).** `GET /api/auth/me` e `/api/orders` não mandam `Cache-Control: no-store` nem `X-Content-Type-Options` etc. Em produção atrás de proxy/cache compartilhado, dado de conta/pedido não deveria ser cacheável por padrão.                                                                                                       | Baixa       | Headers de `me`/`orders`: só `vary: Origin` e content-type; nenhum cache/security header                                                      |
| ACH-CAM-07 | **Sem rate-limit em forgot/register.** 20 pedidos de reset e 10 cadastros seguidos, todos aceitos. Login tem lockout exemplar; forgot sem limite vira spam de token/e-mail (quando houver entrega) e register em massa polui a base. Para demo local é aceitável; para "padrão de mercado" no portfólio, vale decisão registrada.                                                                           | Baixa       | Forgot ×20 → 20× `200`; register ×10 → 10× `201`                                                                                              |
| ACH-CAM-08 | **Contrato público incompleto em três pontos que só descobri explorando:** (a) `shippingAddress` exige `email` — a tabela da Orders API não lista os campos do endereço; (b) quantidade máxima é 99 (100 → `400`), limite não documentado; (c) formato da `Idempotency-Key` (espaço/caractere inválido → `400 INVALID_IDEMPOTENCY_KEY`) não documentado. Quem consome a API pelo README tropeça nos três.   | Baixa       | Checkout sem `email` → `400` nomeando `email`; qty 100 → `400 quantity`; chave com espaços → `400 INVALID_IDEMPOTENCY_KEY`                    |

Nenhum achado de severidade alta: dinheiro, estoque, autenticação e isolamento entre usuários se
comportaram conforme o mercado em tudo que sondei, incluindo concorrência. Os candidatos acima são de
contrato, sinalização e robustez — exatamente o tipo de coisa que a suíte deve travar com teste **depois**
que o Matheus decidir o esperado de cada um (eu não adapto cenário ao obtido sem essa decisão).

---

_Próximo passo (aguardando aprovação do Matheus): transformar os P0/P1 de UI + API em suíte Cypress (JS)
com page objects enxutos, intercept como oráculo e arrange/purge por requisição — e decidir os
ACH-CAM-01 a 08 e a proposta de namespace da seção 5.2 antes de escrever o primeiro teste._
