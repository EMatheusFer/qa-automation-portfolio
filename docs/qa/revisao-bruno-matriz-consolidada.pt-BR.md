# Revisão Bruno Carvalho — matriz consolidada dos pentes finos Cypress × Playwright

> Revisor: Bruno Carvalho (code reviewer). Revisados: `pente-fino-camila-cypress.pt-BR.md`
> (Camila Rocha, 122 cenários CAM) e `pente-fino-thiago-playwright.pt-BR.md` (Thiago Santos,
> 95 cenários THI), produzidos em caixa-preta por ordem do Matheus (2026-12-18).
> Não implementei nada, não corrigi a loja e não escrevi Cypress/Playwright. Julguei os
> cenários pelo padrão caixa-preta combinado: conhecimento de mercado + comportamento
> observável, divergência vira achado para o Matheus decidir.

## Veredito

**Aprovado com ressalvas — sem retrabalho grave, mas com três travas antes do primeiro teste.**

Os dois pentes finos são bons de verdade: independentes, com exploração real de API
(inclusive concorrência), oráculo observável na maioria dos cenários e honestidade sobre
a limitação de não terem renderizado a UI. O fato de os achados principais terem sido
encontrados **pelos dois, separadamente**, é a evidência mais forte do trabalho.

As três travas antes de atacar o Cypress:

1. **Ninguém viu a tela.** Todos os cenários de UI (foco, aria-live, demo rotulada, merge a
   partir do carrinho local, retorno pós-login, tema sem flash) nasceram do README e de
   regra de mercado, não de observação. Automatizar UI que ninguém renderizou é codificar
   suposição: se a tela divergir, não saberemos se é bug ou se o cenário nasceu errado.
   Antes da suíte, uma passada exploratória curta na UI renderizada (manual, ~1 sessão)
   confirmando os fluxos P0 de tela — ou o Matheus aceita explicitamente o risco.
2. **Achados sem decisão não viram teste.** Idempotência silenciosa, corpo vazio JSON,
   e-mail divergente, restore fantasma e teto de estoque sem sinal precisam de decisão do
   Matheus (corrigir × aceitar como regra). Cenário com oráculo "conforme a decisão"
   (CAM-038, CAM-048) ou disjuntivo ("erro **ou** aviso", THI-044) não é testável hoje.
3. **A proposta de isolamento conflita com o `AGENTS.md` do projeto**, que manda isolar
   workers pelo header `x-test-run-id`. Camila e Thiago propõem o inverso (dado único +
   purge por ID como base, namespace como camada extra). Concordo com eles (seção 5), mas
   isso exige o Matheus aprovar **e** emendar o `AGENTS.md` — divergência silenciosa de
   convenção do projeto eu não aprovo em review.

Não exijo refazer pente fino nenhum. Exijo que Camila e Thiago aceitem as correções desta
matriz (oráculos fracos, prioridades, lacunas da seção 2) como emenda aos documentos deles,
em vez de cada um consertar o seu por conta própria.

---

## 1. Crítica aos dois pentes finos

### 1.1 O que está forte (nos dois)

- Caixa-preta respeitada de fato: nenhum cenário depende de ler código; oráculo é tela,
  status, payload, header ou persistência visível.
- Exploração real com evidência (status/payload), incluindo concorrência: disputa da
  última unidade, rajada no lockout, adds paralelos, double-submit. Isso separa os dois
  documentos de uma lista teórica.
- Honestidade sobre limites: ambos declaram que não renderizaram UI e não inventam achado
  de tela. Camila separa "conforme ao mercado" de "divergência"; Thiago lista o que não
  explorou e as perguntas de produto. É assim que se faz.
- Estratégia de dados alinhada ao padrão do Matheus e discutida com os riscos na mesa
  (seção 5).

### 1.2 Oráculos fracos — passam mesmo com bug (corrigidos na matriz)

| Onde                          | Problema                                                                                                                                                                                    | Correção na matriz                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| THI-044                       | "Erro explícito **ou** aviso" — oráculo disjuntivo: qualquer comportamento "mais ou menos" passa                                                                                            | CON-033 fica **bloqueado** até o Matheus decidir o esperado exato                                 |
| THI-081                       | Link antigo de slug: "redirect **ou** 404 claro" — os dois passam, nada é provado                                                                                                           | CON-010 exige um comportamento só, decidido antes                                                 |
| THI-055 / regra 2.4 do Thiago | `role` no cadastro: "`400` **ou** criado como customer"; tamper: "`400` **ou** ignorado". Camila é mais rigorosa (`400`) e está certa: campo extra recusado é o contrato observável da API  | CON-028/CON-040 adotam `400`                                                                      |
| CAM-038, CAM-048              | Oráculo literal "conforme decisão do Matheus" — é placeholder, não cenário                                                                                                                  | CON-020/CON-033 marcados como pendentes de decisão, fora do escopo inicial                        |
| CAM-007, THI-007              | "Relevância" determinística sem definir o que é relevância: repetir a chamada e dar igual prova estabilidade, não correção da ordem                                                         | CON-006 prova determinismo + monotonicidade nas chaves definidas; relevância só com regra escrita |
| CAM-016, THI-012              | "Últimas unidades" sem o limiar: qualquer texto passa                                                                                                                                       | CON-009 exige o limiar definido (pergunta de produto) antes de assertar o texto                   |
| CAM-060                       | Números de pedido "estritamente crescentes" — em execução paralela compartilhada há buracos legítimos (pedidos de outros testes); o oráculo como escrito flaka ou força namespace sem dizer | CON-037: crescente **dentro do namespace/usuário**, buracos permitidos                            |
| CAM-101, THI-082              | "Todas as telas sem texto no idioma errado" é inverificável como cenário único                                                                                                              | CON-062 lista as telas amostradas e o critério (nenhuma chave crua, `lang` certo)                 |
| CAM-107, THI-087              | Axe sem violação crítica ≠ contraste AA provado em todos os estados (axe não avalia tudo)                                                                                                   | CON-067 é amostragem automatizada + CON-081 manual; não vender como prova total                   |
| THI-095                       | "Consistência total" é um mega-teste que duplica THI-032/048 e, quando falha, não diz onde quebrou                                                                                          | Diluído em CON-024/CON-036, com as conferências cruzadas dentro dos fluxos                        |
| THI-050                       | "Pedidos variados" sem dizer quais                                                                                                                                                          | CON-036 recalcula em pedidos definidos (com/sem frete, multi-item)                                |
| CAM-021, CAM-027, THI-019     | "Avisado pela tela" / "deixa o teto claro" — ninguém viu a tela avisar; é expectativa inventada sobre UI não observada                                                                      | Vira achado (ACH-U3) + decisão; cenário só depois da passada de UI                                |

### 1.3 Cenário que presume implementação (nem sempre é defeito — mas precisa de rótulo)

Parte dos cenários testa **contrato documentado do projeto**, não regra de mercado:
`data-testid` único (CAM-109), header `x-test-run-id`, enums `availability`, códigos de
erro (`EMPTY_CART`, `SLUG_ALREADY_EXISTS`), `Max-Age=2592000`, número sequencial `#1001`,
modo demo rotulado. Isso é caixa-preta legítimo **se** está no README/convenção — e está.
O defeito é não distinguir: numa entrevista, o Matheus precisa saber dizer "isto é regra
de mercado" × "isto é contrato que nós definimos". Na matriz, CON-061 e CON-078 estão
rotulados como contrato do projeto. E um alerta: cenário que só restata o README tem viés
de confirmação — os dois fizeram isso em merge, demo e restore; o antídoto foi a
exploração, que de fato achou divergências. Mantenham esse hábito.

### 1.4 Prioridade inflada nos dois

Camila: 40 P0 em 122. Thiago: 35 P0 em 95. P0 que é um terço da suíte não prioriza nada —
na primeira semana de Cypress, tudo "urgente" vira fila sem ordem. Exemplos de inflação:
THI-001 (navegação feliz), THI-011 (esgotado desabilita), THI-015 (500 honesto),
THI-019 (teto de estoque), THI-075 (admin cria produto) e CAM-082 (atributos do cookie)
são importantes, mas não são "dinheiro/estoque/brecha" no mesmo nível de oversell,
vazamento entre usuários e PAN trafegando. Na matriz rebaixei esses para P1 e promovi o
que estava subestimado: THI-072 (troca de usuário em outra aba, P1→P0, é vazamento),
CAM-087/THI-090 (XSS armazenado, P1→P0 no Thiago) e THI-088 (mobile, P2→P1: é jornada
principal em celular, não polimento).

### 1.5 Lacunas — o que nenhum dos dois pegou (entrou na matriz como NOVO)

1. **API de teste em produção (a lacuna mais séria).** Ninguém cenarizou que
   `/api/test/*` e o header `x-test-run-id` precisam estar desligados/ignorados fora do
   ambiente de teste. É a superfície mais perigosa do sistema (criar admin, purgar dados)
   e os dois só a mencionam de passagem. → CON-061 (P0, bloqueado até existir ambiente/
   configuração onde provar).
2. **Atomicidade multi-item**: Thiago pegou (THI-046), Camila não — a regra dela fala
   "tudo ou nada", mas nenhum cenário dela tem 2 itens com um sem estoque. → CON-035.
3. **Falha de rede no merge**: Thiago pegou (THI-028), Camila só o caminho feliz. → CON-013.
4. **Achado sem cenário de regressão**: corpo vazio JSON (os dois acharam, nenhum
   cenarizou), headers de segurança/cache, rate-limit de forgot/register, quantidade
   99/100 e preço zero. Achado sem teste volta. → CON-074, CON-076, CON-077, CON-018.
5. **Voltar do navegador após a confirmação** (reenvio, pedido duplicado, tela de sucesso
   fantasma): Camila cobre voltar após logout e reload no meio, ninguém cobre o pós-compra.
   → CON-084.
6. **Carrinho local corrompido/antigo** (JSON inválido no navegador, schema velho): os dois
   assumem persistência íntegra. Fica como exploratório manual (CON-083) nesta rodada —
   automatizar exige saber como o front guarda, e isso hoje é suposição.
7. **Rotação de sessão no login/reset** (cookie novo a cada autenticação): nenhum dos dois.
   Entra como verificação dentro de CON-043/CON-044, sem cenário próprio.
8. **`autocomplete` de formulário** (e-mail, cartão, endereço) e pluralização EN/PT
   ("1 item" × "2 itens"): valor de entrevista alto, custo baixo. → CON-066/CON-079.

### 1.6 Duplicação sem justificativa

217 cenários somados, mas a maioria é o mesmo comportamento descrito duas vezes com IDs
diferentes — esperado, já que trabalharam independentes. O problema seria automatizar os 217. A matriz consolida para **84 cenários**; duplicação Cypress+Playwright fica restrita
a **6 jornadas** onde comparar as duas abordagens é o próprio valor de portfólio
(seção 4). O resto tem um dono só. Em especial: matriz fina de validação (query,
quantidades, endereço, CRUD admin, auth) **não** se repete nas duas suítes — mora em API
puro, uma vez.

---

## 2. Cruzamento Camila × Thiago

### Onde concordam (e isso ganha força)

- Regras de mercado por domínio são praticamente as mesmas nos dois — sinal de que o
  modelo mental de e-commerce está certo, não de que copiaram um do outro.
- Achados replicados independentemente: idempotência silenciosa, corpo vazio JSON,
  teto de estoque sem sinal, restore fantasma, e-mail divergente, headers ausentes,
  limites não documentados. Sete convergências.
- Estratégia de dados: mesma conclusão pelos dois caminhos (seção 5).
- Nenhum dos dois achou falha em dinheiro, estoque, autenticação ou isolamento entre
  usuários — incluindo concorrência. Concordo com a leitura: o núcleo está são.

### Onde divergem

| Tema                                                    | Camila                                                                                                                                 | Thiago                                                                       | Meu julgamento                                                                                                                                                                                                              |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Severidade da idempotência silenciosa                   | Média-baixa                                                                                                                            | Média                                                                        | **Média** (Thiago). Não há cobrança dupla nem baixa dupla, mas a resposta finge sucesso de uma compra que não aconteceu, com o carrinho novo intacto. Em portfólio, é exatamente o caso que um entrevistador sênior explora |
| Severidade do 400 em DELETE/logout com corpo vazio JSON | Baixa                                                                                                                                  | Média                                                                        | **Média** (Thiago), pelo logout: a sessão continuou viva depois do "logout" que falhou — isso é ação de segurança falhando em silêncio. Os DELETEs sozinhos seriam baixa. Correção é barata (parser aceitar corpo vazio)    |
| Granularidade                                           | 122 cenários, matrizes finas (admin, conta, rede, a11y)                                                                                | 95, mais enxuto, com tipo (F/N/B/C/I/S/X)                                    | Camila cobre mais borda; Thiago classifica melhor. A matriz usa a cobertura dela com a disciplina dele                                                                                                                      |
| Segurança observável                                    | CSRF, matriz de autorização completa, sessão expirando no meio da compra, chave de idempotência de outro usuário e não-queima de chave | CORS, mas sem CSRF; sem double-submit sem chave                              | Camila mais completa aqui; os itens dela entraram (CON-032, CON-033, CON-073, CON-075)                                                                                                                                      |
| Concorrência/atomicidade                                | Última unidade, adds paralelos, double-submit                                                                                          | Última unidade + atomicidade multi-item + rede cai após o servidor confirmar | Thiago pegou dois casos que ela não cenarizou (CON-013, CON-035); ela pegou adds paralelos (CON-022)                                                                                                                        |
| Perguntas de produto                                    | Embutidas nos achados                                                                                                                  | Seção própria (ciclo de vida do pedido, cupom/imposto, escopo)               | Thiago melhor; perguntas dele vão para a seção 6                                                                                                                                                                            |

### O que um pegou e o outro não

- **Só Camila**: rate-limit ausente em forgot/register; contrato incompleto (e-mail
  obrigatório no endereço, formato da `Idempotency-Key`); `data-testid` único; zoom 200%;
  legado `/account#orders`; sessão expirando no meio da compra; CSRF.
- **Só Thiago**: senha só de espaços aceita; `"state":""` em vez de ausente; slug aceito
  no lugar de `productId` em silêncio; 405 inexistente (404 para método errado); falha de
  rede no merge; atomicidade multi-item; compra completa só com teclado; perguntas de
  escopo (cancelamento/status de pedido, cupom, imposto).
- **Nenhum dos dois**: API de teste em produção, voltar após confirmação, carrinho local
  corrompido, rotação de sessão (seção 1.5).

---

## 3. Achados unificados (sem duplicar)

| ID      | Achado                                                                                                                                                     | Quem achou                            | Severidade final | Justificativa                                                                                                                                             |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACH-U1  | Reusar `Idempotency-Key` com carrinho/payload diferente devolve `200` com o pedido antigo, sem aviso; a "segunda compra" nunca acontece                    | Camila (média-baixa) + Thiago (média) | **Média**        | Sucesso fingido em operação de dinheiro; mitigado por não duplicar cobrança/estoque e pelo carrinho ficar intacto. Mercado (Stripe) recusa explicitamente |
| ACH-U2  | DELETE/logout com `content-type: application/json` e corpo vazio → `400`; no logout a sessão continua válida                                               | Camila (baixa) + Thiago (média)       | **Média**        | Logout é ação de segurança e falha em silêncio para um padrão comum de cliente HTTP. DELETEs sozinhos: baixa. Correção barata                             |
| ACH-U3  | Adicionar acima do estoque capa em silêncio, sem sinal na resposta (e tela não verificada)                                                                 | Os dois (baixa)                       | **Baixa**        | Quantidade final é observável; risco é o cliente achar que levou mais. Se a UI também não avisa, sobe para média de UX — decidir após a passada de UI     |
| ACH-U4  | Restore/merge criam linha de produto inexistente/nunca removido, contando no badge e bloqueando o checkout                                                 | Os dois (baixa)                       | **Baixa**        | Documentado e justificado (só o próprio carrinho, nunca cobrado). É decisão a confirmar, não bug escondido                                                |
| ACH-U5  | Checkout aceita e-mail de contato diferente do da sessão, contra o README ("sempre da sessão")                                                             | Os dois (baixa)                       | **Baixa**        | Pode ser legítimo (presente), mas front e back contam histórias diferentes. Forçar sessão ou documentar                                                   |
| ACH-U6  | Respostas privadas sem `Cache-Control: no-store`; API sem headers de segurança (`nosniff` etc.)                                                            | Camila (baixa) + Thiago (baixa/info)  | **Baixa**        | Local/demo: risco baixo. Em deploy real com proxy/cache, dado de conta/pedido cacheável é problema                                                        |
| ACH-U7  | Contrato público incompleto: quantidade máx. 99, preço zero proibido, `shippingAddress.email` obrigatório, formato da `Idempotency-Key` — nada documentado | Camila (baixa) + Thiago (baixa)       | **Baixa**        | Quem consome pelo README tropeça. Documentar como regra ou liberar; preço zero é pergunta de produto (brinde/promoção)                                    |
| ACH-U8  | Sem rate-limit em forgot/register (20 resets e 10 cadastros seguidos aceitos)                                                                              | Só Camila (baixa)                     | **Baixa**        | Login tem lockout exemplar; forgot sem limite vira spam quando houver entrega de e-mail                                                                   |
| ACH-U9  | Senha só de espaços (8) aceita                                                                                                                             | Só Thiago (baixa)                     | **Baixa/info**   | A regra documentada é só "mín. 8"; senha de espaços é fraca disfarçada. Confirmar se é aceito                                                             |
| ACH-U10 | Consistências menores: `"state":""` × ausente; slug aceito como `productId` em silêncio; método errado → 404 (sem 405)                                     | Só Thiago (baixa/info)                | **Info**         | Leniência não documentada vira dependência escondida; documentar ou recusar. 404 consistente é aceitável                                                  |

**Total: 10 achados unificados — 0 altos, 2 médios, 6 baixos, 1 baixa/info, 1 info.**
Rebaixei um item do Thiago: nome com `<script>` gravado cru **não é achado** — gravar cru
e escapar na exibição é o comportamento correto; o risco mora na tela, e isso é cenário
(CON-060), não divergência. Nenhum achado toca dinheiro cobrado errado, estoque negativo,
autenticação furável ou vazamento entre usuários — nisso os dois estão certos e eu assino.

---

## 4. Matriz consolidada priorizada (risco × valor de portfólio/entrevista)

Destino: **Cypress** / **Playwright** / **Ambos** (duplicação intencional para comparação)
/ **API puro** (sem navegador, uma vez só) / **Manual-exploratório**.
Prioridade final é minha, já corrigindo a inflação da seção 1.4.

### Catálogo, busca e produto

| ID      | Cenário consolidado                                                                                            | Refs                                 | Pri | Destino    | Por quê                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --- | ---------- | ------------------------------------------------------------------ |
| CON-001 | Home → catálogo → produto, preço/estoque iguais na tela e na API                                               | CAM-014, THI-001                     | P1  | Cypress    | Jornada de entrada com `cy.intercept` conferindo tela × payload    |
| CON-002 | Busca sem acento/caixa nos dois idiomas, contagem anunciada = total                                            | CAM-001, THI-002                     | P1  | Cypress    | Regra de mercado clássica de entrevista; oráculo na tela + rede    |
| CON-003 | Busca multi-termo AND; sem match = vazio honesto                                                               | CAM-002, THI-003                     | P1  | API puro   | Conjunto de resultados é contrato, não tela                        |
| CON-004 | Filtros combinam, limpar restaura, URL compartilhável reproduz a lista                                         | CAM-003/004, THI-004/008             | P1  | Cypress    | Estado na URL é comportamento de navegador                         |
| CON-005 | Faixa de preço inclusiva; invertida/inválida/desconhecida/repetida → `400` nomeando campo                      | CAM-005/006/009/010, THI-005/006/010 | P2  | API puro   | Matriz de query é rápida e exata sem tela                          |
| CON-006 | Ordenações determinísticas e paginação sem repetir/pular; além do fim vazio honesto                            | CAM-007/008, THI-007/009             | P1  | API puro   | Sequência de slugs é oráculo de payload (relevância: ver 1.2)      |
| CON-007 | Busca hostil (injeção, `<script>`, `%`, `_`) controlada                                                        | CAM-011                              | P1  | API puro   | Segurança observável sem navegador                                 |
| CON-008 | Catálogo vazio e tudo esgotado (seed controlado): estados nomeados, esgotado visível e não comprável           | CAM-012                              | P1  | Playwright | Exige namespace controlado — caso legítimo da camada extra         |
| CON-009 | Estados de estoque (normal/baixo nomeando unidades/zero), seletor limitado, adicionar anuncia e atualiza badge | CAM-016/017/018, THI-011/012         | P1  | Cypress    | UI + aria-live; limiar de "últimas unidades" a definir             |
| CON-010 | Produto por slug e id; inexistente/excluído/slug trocado = não-encontrado com volta                            | CAM-015/022/100, THI-013/081         | P2  | Playwright | Link velho em contexto novo; um comportamento só para slug trocado |

### Carrinho

| ID      | Cenário consolidado                                                                                   | Refs                             | Pri | Destino    | Por quê                                                                |
| ------- | ----------------------------------------------------------------------------------------------------- | -------------------------------- | --- | ---------- | ---------------------------------------------------------------------- |
| CON-011 | Carrinho de visitante persiste (reload, fechar/reabrir) com preço/estoque atuais                      | CAM-023, THI-017                 | P0  | Playwright | Contexto/storage de verdade é o forte dele                             |
| CON-012 | Merge no login: soma com teto, mantém indisponível, limpa cópia local só após sucesso                 | CAM-024/037, THI-027             | P0  | **Ambos**  | Jornada-assinatura do portfólio; comparar as duas abordagens aqui vale |
| CON-013 | Falha de rede no merge preserva o carrinho local; retry conclui                                       | THI-028                          | P1  | Playwright | Simulação de rede + storage                                            |
| CON-014 | Logout não vaza carrinho da conta; relogar recupera                                                   | CAM-025, THI-029                 | P0  | Playwright | Dois contextos/personas no mesmo teste                                 |
| CON-015 | Subtotal só de disponíveis; badge conta tudo; indisponível visível com motivo                         | CAM-026, THI-023/026             | P0  | Cypress    | Recálculo tela × payload no mesmo teste                                |
| CON-016 | Item esgota/insuficiente/excluído no carrinho: fora do subtotal, checkout bloqueado até resolver      | CAM-032/033/094, THI-024/025/079 | P0  | **Ambos**  | Regra de dinheiro mais visível da loja; comparação intencional         |
| CON-017 | Teto de estoque ao adicionar (com sinal, se decidido) e ao definir quantidade; baixar sempre funciona | CAM-027/028, THI-019/021         | P1  | API puro   | Status/payload exatos; sinal de teto depende de ACH-U3                 |
| CON-018 | Quantidades inválidas (0, negativa, fracionária, texto, 100) → `400`, carrinho intacto                | CAM-029, THI-020                 | P1  | API puro   | Matriz de validação; fronteira 99/100 de ACH-U7                        |
| CON-019 | Remover e desfazer restaura a linha exata, inclusive indisponível                                     | CAM-030/031, THI-022             | P1  | Cypress    | Interação de UI com desfazer é demonstração boa                        |
| CON-020 | Restore de linha nunca removida/inexistente                                                           | CAM-038, ACH-U4                  | P2  | API puro   | **Bloqueado** até decisão sobre ACH-U4                                 |
| CON-021 | Carrinho de outro usuário invisível e intocável                                                       | CAM-034, THI-030                 | P0  | API puro   | Isolamento é contrato da sessão; sem namespace (seção 5)               |
| CON-022 | Adições paralelas do mesmo usuário sem lost update                                                    | CAM-036                          | P1  | API puro   | Concorrência sem navegador, rápida e estável                           |

### Checkout, pagamento, frete e pedidos

| ID      | Cenário consolidado                                                                                          | Refs                             | Pri | Destino    | Por quê                                                             |
| ------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------- | --- | ---------- | ------------------------------------------------------------------- |
| CON-023 | Visitante no checkout → login → volta ao checkout fundido; redirect externo barrado                          | CAM-039/088, THI-034/065         | P0  | **Ambos**  | Jornada crítica + segurança de redirect; comparação intencional     |
| CON-024 | Compra feliz: confirmação, estoque baixa, carrinho limpa, pedido na lista e no detalhe                       | CAM-040/055/056/062, THI-032/048 | P0  | **Ambos**  | A jornada que o portfólio existe para mostrar, nas duas ferramentas |
| CON-025 | Fronteira do frete: 7499 → 799; 7500/7501 → 0                                                                | CAM-041, THI-033                 | P0  | API puro   | Centavo exato é payload; tela confere em CON-024                    |
| CON-026 | Validação de endereço: país, CEP, estado exigido/dispensado                                                  | CAM-042, THI-040                 | P1  | API puro   | Matriz país × campo sem tela                                        |
| CON-027 | Cartão: Luhn, CVC, mês inválido, vencido recusa, mês corrente aprova                                         | CAM-043, THI-036/039             | P0  | API puro   | Fronteira de mês com data relativa calculada no teste               |
| CON-028 | PAN nunca sai do navegador; API recusa PAN e tamper de preço/total                                           | CAM-035/044, THI-037/038         | P0  | **Ambos**  | Captura de rede é o showcase de `cy.intercept` × `page.route`       |
| CON-029 | Formulário inválido: erro por campo, foco no resumo com links, digitado preservado, nenhum pedido            | CAM-042/053, THI-035/036/051     | P1  | Cypress    | Foco e erro junto ao campo são UI                                   |
| CON-030 | Checkout vazio/com indisponível → `409`, nenhum pedido, estoque intacto                                      | CAM-045, THI-041                 | P0  | API puro   | Contrato de recusa                                                  |
| CON-031 | Mesma chave de idempotência: double-click, retry e rede cai após confirmar = um pedido, uma baixa            | CAM-046, THI-042/043             | P0  | Playwright | Request paralelo + UI no mesmo teste                                |
| CON-032 | Double-submit paralelo sem chave: um `201`, um `409`                                                         | CAM-047                          | P0  | API puro   | Só Camila cenarizou; é dinheiro                                     |
| CON-033 | Chave reusada com payload diferente; chave de outro usuário; validação não queima a chave                    | CAM-048/049/050, THI-044         | P1  | API puro   | **Parcialmente bloqueado** por ACH-U1 (payload diferente)           |
| CON-034 | Dois compradores, última unidade: um confirma, estoque final 0, nunca negativo                               | CAM-051, THI-045                 | P0  | Playwright | Dois contextos reais; sem namespace                                 |
| CON-035 | Compra multi-item é tudo-ou-nada: um sem estoque não baixa os demais                                         | THI-046                          | P0  | API puro   | Só Thiago cenarizou; atomicidade é P0                               |
| CON-036 | Snapshot imune a preço/exclusão/endereço novos; pedido alheio = `404` igual a inexistente; total recalculado | CAM-056/057/058, THI-047/049/050 | P0  | API puro   | Imutabilidade e isolamento são payload                              |
| CON-037 | Lista mais novo primeiro, número amigável, estado vazio, rotas conta/pedidos distintas                       | CAM-055/059/060/061, THI-048     | P2  | Cypress    | Apresentação; sequência só dentro do namespace (ver 1.2)            |
| CON-084 | Voltar/refresh após a confirmação não duplica pedido nem ressuscita checkout                                 | NOVO                             | P1  | Playwright | Lacuna dos dois; histórico do navegador é dele                      |

### Conta, endereço e autenticação

| ID      | Cenário consolidado                                                                                               | Refs                         | Pri | Destino    | Por quê                                                    |
| ------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------- | --- | ---------- | ---------------------------------------------------------- |
| CON-038 | Cadastro feliz já loga; header reflete sessão ao recarregar                                                       | CAM-073, THI-052             | P0  | Cypress    | Entrada da jornada; Playwright cobre via CON-023/024       |
| CON-039 | Cadastro inválido por campo; e-mail duplicado normalizado → `409` no campo                                        | CAM-074/075, THI-053/054     | P1  | API puro   | Matriz de validação                                        |
| CON-040 | Mass-assignment: `role:admin` no cadastro/perfil → `400`, papel continua customer                                 | CAM-076, THI-055             | P0  | API puro   | Escalação de privilégio é contrato                         |
| CON-041 | Login errado × e-mail desconhecido e forgot conhecido × desconhecido indistinguíveis                              | CAM-077/080, THI-056/060     | P1  | API puro   | Enumeração; rebaixado de P0 (não vaza dado, só existência) |
| CON-042 | Lockout: 5 falhas → `429` + `Retry-After`, senha certa barrada, sucesso zera, desconhecido igual, rajada não fura | CAM-078/079, THI-057/058/059 | P0  | API puro   | Sequência de status exata; e-mail único por teste          |
| CON-043 | Reset: uso único, novo invalida anterior, sessões e senha antiga morrem, cookie rotaciona                         | CAM-081, THI-061             | P0  | API puro   | Expiração real vai para manual (CON-082)                   |
| CON-044 | Cookie httpOnly/SameSite/Path; lembrar = 30 dias, sem lembrar = sessão; rotação no login                          | CAM-082, THI-062             | P1  | API puro   | Header é oráculo; rebaixado de P0 por ser contrato estável |
| CON-045 | Logout invalida no servidor, repetido é idempotente, voltar não reabre área autenticada                           | CAM-083/121, THI-063         | P0  | Playwright | Cookie reusado + histórico do navegador                    |
| CON-046 | Cookie forjado/adulterado e sessão de usuário excluído → `401` genérico                                           | CAM-084, THI-064             | P0  | API puro   | Matriz de superfícies privadas                             |
| CON-047 | Matriz de autorização visitante/cliente/admin em rotas privadas e admin, sem vazar dado                           | CAM-085/096, THI-073/074     | P0  | API puro   | 401 × 403 × 200 por persona                                |
| CON-048 | Editar nome reflete no header sem reload; cancelar restaura; inválido preserva digitado                           | CAM-063/064, THI-066         | P1  | Cypress    | UI + anúncio de sucesso                                    |
| CON-049 | E-mail/membro-desde somente leitura com explicação; PATCH de e-mail recusado                                      | CAM-065, THI-067             | P1  | Cypress    | Um representante de UI; recusa de API em CON-040           |
| CON-050 | Endereço salvo: criar/editar/excluir com confirmação, excluir de novo idempotente                                 | CAM-066/067, THI-068         | P1  | Cypress    | Fluxo de UI; validação fina reaproveita CON-026            |
| CON-051 | Checkout pré-preenche do salvo, editável, sem gravar de volta; compra não salva; falha na busca não trava         | CAM-054/068, THI-069/070     | P1  | Cypress    | Comportamento de formulário + rede simulada                |
| CON-052 | Conta/endereço só do dono; excluir endereço não altera pedido antigo                                              | CAM-069/072, THI-071/073     | P0  | API puro   | Isolamento + snapshot                                      |
| CON-053 | Troca de usuário em outra aba limpa rascunho/formulário/prefill do anterior                                       | CAM-070, THI-072             | P0  | Playwright | Vazamento entre usuários; duas abas de verdade             |

### Admin

| ID      | Cenário consolidado                                                                | Refs                     | Pri | Destino    | Por quê                                                                          |
| ------- | ---------------------------------------------------------------------------------- | ------------------------ | --- | ---------- | -------------------------------------------------------------------------------- |
| CON-054 | Admin cria produto bilíngue e ele aparece em catálogo, produto, busca e compra     | CAM-089, THI-075         | P1  | Playwright | Criação + conferência cruzada de superfícies                                     |
| CON-055 | Slug duplicado/malformado, editar para slug existente                              | CAM-090, THI-076         | P1  | API puro   | Conflito nomeando o campo                                                        |
| CON-056 | Validações e fronteiras válidas: preço, estoque, avaliação, categoria, nomes       | CAM-091/092, THI-077     | P1  | API puro   | Matriz de limites; preço zero depende de ACH-U7                                  |
| CON-057 | Editar preço/estoque reflete em carrinho/checkout novos; pedido antigo intacto     | CAM-021/093, THI-031/078 | P0  | API puro   | Dinheiro cobrado é o preço atual; snapshot em CON-036                            |
| CON-058 | Patch vazio, excluir/editar inexistente, campo extra, lista completa com esgotados | CAM-095/097/099, THI-080 | P2  | API puro   | Robustez de CRUD                                                                 |
| CON-059 | Admin compra como cliente sem quebrar papel nem pedidos                            | CAM-098                  | P2  | API puro   | Só Camila cenarizou                                                              |
| CON-060 | Nome/produto com HTML/JS renderiza como texto, nada executa                        | CAM-087, THI-090         | P0  | Cypress    | XSS armazenado só se prova na tela                                               |
| CON-061 | API de teste e `x-test-run-id` desligados/ignorados fora do ambiente de teste      | NOVO                     | P0  | API puro   | Lacuna mais séria dos dois; contrato do projeto, precisa de ambiente onde provar |

### i18n, tema, acessibilidade, responsivo e rede

| ID      | Cenário consolidado                                                                                  | Refs                         | Pri | Destino    | Por quê                                                        |
| ------- | ---------------------------------------------------------------------------------------------------- | ---------------------------- | --- | ---------- | -------------------------------------------------------------- |
| CON-062 | Trocar EN↔PT-BR nas telas amostradas sem perder estado, sem chave crua, `lang` acompanha             | CAM-101, THI-082             | P1  | Playwright | Amostragem definida, não "todas as telas"                      |
| CON-063 | Tema/idioma persistem sem conta; primeira visita segue o sistema, sem flash                          | CAM-102/103, THI-083         | P2  | Playwright | Emulação de `prefers-color-scheme`; flash confirmado no manual |
| CON-064 | Menu do usuário por teclado (setas com wrap, Home/End, Esc devolve foco, Tab fecha)                  | CAM-104, THI-084             | P1  | Cypress    | Padrão APG verificável no DOM                                  |
| CON-065 | Compra completa só com teclado, foco visível e nunca no `body`                                       | THI-085, CAM-105             | P1  | Playwright | Teclado real ponta a ponta                                     |
| CON-066 | Erros/indisponível em texto associado, aria-live de contagens, badge nomeado, `autocomplete` correto | CAM-013/105/106/111, THI-086 | P1  | Cypress    | Atributos e anúncios no DOM                                    |
| CON-067 | Contraste/axe nos dois temas nas telas principais                                                    | CAM-107, THI-087             | P2  | Cypress    | Amostragem; não é prova total de AA (ver 1.2)                  |
| CON-068 | Mobile ~360px: catálogo, produto, carrinho, checkout, conta e admin sem rolagem horizontal           | CAM-108, THI-088             | P1  | Playwright | Projetos de dispositivo dele; promovido de P2                  |
| CON-069 | Zoom 200% não quebra o checkout                                                                      | CAM-112                      | P2  | Playwright | Viewport/fonte emulados                                        |
| CON-070 | API inalcançável = demo rotulada com retry; API 500 = erro honesto, sem demo                         | CAM-113/114, THI-014/015     | P1  | **Ambos**  | Simulação de rede é showcase comparável das duas ferramentas   |
| CON-071 | Auth com API fora: erro honesto, nunca login simulado                                                | CAM-115, THI-094             | P0  | Cypress    | Simulação de rede no fluxo de login                            |
| CON-072 | Latência/vazio: loading anunciado, sem duplo envio, foco retido                                      | CAM-053/116, THI-016/089     | P1  | Playwright | Delay controlado via rota                                      |
| CON-073 | Reload no meio do checkout e sessão expirando no meio da compra retomam sem perder carrinho          | CAM-120/122                  | P1  | Cypress    | Só Camila cenarizou                                            |
| CON-078 | `data-testid` único por tela, listas com slug                                                        | CAM-109                      | P2  | Cypress    | Contrato de testabilidade do projeto, varredura de DOM         |
| CON-079 | Preço/data/plural formatados por idioma sem mudar valor; título/breadcrumb acompanham                | CAM-019/110                  | P2  | Cypress    | Formatação é tela                                              |

### Contrato, protocolo e segurança observável

| ID      | Cenário consolidado                                                                                                                                            | Refs                     | Pri | Destino  | Por quê                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | --- | -------- | -------------------------------------- |
| CON-074 | Contrato de erro estável e status certos; JSON malformado, content-type errado, corpo gigante, rota/método errados; **regressão do corpo vazio JSON (ACH-U2)** | CAM-117/118, THI-091/093 | P1  | API puro | Nenhum 500 por entrada inválida        |
| CON-075 | CORS só para origem permitida; POST cross-origin recusado (CSRF)                                                                                               | CAM-086, THI-092         | P1  | API puro | Thiago não cenarizou CSRF; Camila sim  |
| CON-076 | Headers de cache/segurança em respostas privadas                                                                                                               | ACH-U6                   | P2  | API puro | **Bloqueado** até decisão sobre ACH-U6 |
| CON-077 | Rate-limit em forgot/register                                                                                                                                  | ACH-U8                   | P2  | API puro | **Bloqueado** até decisão sobre ACH-U8 |

### Manual-exploratório (não automatizar agora)

| ID      | Cenário                                                                                              | Refs               | Pri | Destino | Por quê                                       |
| ------- | ---------------------------------------------------------------------------------------------------- | ------------------ | --- | ------- | --------------------------------------------- |
| CON-080 | Leitor de tela real (NVDA/VoiceOver) em compra e correção de erro                                    | CAM §4.4, THI §4.4 | P1  | Manual  | Automação confere atributo, não experiência   |
| CON-081 | Julgamento visual: temas, mobile em aparelho real, qualidade dos textos EN/PT, avisos de teto/preço  | CAM §4.4, THI §4.4 | P2  | Manual  | Olho humano; alimenta ACH-U3                  |
| CON-082 | Expiração real de sessão/token e duração do lockout                                                  | CAM §4.4, THI §6.3 | P2  | Manual  | Sem relógio controlado, não fingir com espera |
| CON-083 | Exploratório livre por feature + passada de UI renderizada antes da suíte; carrinho local corrompido | NOVO               | P1  | Manual  | Fecha a trava nº 1 do veredito                |

### Contagens da matriz

**84 cenários consolidados** (a partir de 217 entradas CAM+THI).

| Prioridade | Qtd |
| ---------- | --- |
| P0         | 30  |
| P1         | 39  |
| P2         | 15  |

| Destino                        | Cenários | Implementações              |
| ------------------------------ | -------- | --------------------------- |
| Cypress                        | 21       | 21                          |
| Playwright                     | 17       | 17                          |
| Ambos (duplicação intencional) | 6        | 12                          |
| API puro                       | 36       | 36                          |
| Manual-exploratório            | 4        | 0                           |
| **Total**                      | **84**   | **86 testes automatizados** |

Leitura honesta dos números: são 30 comportamentos P0 distintos (contra 75 entradas P0
somadas nos dois documentos, a maioria duplicada). A proporção continua alta (36%)
porque a consolidação cortou sobretudo P1/P2 repetidos — mas agora cada P0 é dinheiro,
estoque, isolamento ou brecha, sem navegação feliz disfarçada, e o recorte inicial da
decisão 4 (seção 6) é que define a fila real da primeira semana. API puro é o maior bloco (36/84) de propósito: é onde a matriz fina mora,
rápida e sem flake. A duplicação intencional são só 6 jornadas (CON-012, 016, 023, 024,
028, 070) — merge, indisponível, retorno pós-login, compra feliz, PAN e demo × erro:
exatamente onde comparar Cypress e Playwright rende conversa de entrevista. Todo o resto
tem um dono; quem duplicar fora dessa lista em review eu devolvo.

**Onde mora o "API puro"** é decisão do Matheus (seção 6). Minha recomendação: na fase
Cypress, dentro da própria suíte Cypress via `cy.request` (JS), porque é a suíte que
nasce primeiro e o Matheus defende Cypress em entrevista; quando o Playwright entrar, ele
**não** reescreve os 36 — consome os mesmos cenários como referência e só duplica os 6
intencionais. Suíte de API separada em outra stack é custo de manutenção sem ganho aqui.

---

## 5. Veredito sobre dados e isolamento

**Aprovado com ressalvas.** A proposta dos dois — **dado único por teste + purge por ID
como base; namespace `x-test-run-id` só como camada extra para catálogo controlado** — é
a certa, e é a que o Matheus defende em entrevista porque é a que funciona em sistema que
não tem header de teste. Interceptar requisição é padrão de mercado; fingir que injetar
header de namespace não muda o comportamento observado, não é. Os dois disseram isso com
as palavras certas.

Ressalvas que eu exijo registradas (não são opcionais):

1. **Conflito com o `AGENTS.md`.** O projeto hoje manda isolar workers pelo header. Se o
   Matheus aprovar a proposta, o `AGENTS.md` muda no mesmo PR — convenção e prática não
   podem divergir em silêncio.
2. **Segurança e concorrência rodam no namespace padrão, compartilhado, de propósito**
   (CON-021, CON-034, CON-036, CON-042, CON-053). Isolar esses testes esconde exatamente
   o vazamento/colisão que eles caçam. Camila e Thiago concordam; vira regra escrita na
   suíte, não preferência de quem escreve o teste.
3. **Pelo menos um smoke no mundo compartilhado** (catálogo + compra com dados únicos, sem
   namespace) em toda execução. Se só passa com namespace, é achado de isolamento do
   produto, não motivo para apertar o namespace — frase da Camila que eu assino.
4. **Purge que falha não é silencioso.** `afterEach`/fixture que engole erro de purge
   acumula lixo e mascara vazamento. Purge falhou = teste marcado, resíduo identificado
   pelo prefixo único. E como processo pode morrer antes do teardown, precisa de uma
   limpeza periódica por prefixo (janitor) — nunca reset global em suíte paralela.
5. **Unicidade sem aleatoriedade solta.** E-mail/slug únicos por execução+worker+teste,
   determinísticos o bastante para reproduzir falha (o `AGENTS.md` proíbe aleatoriedade
   sem seed). Retry do mesmo teste não pode colidir consigo mesmo.
6. **Header injetado é visível no teste.** Se um teste de UI usa namespace, isso aparece
   no nome/fixture — quem lê sabe que aquela loja fala com um universo de teste. E
   cenários de CORS/CSRF/cookie (CON-044, CON-075) rodam **sem** interceptação que
   reescreva a requisição, senão o teste prova o intercept, não a loja.
7. **Catálogo compartilhado não se muta.** Quem mexe em preço/estoque cria o próprio
   produto; contagem/paginação/sequência exatas só em namespace controlado (CON-008,
   CON-037). Cenário de lockout usa e-mail próprio — e se um dia houver rate-limit por IP
   (ACH-U8), a suíte precisa saber para não se autobloquear em paralelo.
8. **`storageState`/sessão cacheada só para persona somente-leitura.** Quem muta conta,
   carrinho ou pedido tem sessão própria do teste (ressalva do Thiago, correta).

E o registro que os dois fizeram e eu reforço: **isto é proposta para o Matheus aprovar,
não decisão tomada.** Nenhum teste nasce assumindo namespace em tudo nem em nada antes
do aval dele.

---

## 6. Decisões que precisam do aval do Matheus antes do Cypress

Em ordem de bloqueio — as quatro primeiras travam o primeiro teste:

1. **Isolamento**: aprova dado único + purge por ID como base e namespace só para catálogo
   controlado (seção 5)? Se sim, autoriza emendar o `AGENTS.md` que hoje manda o contrário?
2. **Passada de UI renderizada antes da suíte** (trava nº 1): fazemos a sessão exploratória
   manual dos fluxos P0 de tela, ou você aceita automatizar UI ainda não observada?
3. **ACH-U1 (idempotência silenciosa)** e **ACH-U2 (corpo vazio JSON derruba logout)** —
   os dois médios: corrigir a loja antes, ou aceitar como regra e testar o comportamento
   atual? Minha recomendação: corrigir os dois; são baratos e são os achados que mais
   pesam numa entrevista.
4. **Escopo P0 inicial do Cypress**: proponho começar pelos P0 de destino Cypress/Ambos
   (CON-012, 015, 016, 023, 024, 028, 038, 060, 071) + API puro P0 que os sustenta, e só
   depois P1. Você aprova esse recorte ou quer a suíte inteira de uma vez?
5. **Duplicação intencional**: aprova as 6 jornadas em Cypress+Playwright e o resto com
   dono único? E o API puro morando na suíte Cypress via `cy.request` nesta fase?
6. **Achados baixos — corrigir, aceitar ou documentar**, um a um: ACH-U3 (sinal de teto),
   ACH-U4 (restore fantasma), ACH-U5 (e-mail divergente), ACH-U6 (headers), ACH-U7
   (limites não documentados, incl. preço zero), ACH-U8 (rate-limit), ACH-U9 (senha de
   espaços), ACH-U10 (consistências menores). Os bloqueados na matriz (CON-020, 033, 076, 077) esperam isso.
7. **Perguntas de produto do Thiago**: pedido sem ciclo de vida (sem cancelamento/status
   de envio), sem cupom/imposto, um endereço salvo — escopo fechado do portfólio ou
   roadmap? E o limiar de "últimas unidades" (CON-009) e o comportamento do link antigo
   de slug (CON-010): qual é a regra?

---

_Próximo passo: Matheus decide a seção 6. Com o aval, Camila ataca o Cypress pelo recorte
P0 da decisão 4, Thiago espera a vez dele com a mesma matriz — ninguém automatiza cenário
bloqueado nem duplica fora das 6 jornadas intencionais._
