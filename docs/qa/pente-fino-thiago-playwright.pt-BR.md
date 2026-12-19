# Pente fino caixa-preta — Thiago Santos (QA Playwright)

> Etapa de análise, **sem automação ainda**. Produzido em 2026-12-18 por ordem do Matheus:
> caixa-preta de verdade. Não li código-fonte da aplicação (`apps/storefront/src`,
> `apps/api/src`), nem testes unitários/de integração existentes, para decidir o que testar.
> Referências usadas: conhecimento de mercado de e-commerce, `README.md`/`README.pt-BR.md`
> (documentação pública/contrato) e exploração real da loja e da API rodando localmente
> como usuário e como cliente de API (seção 6). Onde o comportamento observado diverge da
> regra de mercado, registrei como **achado para o Matheus decidir** — não afrouxei nenhuma
> expectativa para caber no comportamento atual.

## Como ler este documento

- **Prioridade por risco**: `P0` = dinheiro, estoque, pedido, conta, segurança ou jornada
  principal quebrada; `P1` = regra importante com impacto real no cliente ou regressão
  provável; `P2` = borda, consistência, robustez ou experiência secundária.
- **Oráculo observável**: como saber que passou sem olhar código — texto/estado na tela,
  status HTTP, payload, header, persistência ao recarregar, trocar de conta ou reler via API.
- IDs `THI-001...` são estáveis para o Matheus aprovar, cortar ou repriorizar item a item.
  Nenhum cenário aqui está aprovado para automatizar até ele bater o martelo.

---

## 1. Mapa de jornadas ponta a ponta

### 1.1 Visitante (sem conta)

| #   | Jornada                        | Passos ponta a ponta                                                                                                           | Onde pode quebrar (risco)                                                                     |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| V1  | Descobrir produto              | Home (destaques) → catálogo → busca/filtro/ordenação/paginação → página do produto                                             | Busca sem acento, URL compartilhável, preço/estoque da tela ≠ API, estado vazio/erro          |
| V2  | Comprar sem conta até o limite | Produto → adicionar (quantidade) → carrinho visitante persiste → checkout exige login → volta ao checkout com carrinho fundido | Perda do carrinho no login, merge duplicando ou passando do estoque, redirect inseguro        |
| V3  | Carrinho de visitante          | Adicionar/remover/desfazer, alterar quantidade, item esgota ou some do catálogo enquanto está no carrinho                      | Item indisponível cobrado ou sumindo em silêncio, subtotal errado, badge ≠ linhas             |
| V4  | Criar conta                    | Cadastro → já entra logado → header reflete sessão → carrinho de visitante funde                                               | E-mail duplicado, auto-promoção a admin, sessão não persistir, vazamento p/ próximo visitante |
| V5  | Entrar / recuperar senha       | Login (com/sem "lembrar de mim"), esqueci a senha → token → redefinir → sessões antigas caem                                   | Enumeração de e-mail, lockout furável, token reutilizável, sessão antiga viva                 |
| V6  | Preferências sem conta         | Tema claro/escuro e idioma EN/PT-BR no header, persistem ao recarregar                                                         | Flash de tema, preferência exigindo conta, texto misturado entre idiomas                      |
| V7  | Cair em rota errada            | URL inexistente, produto inexistente, link velho de produto excluído                                                           | Tela branca, erro genérico sem saída, demo mascarando 404 real                                |

### 1.2 Cliente (logado)

| #   | Jornada                                  | Passos ponta a ponta                                                                                         | Onde pode quebrar (risco)                                                                                       |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| C1  | Compra completa feliz                    | Catálogo → produto → carrinho → checkout (endereço + cartão simulado) → confirmação → Meus pedidos → detalhe | Total/frete errados, estoque não baixar ou baixar 2×, pedido duplicado, snapshot mudar depois                   |
| C2  | Compra com frete grátis / pago           | Subtotal abaixo, igual e acima de US$ 75                                                                     | Fronteira de 1 centavo, frete calculado sobre total em vez de subtotal                                          |
| C3  | Checkout com problema                    | Cartão vencido/inválido, endereço inválido, item esgotou no meio, rede cai no envio e retenta                | Cobrança/pedido duplicado na retentativa, erro sem foco/campo, carrinho limpo sem pedido                        |
| C4  | Dois clientes, última unidade            | Ambos com a última unidade no carrinho → ambos confirmam (quase) juntos                                      | Oversell, estoque negativo, os dois pedidos confirmados                                                         |
| C5  | Acompanhar pedidos                       | Lista (mais recente primeiro) → detalhe; tentar abrir pedido de outro cliente                                | Vazamento entre usuários, número interno exposto, ordem/status/total divergentes                                |
| C6  | Minha conta                              | Editar nome, ver e-mail/membro desde, salvar/editar/excluir endereço, checkout pré-preenchido                | Endereço salvo reescrever pedido antigo, checkout gravar de volta, troca de usuário em outra aba vazar rascunho |
| C7  | Sessão                                   | Recarregar, fechar/abrir navegador (com/sem lembrar), sair, outro visitante usa o mesmo navegador            | Carrinho/conta do anterior vazando, logout que não invalida no servidor                                         |
| C8  | Preço/estoque mudam com item no carrinho | Admin muda preço, zera estoque ou exclui produto com item em carrinhos                                       | Cliente cobrado pelo preço velho sem aviso, ou item some/cobra indisponível                                     |

### 1.3 Admin

| #   | Jornada             | Passos ponta a ponta                                                                          | Onde pode quebrar (risco)                                                                              |
| --- | ------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| A1  | Gerenciar catálogo  | Login admin → listar → criar produto bilíngue → aparece no catálogo/produto/carrinho/checkout | Produto criado não aparece, aparece com preço/estoque errados, slug duplicado                          |
| A2  | Editar produto vivo | Mudar preço/estoque/nome/slug com carrinhos e pedidos existentes                              | Pedido antigo muda (snapshot), carrinho cobra preço velho, slug novo quebra link antigo sem tratamento |
| A3  | Excluir produto     | Excluir com item em carrinho de cliente → linha vira indisponível, checkout bloqueia          | Cliente compra produto excluído, linha some em silêncio                                                |
| A4  | Barreiras de papel  | Visitante e cliente tentam `/admin` e API admin; cadastro público tentando virar admin        | 401/403 trocados, auto-promoção, tela admin vazando dados antes do erro                                |

### 1.4 Jornadas transversais (todas as personas)

- **Rede/API fora do ar ou lenta**: catálogo/produto caem para demo **rotulada** só quando a
  API está inalcançável; erro HTTP mostra erro honesto com retry; auth **nunca** simula login.
- **Idioma e tema em qualquer tela**: trocar EN↔PT-BR e claro↔escuro sem perder estado
  (filtros, carrinho, formulário), sem texto no idioma errado e sem perder contraste/foco.
- **Teclado e leitor de tela**: navegar, abrir menu do usuário, paginar, corrigir formulário
  e concluir compra só com teclado, com foco visível e anúncios `aria-live` corretos.
- **Tela pequena**: catálogo, produto, carrinho, checkout e admin utilizáveis em viewport
  mobile, sem rolagem horizontal nem ação escondida.

---

## 2. Regras de mercado por domínio (esperado × oráculo observável)

### 2.1 Catálogo, busca e filtros

| Regra de mercado                                                                                                                                           | Oráculo observável                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Busca encontra por nome nos dois idiomas, sem acento e sem diferenciar caixa ("luminaria", "óculos", "áudio")                                              | Tela e `GET /api/products?search=` retornam o produto esperado; contagem anunciada bate com itens exibidos |
| Busca com vários termos exige todos (AND), não qualquer um                                                                                                 | Termos de produtos diferentes → 0 resultados com estado vazio claro, sem erro                              |
| Filtros combinam (categoria + faixa de preço + busca) e limpar filtros volta ao catálogo cheio                                                             | URL, contagem e itens mudam juntos; limpar zera query e restaura total                                     |
| Faixa de preço é inclusiva nas duas pontas; faixa invertida é erro de validação, não resultado vazio silencioso                                            | Produto exatamente no limite aparece; `min>max` → `400` nomeando o campo                                   |
| Ordenações são determinísticas e estáveis entre páginas (preço, nome por idioma, avaliação, relevância)                                                    | Mesma consulta repetida e paginada não repete nem pula item; ordem da tela = ordem da API                  |
| Paginação honesta: página além do fim é vazia com metadados certos, nunca volta à página 1 disfarçada                                                      | `meta.page/total/totalPages` coerentes; tela mostra vazio ou corrige com aviso explícito                   |
| Estado do catálogo vive na URL e é compartilhável/recarregável                                                                                             | Copiar URL, abrir em outra aba/contexto → mesmos filtros, página e resultados                              |
| Query inválida (parâmetro desconhecido, repetido, categoria/ordenação/idioma inválidos, número fracionário/científico) é `400`, nunca ignorada em silêncio | Status + `{error:{code,message}}` nomeando o campo quando seguro                                           |
| Catálogo vazio, carregando e erro são estados distintos, com retry no erro                                                                                 | Texto/estado na tela + requisição observável; retry refaz a chamada                                        |
| API inalcançável ≠ API com erro: demo rotulada só no primeiro caso                                                                                         | Com rede cortada: selo de demonstração visível; com `500`: erro honesto, sem produtos demo                 |

### 2.2 Produto e estoque

| Regra de mercado                                                                                                                                  | Oráculo observável                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Página do produto mostra nome/descrição no idioma ativo, preço, avaliação e estoque exato (em estoque com quantidade, últimas unidades, esgotado) | Tela × `GET /api/products/:idOrSlug` campo a campo, nos dois idiomas            |
| Esgotado não é comprável: controles desabilitados com explicação em texto, não só cor                                                             | Botão/seletor desabilitados + texto de indisponível acessível                   |
| Seletor de quantidade respeita 1..estoque                                                                                                         | Não passa do estoque nem abaixo de 1; adicionar anuncia resultado (`aria-live`) |
| Produto inexistente/excluído é "não encontrado", não erro genérico nem demo                                                                       | `404` na API e estado de não encontrado na tela, com caminho de volta           |
| Breadcrumb e título da aba acompanham produto/categoria/idioma                                                                                    | Texto visível e `document.title`                                                |
| Estoque exibido é o atual: depois de uma compra, outra sessão vê a baixa                                                                          | Recarregar produto/catálogo e reler API após pedido confirmado                  |

### 2.3 Carrinho

| Regra de mercado                                                                                                                                | Oráculo observável                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Visitante enche carrinho sem conta e ele persiste ao recarregar                                                                                 | Linhas/quantidades iguais após reload; preço/estoque resolvidos atuais, não congelados                 |
| Adicionar soma, limitado ao estoque; nunca cria linha acima do estoque nem quantidade ≤0, fracionária ou absurda                                | `GET /api/cart`/tela: quantidade final, subtotal; entradas inválidas → `400`/`409`                     |
| Alterar quantidade: crescer acima do estoque é recusado; diminuir sempre funciona; 0 remove                                                     | Status/payload e linha na tela após cada operação                                                      |
| Remover tem desfazer que restaura a linha **exata** (inclusive indisponível, com a quantidade)                                                  | Linha volta idêntica; subtotal e badge voltam ao valor anterior                                        |
| Item esgotado/insuficiente/removido continua visível, fora do subtotal, com motivo em texto, e bloqueia checkout                                | Badge + frase por linha, aviso no resumo, checkout bloqueado; `availability`/`lineTotalCents:0` na API |
| Badge do header conta todas as unidades (inclusive indisponíveis) e bate com o resumo; só o subtotal exclui indisponíveis                       | Contagem do header × soma das linhas × `totalQuantity` da API                                          |
| Merge no login: visitante + conta somam com teto de estoque, indisponível fica marcado, preço atual, cópia local só some após merge com sucesso | Carrinho da conta após login × soma esperada; falha de rede no merge não perde o carrinho local        |
| Sair limpa a visão do visitante: próximo visitante não vê carrinho da conta                                                                     | Após logout, carrinho vazio; conta relogada recupera o carrinho dela                                   |
| Carrinho é só do dono: outro usuário não vê nem altera                                                                                          | Segunda conta: carrinho próprio vazio/independente; API escopada à sessão                              |
| Preço do carrinho é sempre o atual do catálogo (mudança do admin reflete)                                                                       | Mudar preço no admin → reler carrinho: novo preço e subtotal recalculado                               |

### 2.4 Checkout, pagamento e frete

| Regra de mercado                                                                                                                   | Oráculo observável                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Checkout exige identificação; visitante é mandado ao login e **volta** ao checkout                                                 | Redirect com retorno seguro (sem open redirect); carrinho fundido no caminho                   |
| Validação campo a campo (contato, endereço, cartão com Luhn, validade, CVC), erro junto ao campo, resumo de erros focado com links | Texto de erro por campo, foco no resumo/primeiro erro, submit inválido não cria pedido         |
| Número completo do cartão nunca sai do navegador; API só aceita método + últimos 4 + validade                                      | Tráfego capturado sem PAN; enviar `cardNumber` à API → `400`; pedido só guarda last4           |
| Cartão vencido é recusado; validade no mês corrente ainda vale; mês 13/ano absurdo são validação                                   | `400 CARD_EXPIRED` × `400 VALIDATION_ERROR`; pedido do mês corrente confirma                   |
| Frete: grátis com subtotal ≥ US$ 75,00; abaixo, US$ 7,99 fixos — fronteira exata de 1 centavo                                      | Pedidos de 7499/7500/7501 centavos: `shippingCents` 799/0/0 e total = subtotal + frete         |
| País fora dos suportados, código postal fora do formato e estado faltando onde é obrigatório são `400` nomeando o campo            | Status + campo no erro; estado dispensado onde não é exigido (ex.: PT)                         |
| Cliente não manipula preço/total/frete enviando campos extras                                                                      | Campos extras → `400` ou ignorados com total recalculado pelo servidor; nunca total do cliente |
| Confirmar é atômico: baixa estoque de todos os itens ou de nenhum, limpa carrinho, congela preços no pedido                        | Estoque antes/depois por item, carrinho vazio, pedido com snapshot                             |
| Retentativa (rede, clique duplo, refresh) não duplica pedido nem baixa estoque 2×                                                  | Mesma `Idempotency-Key`: um pedido, uma baixa; resposta da retentativa é o mesmo pedido        |
| Carrinho vazio ou com indisponível não fecha pedido, com motivo claro                                                              | `409 EMPTY_CART` / `409 CART_HAS_UNAVAILABLE`; nenhum pedido criado, estoque intacto           |
| Falha no envio preserva o que foi digitado e o carrinho, com erro focado                                                           | Formulário e carrinho intactos após erro simulado; retry possível                              |

### 2.5 Pedidos

| Regra de mercado                                                                                                                             | Oráculo observável                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Confirmação e detalhe mostram número amigável sequencial (`#1001`), status, data, itens, quantidades e total; id interno não aparece na tela | Tela × `GET /api/orders/:id`; número cresce a cada pedido novo                          |
| Lista é do mais recente para o mais antigo, só com pedidos do dono                                                                           | Ordem da lista × `createdAt`; segunda conta não vê pedidos da primeira                  |
| Pedido de outro usuário é indistinguível de inexistente                                                                                      | `404` (não `403`) ao abrir id alheio; tela de não encontrado                            |
| Snapshot é imutável: mudar preço/nome/endereço salvo depois não reescreve pedido antigo                                                      | Reler pedido após edições do admin e da conta: valores originais                        |
| Total do pedido = soma das linhas + frete, em centavos inteiros, sem erro de arredondamento                                                  | Recalcular do payload: `lineTotalCents`, `subtotalCents`, `shippingCents`, `totalCents` |

### 2.6 Conta e endereço salvo

| Regra de mercado                                                                                                                     | Oráculo observável                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Nome editável com a regra do cadastro (obrigatório após trim, máx. 100); salvar desabilitado sem mudança/inválido; cancelar restaura | Tela + `PATCH /api/account/profile`; header/menu refletem sem reload; sucesso anunciado   |
| E-mail e membro-desde são somente leitura, com explicação; tentar mudar e-mail/papel via API é recusado                              | Campos travados na tela; `PATCH` com `email`/`role` extras → `400`                        |
| Um endereço salvo por usuário: adicionar/editar/excluir (confirmação em 2 etapas), mesmas regras do checkout                         | `GET/PUT/DELETE /api/account/address`; exclusão repetida é idempotente (`204`)            |
| Checkout pré-preenche do endereço salvo (e-mail sempre da sessão), tudo editável, sem bloquear se a busca falhar                     | Formulário pré-preenchido; erro simulado na busca não trava o checkout                    |
| Editar no checkout não atualiza o salvo; fechar pedido não salva endereço sozinho                                                    | Reler endereço salvo após checkout/pedido: inalterado ou ainda inexistente                |
| Troca de usuário em outra aba não vaza rascunho/formulário/prefill do anterior                                                       | Duas abas/contextos: estado reseta por usuário, resultado em voo do anterior é descartado |
| Conta/endereço são só do dono                                                                                                        | Segunda conta: endereço `null`, perfil próprio; sem sessão → `401` em tudo da conta       |

### 2.7 Autenticação, sessão e segurança observável

| Regra de mercado                                                                                                                                                    | Oráculo observável                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Cadastro valida nome/e-mail/senha (mín. 8), normaliza e-mail (trim/caixa), duplicado é `409` no campo do e-mail, conta já entra logada                              | Status/payload, cookie de sessão, header logado; duplicado com caixa/espaços diferentes também `409` |
| Cadastro público **nunca** cria admin, nem mandando `role` no corpo                                                                                                 | `400` em campo extra ou usuário criado como `customer`; `/api/admin/*` continua `403`                |
| Login errado e e-mail inexistente são indistinguíveis (mesma mensagem/status)                                                                                       | `401` genérico idêntico nos dois casos                                                               |
| Lockout: 5 falhas consecutivas bloqueiam 15 min (`429` + `Retry-After`), inclusive com senha certa; sucesso antes do limite zera; e-mail inexistente bloqueia igual | Sequência de status; rajada paralela não fura o limite (no máx. cinco `401`)                         |
| "Esqueci a senha" responde igual exista ou não a conta                                                                                                              | Mesmo status e mesma mensagem; token só aparece fora da API pública (teste/e-mail)                   |
| Token de recuperação é de uso único, expira, o mais novo invalida o anterior e a troca derruba todas as sessões                                                     | Reuso → `400`; sessão antiga → `401` em `/api/auth/me`; senha velha não entra, nova entra            |
| Sessão: cookie `HttpOnly`, `SameSite=Lax`, `Path=/` (`Secure` em produção); sem lembrar = cookie de sessão, lembrar = 30 dias                                       | Header `Set-Cookie` nos dois modos; recarregar mantém, fechar navegador diferencia                   |
| Logout invalida no servidor, não só apaga cookie local                                                                                                              | Reusar cookie antigo após logout → `401`                                                             |
| Cookie falso/adulterado não autentica nada                                                                                                                          | `401` em conta, carrinho, pedidos e admin                                                            |
| Redirect pós-login é seguro: só caminho interno, nunca URL externa                                                                                                  | `redirect=https://evil...` cai em destino interno padrão                                             |
| Senha e token nunca aparecem em respostas; payloads de usuário não vazam hash                                                                                       | Inspecionar respostas de cadastro/login/me/reset                                                     |
| CORS só para origens permitidas, com credenciais; origem estranha não recebe `Access-Control-Allow-Origin`                                                          | Preflight e resposta simples com `Origin` permitido × estranho                                       |

### 2.8 Admin

| Regra de mercado                                                                                       | Oráculo observável                                                 |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Visitante `401`, cliente `403`, admin acessa — na tela e na API                                        | Status por persona; tela protegida sem vazar dados                 |
| CRUD completo bilíngue: criar/editar/excluir reflete na hora em catálogo, produto, carrinho e checkout | Reler cada superfície após a mudança                               |
| Slug é único e em formato de URL; conflito erra no campo do slug                                       | `409 SLUG_ALREADY_EXISTS`; slug com maiúscula/espaço/barra → `400` |
| Preço/estoque/avaliação têm limites sãos (sem negativo, sem fracionário em centavos, avaliação 0–5)    | `400` nomeando o campo; limites válidos extremos aceitos           |
| Excluir produto em carrinho marca linha indisponível e bloqueia checkout; excluir inexistente é `404`  | Carrinho do cliente, `409` no checkout, status do delete           |
| Edição parcial exige ao menos um campo; patch vazio é `400`                                            | Status/payload; produto inalterado                                 |
| Mudança de preço não reescreve pedido antigo, mas vale para carrinho/checkout novos                    | Snapshot do pedido × carrinho relido (ver 2.3/2.5)                 |

### 2.9 i18n, tema, acessibilidade e responsivo

| Regra de mercado                                                                                                   | Oráculo observável                                                                 |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| EN e PT-BR completos: nenhuma tela mistura idiomas nem mostra chave crua; nomes/descrições do produto acompanham   | Varredura de textos por tela nos dois idiomas; `lang` do documento correto         |
| Formato de moeda/data acompanha o idioma sem mudar o valor                                                         | Mesmo total em EN/PT-BR, só formatação muda                                        |
| Tema claro/escuro persiste, respeita `prefers-color-scheme` até haver escolha, sem flash na abertura               | Recarregar mantém; primeira visita segue o sistema; sem piscada de tema errado     |
| Menu do usuário segue padrão de menu acessível: setas com volta, Home/End, Esc devolve foco, Tab/clique fora fecha | Só teclado: foco e `aria-expanded`/papéis corretos em cada passo                   |
| Erro nunca é só cor: texto junto ao campo/linha, associado para tecnologia assistiva                               | Texto de erro/badges legíveis e associados (`aria-describedby`/live regions)       |
| Controles em loading continuam focáveis (`aria-disabled`), foco nunca cai para o `body`                            | Durante envio/busca, foco permanece no controle ou vai para resumo/alerta previsto |
| Contraste AA nos dois temas, inclusive conteúdo atualizando                                                        | Checagem axe nas telas principais + inspeção visual dos estados                    |
| Mobile: jornadas principais completáveis sem rolagem horizontal                                                    | Viewports estreitas: catálogo, produto, carrinho, checkout, conta, admin           |

### 2.10 Erros de rede e de API

| Regra de mercado                                                                                                | Oráculo observável                                                          |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Erro da API tem formato padrão `{error:{code,message}}` e status semanticamente certo (400/401/403/404/409/429) | Matriz de status por situação; nunca `500` para entrada inválida do cliente |
| JSON malformado, content-type errado e corpo gigante são recusados sem derrubar o servidor                      | `400`/`413` e requisição seguinte normal responde                           |
| Rota inexistente é `404` no formato padrão                                                                      | Status + corpo padrão                                                       |
| Rede lenta mostra carregando sem travar nem duplicar ação; resposta vazia mostra estado vazio, não quebra       | Simulação de latência/vazio: tela íntegra, ação única                       |
| Falha de rede no meio de ação crítica (merge, checkout, salvar endereço) não perde dados do usuário             | Estado local preservado e retry conclui sem duplicar efeito                 |

---

## 3. Cenários (ID, título, prioridade por risco, oráculo)

> Tipo: **F** feliz, **N** negativo, **B** borda, **C** concorrência/estoque,
> **I** idempotência, **S** segurança observável, **X** consistência front×back.

### 3.1 Catálogo, busca, filtros e produto

| ID      | Cenário                                                                                                               | Tipo | Prioridade | Oráculo                                                     |
| ------- | --------------------------------------------------------------------------------------------------------------------- | ---- | ---------- | ----------------------------------------------------------- |
| THI-001 | Visitante navega home → catálogo → produto e vê preço/estoque iguais na tela e na API                                 | F/X  | P0         | Texto da tela × payload de lista e detalhe                  |
| THI-002 | Busca sem acento encontra produto pelo nome PT e EN ("luminaria", "óculos", "headphones")                             | F    | P1         | Resultado contém o produto; contagem anunciada bate         |
| THI-003 | Busca com termos de produtos diferentes retorna vazio com estado claro                                                | N    | P1         | 0 itens, mensagem de vazio, sem erro                        |
| THI-004 | Categoria + faixa de preço + busca combinados; limpar filtros restaura tudo                                           | F    | P1         | URL, contagem e itens coerentes antes/depois                |
| THI-005 | Preço exatamente no limite mínimo e no máximo entra no resultado                                                      | B    | P1         | Produto do limite presente nos dois casos                   |
| THI-006 | Faixa de preço invertida é recusada com erro nomeando o campo                                                         | N    | P2         | `400 INVALID_QUERY`                                         |
| THI-007 | Cada ordenação (preço ↑↓, nome EN/PT, avaliação, relevância) é estável e paginar não repete/pula                      | F/X  | P1         | Sequência de slugs tela = API, sem duplicados entre páginas |
| THI-008 | URL de catálogo copiada abre idêntica em contexto novo (filtros, ordenação, página)                                   | F    | P1         | Mesmos itens/contagem nos dois contextos                    |
| THI-009 | Página além do fim: vazio honesto com metadados, sem voltar à página 1 disfarçada                                     | B    | P2         | `meta` coerente; tela não mostra itens da página 1          |
| THI-010 | Query inválida: parâmetro desconhecido, repetido, categoria/ordenação/idioma inválidos, número fracionário/científico | N    | P2         | `400` em todos, campo nomeado quando seguro                 |
| THI-011 | Produto esgotado: página marca indisponível e desabilita compra com texto                                             | N    | P0         | Controles desabilitados + texto; API `stock:0`              |
| THI-012 | Últimas unidades nomeiam a quantidade restante; seletor não passa do estoque                                          | B    | P1         | Texto com o número exato; quantidade máxima = estoque       |
| THI-013 | Produto inexistente/excluído mostra não-encontrado (não demo, não erro genérico)                                      | N    | P1         | `404` + estado na tela com volta ao catálogo                |
| THI-014 | API inalcançável: catálogo/produto mostram demo **rotulada** com retry                                                | N    | P1         | Selo de demonstração visível; retry refaz chamada           |
| THI-015 | API respondendo `500`: erro honesto com retry, **sem** produtos demo                                                  | N    | P0         | Estado de erro; nenhum item demo exibido                    |
| THI-016 | Resposta vazia/lenta do catálogo: carregando e vazio distintos, sem quebrar layout nem foco                           | N    | P2         | Estados na tela sob simulação de rede                       |

### 3.2 Carrinho

| ID      | Cenário                                                                                  | Tipo | Prioridade | Oráculo                                                    |
| ------- | ---------------------------------------------------------------------------------------- | ---- | ---------- | ---------------------------------------------------------- |
| THI-017 | Visitante adiciona, recarrega e o carrinho persiste com preço/estoque atuais             | F    | P0         | Linhas iguais após reload; subtotal recalculado            |
| THI-018 | Adicionar o mesmo produto soma quantidades numa linha só                                 | F    | P1         | Uma linha, quantidade somada, badge e subtotal batem       |
| THI-019 | Adicionar além do estoque nunca passa do estoque (e o cliente é avisado do teto)         | B    | P0         | Quantidade final = estoque; aviso observável na tela/API   |
| THI-020 | Quantidade 0, negativa, fracionária, texto ou absurda ao adicionar/alterar é recusada    | N    | P1         | `400`/`409`; carrinho inalterado                           |
| THI-021 | Alterar quantidade: crescer acima do estoque recusa; diminuir sempre funciona; 0 remove  | F/N  | P1         | Status por operação e linha resultante                     |
| THI-022 | Remover e desfazer restaura a linha exata, inclusive indisponível com quantidade         | F    | P1         | Linha, subtotal e badge idênticos ao pré-remoção           |
| THI-023 | Item esgota com produto no carrinho: linha visível, fora do subtotal, checkout bloqueado | N/X  | P0         | Badge/motivo por linha, subtotal sem ele, checkout barrado |
| THI-024 | Estoque cai abaixo da quantidade no carrinho ("só X em estoque")                         | N/B  | P0         | Estado insuficiente nomeando X; fora do subtotal           |
| THI-025 | Produto excluído pelo admin vira linha indisponível, nunca some nem é cobrado            | N/X  | P0         | Linha `not-found`, subtotal sem ela, checkout `409`        |
| THI-026 | Badge do header = soma de todas as unidades (com indisponíveis) = resumo                 | X    | P1         | Três contagens iguais em cenários com/sem indisponível     |
| THI-027 | Merge no login soma com teto de estoque e mantém indisponível marcado                    | F/B  | P0         | Carrinho da conta = soma esperada com teto                 |
| THI-028 | Falha de rede no merge não perde o carrinho de visitante                                 | N    | P1         | Cópia local intacta; retry conclui o merge                 |
| THI-029 | Logout não vaza carrinho da conta para o próximo visitante; relogar recupera             | S    | P0         | Carrinho vazio pós-logout; carrinho da conta ao voltar     |
| THI-030 | Carrinho de um usuário é invisível e imutável para outro                                 | S    | P0         | Segunda conta com carrinho próprio; API escopada           |
| THI-031 | Admin muda preço: carrinho aberto passa a cobrar o preço novo, com subtotal recalculado  | X    | P1         | Reler carrinho/tela após mudança                           |

### 3.3 Checkout, pagamento, frete e pedidos

| ID      | Cenário                                                                                           | Tipo | Prioridade | Oráculo                                                            |
| ------- | ------------------------------------------------------------------------------------------------- | ---- | ---------- | ------------------------------------------------------------------ |
| THI-032 | Compra completa feliz: confirmação, estoque baixa, carrinho limpa, pedido aparece em Meus pedidos | F/X  | P0         | Tela de confirmação, estoque antes/depois, lista e detalhe         |
| THI-033 | Frete nas fronteiras: subtotal 7499 → 799; 7500 → 0; 7501 → 0                                     | B    | P0         | `shippingCents` e total do pedido nos três casos                   |
| THI-034 | Visitante no checkout é mandado ao login e volta ao checkout com carrinho fundido                 | F    | P0         | Redirect de retorno interno; itens presentes ao voltar             |
| THI-035 | Formulário inválido: erro por campo, resumo focado com links, nenhum pedido criado                | N    | P1         | Foco, textos de erro, lista de pedidos vazia                       |
| THI-036 | Cartão que falha no Luhn, CVC inválido e validade inválida são barrados na tela                   | N    | P1         | Erro no campo; nenhuma chamada de pedido sai                       |
| THI-037 | Número completo do cartão nunca trafega; só last4 + validade chegam à API                         | S/X  | P0         | Tráfego capturado sem PAN; pedido guarda só last4                  |
| THI-038 | Enviar número completo ou campos de preço/total extras à API é recusado                           | S/N  | P0         | `400`; total nunca é o enviado pelo cliente                        |
| THI-039 | Cartão vencido recusa; validade no mês corrente confirma; mês 13/ano absurdo é validação          | B/N  | P1         | `CARD_EXPIRED` × sucesso × `VALIDATION_ERROR`                      |
| THI-040 | País não suportado, código postal fora do formato, estado faltando onde é obrigatório             | N    | P1         | `400` nomeando `country`/`postalCode`/`state`                      |
| THI-041 | Checkout com carrinho vazio e com item indisponível é recusado sem criar pedido                   | N    | P0         | `409 EMPTY_CART`/`CART_HAS_UNAVAILABLE`; estoque intacto           |
| THI-042 | Clique duplo / retentativa com a mesma chave: um pedido, uma baixa de estoque                     | I    | P0         | Um pedido na lista; estoque baixou uma vez; mesmo id retornado     |
| THI-043 | Rede cai após o servidor confirmar e o cliente retenta: mesmo pedido, sem duplicar                | I/N  | P0         | Retentativa retorna o pedido original (`200`), estoque único       |
| THI-044 | Reusar a mesma chave de idempotência com carrinho/payload **diferente** não finge compra nova     | I/N  | P1         | Erro explícito ou aviso; nunca sucesso silencioso com pedido velho |
| THI-045 | Dois clientes disputam a última unidade ao mesmo tempo: só um confirma                            | C    | P0         | Um `201`, um `409`; estoque final 0, nunca negativo                |
| THI-046 | Compra de vários itens é tudo-ou-nada: um item sem estoque não baixa os demais                    | C/N  | P0         | Estoques dos itens disponíveis inalterados após recusa             |
| THI-047 | Pedido congela preços: admin muda preço depois e o pedido antigo não muda                         | X    | P0         | Reler pedido: preços/total originais                               |
| THI-048 | Lista de pedidos: mais recente primeiro, número amigável, status, data, itens e total             | F/X  | P1         | Lista × API; id interno ausente da tela                            |
| THI-049 | Abrir pedido de outro usuário é `404` indistinguível de inexistente                               | S    | P0         | Status e tela iguais nos dois casos                                |
| THI-050 | Total do pedido fecha em centavos: linhas + frete = total, sem arredondamento estranho            | X/B  | P1         | Recalcular do payload em pedidos variados                          |
| THI-051 | Falha simulada no envio do checkout preserva formulário e carrinho para retry                     | N    | P1         | Dados digitados intactos; erro focado; retry confirma              |

### 3.4 Conta, endereço e autenticação

| ID      | Cenário                                                                                  | Tipo | Prioridade | Oráculo                                                  |
| ------- | ---------------------------------------------------------------------------------------- | ---- | ---------- | -------------------------------------------------------- |
| THI-052 | Cadastro feliz já entra logado; header reflete a sessão ao recarregar                    | F    | P0         | Cookie, `GET /api/auth/me`, header com nome              |
| THI-053 | E-mail duplicado (inclusive caixa/espaços diferentes) erra no campo do e-mail            | N    | P1         | `409`; nenhuma segunda conta                             |
| THI-054 | Cadastro inválido: nome em branco/longo, e-mail inválido, senha curta                    | N/B  | P1         | `400` por campo; tela aponta o campo                     |
| THI-055 | Tentar virar admin pelo cadastro ou pelo perfil (`role` no corpo) não promove            | S    | P0         | Recusa ou `customer`; admin continua `403`               |
| THI-056 | Login errado e e-mail inexistente são indistinguíveis                                    | S    | P1         | Mesmo `401` e mesma mensagem                             |
| THI-057 | Lockout após 5 falhas: `429` + `Retry-After`, inclusive com senha certa                  | S/N  | P0         | Sequência de status; mensagem usa o tempo de espera      |
| THI-058 | Rajada paralela de senhas erradas não fura o lockout                                     | C/S  | P1         | No máx. cinco `401`; excedente `429`                     |
| THI-059 | E-mail inexistente bloqueia igual (lockout não enumera contas)                           | S    | P1         | Mesmo comportamento de bloqueio                          |
| THI-060 | "Esqueci a senha" responde igual para e-mail com e sem conta                             | S    | P1         | Mesmo status/mensagem                                    |
| THI-061 | Redefinir senha: token de uso único, novo invalida anterior, sessões antigas caem        | S/F  | P0         | Reuso `400`; `/me` antigo `401`; senha nova entra        |
| THI-062 | Lembrar de mim: cookie persistente de 30 dias × cookie de sessão sem ele                 | F/B  | P1         | `Set-Cookie` com/sem `Max-Age`; comportamento ao reabrir |
| THI-063 | Logout invalida no servidor: reusar o cookie antigo falha                                | S    | P0         | `401` com cookie pré-logout                              |
| THI-064 | Cookie falso/adulterado não acessa conta, carrinho, pedidos nem admin                    | S    | P0         | `401` em todas as superfícies                            |
| THI-065 | Redirect pós-login para URL externa é barrado (sem open redirect)                        | S    | P1         | Destino final é caminho interno                          |
| THI-066 | Editar nome reflete no header/menu sem reload; cancelar restaura; erro mantém digitado   | F/N  | P1         | Tela + `PATCH` + anúncio de sucesso                      |
| THI-067 | E-mail/membro-desde somente leitura; mudar via API é recusado                            | S/N  | P2         | Campos travados; `400` em campo extra                    |
| THI-068 | Endereço salvo: adicionar/editar/excluir com confirmação; excluir de novo é idempotente  | F/I  | P1         | `GET` após cada passo; segundo delete `204`              |
| THI-069 | Checkout pré-preenche do endereço salvo e continua editável; falha na busca não bloqueia | F/N  | P1         | Formulário preenchido; erro simulado não trava           |
| THI-070 | Editar endereço no checkout não atualiza o salvo; pedido não salva endereço sozinho      | X    | P1         | Reler salvo após checkout/pedido: inalterado             |
| THI-071 | Editar/excluir endereço salvo não reescreve pedidos antigos                              | X    | P1         | Snapshot do pedido inalterado                            |
| THI-072 | Troca de usuário em outra aba não vaza rascunho, formulário nem prefill                  | S/C  | P1         | Dois contextos/abas: estado reseta por usuário           |
| THI-073 | Sem sessão, toda a conta responde `401`; endereço de outro usuário é invisível           | S    | P0         | Status por endpoint; segunda conta com `address:null`    |

### 3.5 Admin

| ID      | Cenário                                                                                       | Tipo | Prioridade | Oráculo                                              |
| ------- | --------------------------------------------------------------------------------------------- | ---- | ---------- | ---------------------------------------------------- |
| THI-074 | Visitante `401` e cliente `403` no admin, tela e API, sem vazar dados                         | S    | P0         | Status por persona; tela protegida                   |
| THI-075 | Admin cria produto bilíngue e ele aparece em catálogo, produto e compra                       | F/X  | P0         | Todas as superfícies com mesmos dados                |
| THI-076 | Slug duplicado erra no campo do slug (`409`); slug malformado é `400`                         | N    | P1         | Status/código e erro no campo                        |
| THI-077 | Preço/estoque/avaliação fora dos limites são recusados nomeando o campo                       | N/B  | P1         | `400` por campo; extremos válidos aceitos            |
| THI-078 | Admin edita preço/estoque e carrinho/checkout novos usam os valores novos                     | F/X  | P1         | Reler carrinho e fechar pedido com valor novo        |
| THI-079 | Admin exclui produto em carrinho: linha indisponível e checkout bloqueado                     | N/X  | P0         | Carrinho do cliente + `409` no checkout              |
| THI-080 | Excluir/editar produto inexistente é `404`; patch vazio é `400`                               | N    | P2         | Status por operação                                  |
| THI-081 | Trocar slug de produto existente: link antigo tem tratamento definido (redirect ou 404 claro) | B    | P2         | Comportamento observável e consistente do link velho |

### 3.6 i18n, tema, acessibilidade, responsivo e rede

| ID      | Cenário                                                                                            | Tipo | Prioridade | Oráculo                                          |
| ------- | -------------------------------------------------------------------------------------------------- | ---- | ---------- | ------------------------------------------------ |
| THI-082 | Trocar idioma no meio de jornada (catálogo/carrinho/checkout) não perde estado nem mistura textos  | F    | P1         | Estado preservado; textos 100% no idioma ativo   |
| THI-083 | Tema persiste, segue o sistema na primeira visita e não pisca ao abrir                             | F    | P2         | Reload mantém; sem flash de tema errado          |
| THI-084 | Menu do usuário só com teclado: setas com volta, Home/End, Esc devolve foco, Tab fecha             | F    | P1         | Foco e `aria-expanded` corretos a cada tecla     |
| THI-085 | Compra completa só com teclado, foco sempre visível e nunca caindo no `body`                       | F    | P1         | Jornada concluída; foco rastreável em cada etapa |
| THI-086 | Erros e indisponibilidades anunciados em texto/`aria-live`, nunca só cor                           | F/N  | P1         | Anúncios e textos associados às linhas/campos    |
| THI-087 | Contraste AA nos dois temas nas telas principais (axe sem violações críticas)                      | F    | P2         | Relatório axe por tela/tema                      |
| THI-088 | Mobile: catálogo, produto, carrinho, checkout, conta e admin sem rolagem horizontal                | F    | P2         | Viewport estreita utilizável, ações alcançáveis  |
| THI-089 | API lenta nas telas principais: carregando claro, sem ação duplicada por clique repetido           | N/C  | P1         | Um efeito por ação sob latência simulada         |
| THI-090 | Entradas hostis em nome/produto (script, emoji, texto longo) são exibidas como texto, sem executar | S    | P1         | Tela mostra texto literal; nenhum script roda    |
| THI-091 | JSON malformado, content-type errado e corpo gigante: `400`/`413` e servidor segue vivo            | N    | P2         | Status + requisição seguinte normal              |
| THI-092 | CORS: origem permitida passa com credenciais; origem estranha não recebe liberação                 | S    | P1         | Headers de preflight/resposta por origem         |
| THI-093 | Rota de API inexistente e método errado respondem no formato padrão                                | N    | P2         | `404`/`400` com `{error:{code,message}}`         |
| THI-094 | Auth com API fora do ar mostra erro honesto, nunca login simulado                                  | N    | P0         | Erro de conexão na tela; nenhuma sessão criada   |
| THI-095 | Consistência total de uma compra: tela × API × pedido (preço, frete, total, estoque, status)       | X    | P0         | Conferência cruzada de todos os valores          |

---

## 4. Matriz: o que eu pego no Playwright, o que deixo para Cypress/API puro/manual

Princípio: **não duplicar tudo por duplicar**. Cypress e Playwright cobrirem "os mesmos
fluxos principais" faz sentido como comparação de abordagem num portfólio, mas a duplicação
precisa ser intencional e enxuta: um núcleo comum pequeno de jornadas críticas nas duas
suítes, e o resto dividido por força de cada ferramenta. Duplicar 95 cenários nas duas
suítes dobra manutenção e não prova nada a mais depois do núcleo.

### 4.1 Playwright (minha suíte) — onde ele é a melhor ferramenta

| Grupo                                                | Cenários                                                                 | Por quê Playwright                                                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Jornadas multi-persona/multi-contexto                | THI-045 (última unidade), THI-049, THI-030, THI-072 (duas abas), THI-029 | Múltiplos `BrowserContext` isolados no mesmo teste, com `storageState` por persona — é o forte dele                                       |
| Concorrência e idempotência de verdade               | THI-042, THI-043, THI-045, THI-058                                       | `request` paralelo + UI no mesmo teste, sem gambiarra                                                                                     |
| Rede: capturar, validar e simular                    | THI-014, THI-015, THI-016, THI-037, THI-051, THI-089, THI-094            | `page.route`/`waitForResponse` maduros: abortar, atrasar, responder 500/vazio e conferir o que saiu do navegador (ex.: PAN nunca trafega) |
| Consistência front×back                              | THI-001, THI-007, THI-026, THI-047, THI-095                              | UI + API no mesmo teste com `request` tipado, comparando tela × payload × pedido                                                          |
| Teclado, foco, menu, responsivo, temas               | THI-083–THI-088                                                          | Emulação de viewport/`prefers-color-scheme`, teclado real, múltiplos projetos (desktop/mobile)                                            |
| Núcleo de jornadas críticas (comparação com Cypress) | THI-032, THI-034, THI-052, THI-075 + 1 carrinho e 1 checkout negativo    | Mesmo roteiro nas duas suítes, comparando ergonomia, velocidade e artefatos — é a vitrine do portfólio                                    |
| API via `request` dentro dos testes de UI            | Arrange/seed/purge e conferências pós-ação de quase todos os P0          | Fixtures tipadas reutilizáveis; arrange rápido sem passar pela tela                                                                       |

### 4.2 Cypress (Camila) — o que faz mais sentido lá

- O **mesmo núcleo enxuto** de jornadas críticas (para comparação honesta), com page objects.
- Fluxos de UI onde a experiência interativa do Cypress (time-travel, `cy.intercept` visual)
  rende demonstração melhor: validação de formulário campo a campo (THI-035/036), estados
  do catálogo na URL (THI-004/008), desfazer remoção (THI-022), menu do usuário.
- Não faz sentido ela repetir minha bateria de concorrência multi-contexto nem a matriz
  completa de API: o custo de manutenção não se paga em portfólio nem em produto real.

### 4.3 API puro (sem navegador) — onde UI não prova nada a mais

A maior parte das regras é de contrato e fica mais rápida, estável e legível sem browser.
Minha proposta: uma suíte de API compartilhada (pode viver no Playwright com `request`,
sem abrir página, ou separada) cobrindo:

- Catálogo: THI-003, THI-005, THI-006, THI-009, THI-010 e ordenações/paginação em detalhe.
- Carrinho/checkout/pedidos: THI-019–THI-021 (limites), THI-033 (frete nas fronteiras),
  THI-038–THI-041, THI-044, THI-046, THI-050.
- Auth/conta/admin: THI-053–THI-061, THI-063, THI-064, THI-067, THI-068, THI-073,
  THI-074, THI-076, THI-077, THI-080, THI-091–THI-093.
- Na UI, desses grupos, fica só **um** representante por regra que o cliente vê
  (ex.: frete grátis aparecendo no checkout, erro de campo do slug), não a matriz inteira.

### 4.4 Manual / exploratório (não automatizar agora)

- Qualidade visual fina: flash de tema (THI-083), contraste percebido, layout mobile real
  em aparelho, leitura com leitor de tela de verdade (NVDA/VoiceOver) além do axe.
- Sensação de latência e estados intermediários; textos de erro (clareza, tom, tradução).
- Acessibilidade cognitiva do checkout e do admin; ordem de tabulação "faz sentido?".
- Qualquer regra ainda **não decidida** pelo Matheus (ver perguntas na seção 6.4): automatizar
  antes da decisão congela comportamento que pode ser bug.

---

## 5. Estratégia de dados (padrão do Matheus) e isolamento honesto

Base, sem exceção: **cada teste com cenário e dados independentes, rodando em paralelo,
com seed e purge por ID via requisição, apagando só o que pertence ao próprio teste.**

### 5.1 Como cada teste se arranja

1. **Identidade única por teste**: e-mail, slug e nomes gerados com sufixo único do teste
   (ex.: `thiago-<teste>-<aleatório>@example.com`). Nada de usuário/produto compartilhado
   entre testes, nada de depender de ordem.
2. **Arrange via API, nunca pela tela** (salvo quando a tela é o objeto do teste):
   `POST /api/test/users` para usuário/admin, `POST /api/admin/products` (como admin
   semeado) para produto com preço/estoque exatos do cenário, `POST /api/cart/items`/
   `merge` para montar carrinho. Produto do seed só entra quando o cenário é sobre o
   catálogo seed em si — e aí sem mutar estoque/preço dele.
3. **Autenticação reaproveitável sem vazar**: login via `request` e `storageState` por
   persona **do próprio teste** (contexto novo por persona). `storageState` compartilhado
   entre testes só para persona somente-leitura; quem muta conta/carrinho/pedido tem a sua.
4. **Captura e validação de endpoints**: nos testes de UI, `waitForResponse` nas chamadas
   que importam (status + payload), e conferência pós-ação relendo a API
   (`GET /api/cart`, `/api/orders/:id`, `/api/products/:id`). Tela bonita com back errado
   é falha, e vice-versa.
5. **Simulação de rede**: `page.route` para 500, vazio, latência e queda de conexão nos
   cenários de erro (THI-014/015/016/051/089/094) — sempre sobre a rota real, sem mockar
   a aplicação inteira nos testes felizes.
6. **Purge por ID no teardown** (mesmo em falha, via fixture): `DELETE /api/test/users/:id`
   (leva sessões, carrinho, pedidos e endereço), `DELETE /api/test/products/:id`,
   `DELETE /api/test/orders/:id` quando o pedido não morre com o usuário. Purge é
   idempotente, então teardown repetido não quebra.
7. **Nunca** `reset`/`purge` de namespace inteiro como rotina de teste: isso apaga o
   trabalho dos outros workers e esconde vazamento entre testes. Reset só para preparar
   um ambiente descartável inteiro (ex.: início de uma execução local), nunca por teste.

### 5.2 Isolamento: dados únicos + purge por ID como base; namespace como camada extra

Sendo honesto sobre o desenho, inclusive sobre o que já foi discutido antes:

- **A base que resolve o problema de verdade é dado único + purge por ID.** Se cada teste
  cria seu usuário, seu produto e seu pedido, e apaga exatamente esses IDs, testes em
  paralelo não colidem — sem precisar de nenhum mecanismo especial da aplicação. É também
  o padrão que o Matheus usa na empresa dele e o que um recrutador reconhece como mercado.
- **O header `x-test-run-id` (namespace) existe e está documentado**, e ele tem um uso
  legítimo e estreito: cenários que precisam de um **catálogo inteiro controlado**
  (catálogo vazio, tudo esgotado, contagens/paginação exatas sobre o seed) não conseguem
  isso só com dados únicos, porque o seed compartilhado entra na conta. Para esses poucos
  cenários, um namespace por worker/teste é a ferramenta certa.
- **O risco do namespace é mascarar comportamento real**: se todo teste roda num universo
  paralelo que produção nunca tem, a suíte pode ficar verde escondendo colisão de dados,
  vazamento entre usuários e problema de concorrência que o cliente real sofreria.
  Por isso minha proposta é: **namespace só onde o cenário exige catálogo controlado,
  declarado no nome/comentário do teste; todo o resto roda no namespace padrão, como um
  cliente real, isolado por dados únicos.** E os cenários de segurança/concorrência
  (THI-030, THI-045, THI-049) rodam **obrigatoriamente sem namespace**, porque é
  justamente a colisão real que eles precisam provar que não acontece.
- Isto é **proposta, não regra aprovada**: a decisão é do Matheus. Se ele preferir
  namespace por worker em tudo (mais simples de operar, menos fiel ao real) ou em nada
  (mais fiel, catálogo controlado vira problema), eu adapto — mas recomendo o meio-termo
  acima e registro o porquê no relatório da suíte.
- **Injeção de header via interceptação no navegador** (`page.route` adicionando
  `x-test-run-id` às chamadas da loja) só entra se o namespace for usado em teste de UI,
  e aí precisa ser visível na fixture, nunca escondida: quem lê o teste tem que saber que
  aquela loja está falando com um universo de teste. Interceptar requisição é padrão de
  mercado; o que não é padrão é fingir que isso não muda o comportamento observado.

### 5.3 Paralelismo e CI

- Workers em paralelo com dados únicos por teste; nenhum teste lê o que outro criou.
- Falha gera trace, screenshot e vídeo (artefatos do Playwright), e o relatório em
  português explica cenário, técnica e o que o teste prova.
- Sem espera fixa: esperar por condição (resposta, estado, texto), nunca `sleep`.
- Seletores por `data-testid` único ou papel acessível, nunca classe/posição no DOM.

---

## 6. Achados exploratórios reais (rodando a loja como usuário/cliente de API)

### 6.0 Como explorei (para ser reproduzível e honesto)

- Subi **minha própria instância**: API em `127.0.0.1:3341` (`PORT=3341`,
  test API habilitada, como documentado para dev local) e web em `127.0.0.1:5181`
  (`VITE_API_BASE_URL=http://127.0.0.1:3341`), porque as portas padrão estavam ocupadas
  (Camila em paralelo). Não resetei nem toquei nos dados de ninguém: usei namespaces
  próprios (`thiago-pf-*`), usuários e produtos únicos meus, e encerrei meus processos
  ao terminar.
- Explorei como **cliente de API** (curl/scripts HTTP com cookies de sessão reais) e
  busquei as rotas da loja por HTTP. **Limitação declarada**: neste ambiente não há
  navegador local disponível para mim, então a tela renderizada (layout, foco, textos
  finais, demo rotulada) **não foi inspecionada visualmente** — as rotas responderam
  `200` com o shell da SPA, inclusive rota inexistente (fallback de history mode, como
  documentado). Tudo que afirmo abaixo sobre tela vem do README; tudo sobre API foi
  observado de verdade. Os cenários de UI da seção 3 continuam necessários justamente
  para fechar essa lacuna na automação.
- Data/hora da exploração: 2026-12-18, ~21h06–21h08 (America/Sao_Paulo). Cartão de teste
  e regras conforme README.

### 6.1 Divergências da regra de mercado (achados para o Matheus decidir)

#### ACHADO THI-A1 — Reusar `Idempotency-Key` com compra diferente devolve o pedido velho como se fosse sucesso · Severidade: **Média**

- **Passos**: fechei pedido de 1 item (subtotal 7499) com chave `idem-<única>` → `201`,
  pedido `#1001`. Depois coloquei **2 itens** no carrinho e enviei novo checkout com a
  **mesma chave** e outra cidade.
- **Esperado de mercado**: chave de idempotência protege retentativa da **mesma** operação.
  Reuso com payload/carrinho diferente é erro do cliente e deve ser recusado de forma
  explícita (ex.: `409`/`422`), para ninguém achar que comprou o que não comprou.
- **Obtido**: `200` com o pedido antigo `#1001` (1 item, cidade antiga), sem nenhum aviso.
  O carrinho novo continuou intacto com os 2 itens — ou seja, a "segunda compra" nunca
  aconteceu, mas a resposta parece sucesso. A retentativa idêntica e o clique duplo
  paralelo, por outro lado, se comportaram perfeitamente (um pedido, uma baixa).
- **Evidência**: `POST /api/orders` (2ª vez, carrinho diferente) → `200
{"data":{"order":{"orderNumber":1001,...7499...}}}`; `GET /api/cart` depois → 2 itens
  ainda no carrinho. Relacionado: THI-044.

#### ACHADO THI-A2 — Endpoints sem corpo recusam `Content-Type: application/json` com corpo vazio; logout falha e a sessão continua viva · Severidade: **Média**

- **Passos**: `DELETE /api/admin/products/:id`, `DELETE /api/account/address`,
  `DELETE /api/cart/items/:id` e `POST /api/auth/logout` com header
  `content-type: application/json` e **sem corpo** (jeito comum de clientes HTTP e de
  suítes que padronizam o header JSON).
- **Esperado de mercado**: endpoint que não espera corpo ignora corpo vazio; logout em
  especial nunca deveria falhar por isso — é ação de segurança.
- **Obtido**: `400 {"error":{"code":"BAD_REQUEST",...}}` em todos. No logout, a sessão
  **continuou válida**: `GET /api/auth/me` logo depois respondeu `200` com o usuário.
  Sem o header, os mesmos endpoints respondem `204` corretamente.
- **Evidência**: logout com header JSON vazio → `400`; `/me` em seguida → `200`;
  logout sem header → `204`; `/me` → `401`. Impacto provável: baixo para a loja (o front
  presumably chama do jeito certo), real para cliente de API e para a nossa própria
  automação se padronizarmos o header. Relacionado: THI-063, THI-068, THI-080.

#### ACHADO THI-A3 — Adicionar além do estoque limita em silêncio, sem nenhum sinal de atendimento parcial · Severidade: **Baixa**

- **Passos**: produto com estoque 24; adicionar quantidade 25 e 99; também adicionar
  20 + 20 em duas chamadas.
- **Esperado de mercado**: limitar ao estoque está certo; o cliente precisa **saber** que
  pediu mais do que levou (aviso na tela e/ou campo na resposta), senão fecha a compra
  achando que levou 99.
- **Obtido**: `200` com quantidade final 24 e nenhum campo de aviso na resposta do
  carrinho. Na tela eu não pude confirmar se há aviso visual (limitação da seção 6.0) —
  se a UI avisa, o achado cai para "API não sinaliza"; se não avisa, é problema de UX.
- **Evidência**: `POST /api/cart/items {quantity:99}` (estoque 24) → `200`, linha com
  `quantity:24`, sem flag de limitação. Relacionado: THI-019.

#### ACHADO THI-A4 — Limites não documentados: quantidade máx. 99 e preço zero proibido · Severidade: **Baixa**

- **Passos**: adicionar quantidade 100; admin criar produto com `priceCents:0`; estoque e
  preço gigantes.
- **Esperado de mercado**: limite pode existir, mas precisa estar documentado e a mensagem
  deve permitir entender o teto. Produto grátis (brinde/promoção) é caso real de
  e-commerce — proibir pode ser decisão de produto, mas hoje é surpresa.
- **Obtido**: quantidade 100 → `400 VALIDATION_ERROR "quantity"` (99 passa, limitado ao
  estoque); preço 0 → `400 "priceCents"`; valores gigantes → `400`. Nada disso está no
  README. Relacionado: THI-020, THI-077.

#### ACHADO THI-A5 — Restore/merge aceitam produto inexistente e criam linha fantasma que conta no badge e bloqueia o checkout · Severidade: **Baixa** (decisão documentada — confirmar se é a desejada)

- **Passos**: `POST /api/cart/items/prod_inexistente/restore {quantity:5}` sem nunca ter
  removido nada; merge com produto inexistente.
- **Esperado de mercado**: desfazer restaura o que foi removido; inventar linha de produto
  que não existe, com quantidade contando no total de itens, é estranho — o cliente fica
  com checkout bloqueado por um item que ele nunca colocou lá de verdade.
- **Obtido**: `200`, linha `availability:"not-found"`, `totalQuantity:5`,
  `unavailableCount:1`. O README documenta essa confiança no cliente e a justificativa
  (só afeta o próprio carrinho, nunca é cobrado). Registro como achado porque a regra de
  mercado que eu testaria é outra; se o Matheus confirma a decisão, vira comportamento
  esperado e o cenário THI-025 cobre a parte que importa (nunca cobrar, sempre bloquear).
- **Evidência**: resposta do restore acima; checkout com linha assim → `409
CART_HAS_UNAVAILABLE` (correto).

#### ACHADO THI-A6 — Checkout aceita e-mail de contato diferente do e-mail da sessão · Severidade: **Baixa** (pergunta de produto)

- **Passos**: logado como um e-mail, fechei pedido com `shippingAddress.email` de outra
  pessoa.
- **Esperado de mercado**: pode ser legítimo (comprar para outra pessoa), mas o README diz
  que no checkout o e-mail vem **sempre da sessão** — então front e back contam histórias
  diferentes: a tela não deixa, a API deixa.
- **Obtido**: `201`, pedido gravado com o e-mail divergente. Decisão para o Matheus:
  ou a API força o e-mail da sessão, ou documenta que contato pode divergir.
- **Evidência**: pedido `#1004` com `"email":"outro@example.com"` em sessão de outro
  usuário. Relacionado: THI-069, THI-095.

#### ACHADO THI-A7 — Senha só de espaços é aceita; nome com `<script>` é gravado cru · Severidade: **Baixa**

- **Passos**: cadastrar com senha de 8 espaços; cadastrar com nome
  `<script>alert(1)</script>`.
- **Esperado de mercado**: senha só de espaços é senha fraca disfarçada de válida (a regra
  documentada é só "mín. 8, sem símbolo" — então é decisão a confirmar). Nome com script
  gravado cru é aceitável **se** toda tela exibir como texto; isso eu não pude verificar
  sem navegador, e é exatamente o cenário THI-090.
- **Obtido**: ambos `201`; nome devolvido cru em `/api/auth/me` (JSON, sem risco por si).
- **Evidência**: cadastros retornaram `201` com os valores como enviados.

#### ACHADO THI-A8 — Consistências menores de API · Severidade: **Baixa/Informativo**

- Endereço salvo de país sem estado obrigatório grava `"state":""` (string vazia) em vez
  de ausente/`null` — cliente da API precisa tratar dois jeitos de "sem estado".
- `POST /api/cart/items` aceita **slug** no lugar de `productId` e normaliza em silêncio.
  Leniência não documentada: ou documenta, ou recusa — comportamento surpresa em contrato
  vira dependência escondida.
- Respostas da API não trazem headers de segurança usuais (`X-Content-Type-Options`,
  `Cache-Control` em dados de conta/pedido). CORS, por outro lado, está correto: origem
  estranha não recebe liberação e preflight dela não é atendido. Para API JSON local é
  risco baixo; em deploy real eu cobraria pelo menos `nosniff` e `no-store` no que é
  privado.
- Rota/método inexistente responde `404 NOT_FOUND` no formato padrão (sem `405`).
  Aceitável e consistente; registro só para o cenário THI-093 esperar o que existe.

### 6.2 O que explorei e estava conforme (sem divergência)

Para não inventar achado onde não há: os domínios abaixo foram exercitados de verdade e
se comportaram como a regra de mercado/documentação manda.

- **Catálogo/busca/filtros**: seed de 24 produtos; busca com acento ("luminária",
  "óculos") e AND entre termos; preço inclusivo nas pontas; faixa invertida, parâmetro
  desconhecido/repetido, `page=0`, `pageSize=51`, categoria/ordenação/idioma inválidos,
  busca com 101 caracteres → todos `400 INVALID_QUERY` nomeando o campo; página 999 →
  vazio com `meta` honesto; produto inexistente → `404 PRODUCT_NOT_FOUND`.
- **Autenticação/sessão**: cadastro normaliza nome/e-mail (trim/caixa) e já loga;
  duplicado com caixa diferente → `409`; tentar `role:"admin"` no cadastro e no perfil →
  `400` (sem auto-promoção); login errado × e-mail inexistente idênticos (`401`
  genérico); lockout na 6ª tentativa com `429`, inclusive com senha certa; "esqueci"
  idêntico com/sem conta; token novo invalida o anterior, reuso → `400`, troca derruba
  sessão antiga; cookie `HttpOnly; SameSite=Lax; Path=/`, lembrar = `Max-Age=2592000`,
  sem lembrar = cookie de sessão; logout correto invalida no servidor; cookie falso →
  `401`.
- **Carrinho**: adicionar soma com teto de estoque; esgotado → `409 OUT_OF_STOCK`;
  desconhecido → `404`; quantidade 0/negativa/fracionária/texto → `400`; crescer acima do
  estoque via `PUT` → `409 INSUFFICIENT_STOCK`; merge soma com teto e mantém indisponível
  fora do subtotal; produto excluído pelo admin vira linha `not-found` fora do subtotal e
  bloqueia checkout (`409`); remover linha inexistente é idempotente.
- **Checkout/pedidos/frete**: carrinho vazio → `409 EMPTY_CART`; cartão vencido → `400
CARD_EXPIRED`, mês 13/last4 com letras/método "pix" → `400`; validade no mês corrente
  (12/2026) confirmou; enviar número completo ou `totalCents` manipulado → `400`;
  subtotal 7499 → frete 799, total 8298; subtotal 7500 → frete 0; estoque baixou e
  carrinho limpou; preço mudou depois e o pedido manteve snapshot; número sequencial
  `#1001, #1002, ...`; pedido de outro usuário → `404`; chave de idempotência de outro
  usuário não colide; 4 envios paralelos com a mesma chave → 1 pedido e 1 baixa.
- **Concorrência de estoque**: dois clientes com a última unidade no carrinho confirmando
  em paralelo → um `201`, um `409 CART_HAS_UNAVAILABLE`, estoque final 0. Sem oversell.
- **Conta/endereço**: perfil recusa `email`/`role` extras; endereço com país inválido ou
  sem estado onde é obrigatório → `400` nomeando o campo; PT sem estado aceito; segunda
  conta vê `address:null` e carrinho próprio; sem sessão → `401`.
- **Admin**: cliente → `403`, visitante → `401`; criar/editar reflete no catálogo e no
  carrinho (preço novo cobrado); slug duplicado → `409 SLUG_ALREADY_EXISTS`, slug com
  maiúscula/espaço/barra → `400`; preço negativo/fracionário, estoque negativo, avaliação
  6, categoria inválida → `400` por campo; patch vazio → `400`; excluir inexistente →
  `404`; excluir de verdade → `204` e produto some (`404`).
- **Robustez**: JSON malformado e content-type errado → `400` no formato padrão; corpo de
  ~2 MB → `413`; `x-test-run-id` inválido → `400` explicando o formato; namespaces
  isolados (catálogo de um não vaza no outro); CORS só para origem permitida.

### 6.3 O que **não** foi explorado (lacunas honestas)

- Tela renderizada: layout, foco, teclado, menu do usuário, demo rotulada, badges e textos
  finais em EN/PT-BR, tema e mobile — sem navegador neste ambiente (ver 6.0). Nada aqui
  deve ser lido como "a UI está conforme".
- Troca de usuário em outra aba, merge a partir do carrinho local do navegador e
  persistência do carrinho de visitante são comportamentos de navegador: cobertos pelos
  cenários, não pela minha exploração HTTP.
- Expiração real de sessão/token no tempo (7/30 dias, 1 hora) e lockout de 15 minutos
  completos: observei o início dos mecanismos, não esperei os prazos.

### 6.4 Perguntas de produto para o Matheus (não são bugs — são decisões)

1. Pedido não tem ciclo de vida além de "confirmed": sem cancelamento, sem status de
   envio/entrega. É escopo fechado do portfólio ou entra depois? (Afeta THI-048.)
2. Sem cupom, sem imposto e com um único endereço salvo: idem — escopo ou roadmap?
3. Preço zero proibido (THI-A4) e quantidade máx. 99: documentar como regra ou liberar?
4. E-mail de contato divergente no checkout (THI-A6): forçar sessão ou documentar?
5. Restore/merge com produto inexistente (THI-A5): confirma a decisão documentada?
6. Isolamento da seção 5.2: aprova namespace só para catálogo controlado, com o resto
   isolado por dados únicos + purge por ID?

---

## Resumo para aprovação

- **95 cenários** (THI-001 a THI-095), priorizados por risco, cada um com oráculo
  observável: **35 P0, 48 P1 e 12 P2**.
- **8 achados** exploratórios reais: 0 críticos/altos, 2 médios (THI-A1 idempotência com
  payload diferente; THI-A2 corpo vazio JSON derrubando logout/delete), 6 baixos/
  informativos. Nenhum achado foi inventado; o que estava conforme está listado em 6.2.
- **Nada automatizado ainda** e nenhum código da aplicação foi tocado. Próximo passo é o
  Matheus aprovar/cortar/repriorizar cenários e decidir os achados e as perguntas de
  produto; só então eu escrevo a suíte Playwright.
