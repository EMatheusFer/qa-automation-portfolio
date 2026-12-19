# Relatório — Pente fino caixa-preta de QA (antes de automatizar)

Data: 2026-12-18 · Ordem e palavra final: Matheus Ferreira · Pente fino Cypress: Camila Rocha ·
Pente fino Playwright: Thiago Santos · Revisão e matriz consolidada: Bruno Carvalho ·
Relatório: Lucas Mendes

Matheus, este relatório explica, em linguagem simples, o que a equipe fez nesta rodada, o que
encontrou e — o mais importante — **as 7 decisões que precisam do seu aval antes de a Camila
escrever o primeiro teste Cypress**. Você pode aprovar o conjunto inteiro ("segue com as
recomendações") ou ajustar item a item; cada decisão vem numerada, com a recomendação da equipe
e o motivo.

> **O que NÃO aconteceu nesta rodada, para ficar cristalino:** nenhuma automação foi escrita
> (zero linhas de Cypress ou Playwright) e nenhum código da loja foi alterado. Foi só análise:
> três documentos novos em `docs/qa/` e este relatório. A automação só começa depois da sua
> aprovação, começando pelo Cypress, como você definiu.

## 1. A nova mentalidade: caixa-preta de verdade

### O que mudou

Até aqui, quem construía a loja também escrevia os testes dela, olhando o código por dentro.
Você mudou a regra: Camila e Thiago trabalharam como **QA de fora** — proibidos de ler o código
da aplicação para decidir o que testar. As únicas fontes permitidas foram:

1. **Conhecimento de mercado**: como um e-commerce sério se comporta (o que Amazon, Stripe,
   Shopify e cia. fazem com carrinho, estoque, checkout, sessão).
2. **Documentação pública** do projeto (o README, que é o "contrato" que qualquer pessoa de
   fora pode ler).
3. **Comportamento observável**: rodar a loja e usar como cliente de verdade — clicar (via
   requisições), mandar pedidos para a API, ver o que volta na tela, no status HTTP e nos
   dados. Igual a um cliente real, que não sabe (nem quer saber) como a loja é feita por dentro.

E a regra de ouro que você ditou: **se o comportamento observado diverge da regra de mercado,
isso vira achado para você decidir — nunca afrouxamos o teste para caber no comportamento
atual.** Teste que nasce aceitando o que o sistema faz hoje não testa nada; só carimba.

### Por que isso é forte numa entrevista (especialmente na gringa)

Pense no que um entrevistador sênior quer saber: "se eu te der um sistema que você nunca viu,
você sabe o que testar?" Quem só testa olhando o código prova que sabe ler código. Quem faz
caixa-preta prova que sabe **pensar em risco**: onde o dinheiro pode vazar, onde o estoque pode
furar, onde um usuário pode ver dado do outro — sem precisar que ninguém explique o sistema.

Exemplo concreto do que você vai poder contar: "Antes de automatizar, fizemos um pente fino
caixa-preta com duas pessoas independentes. Elas exploraram a API de verdade, inclusive
concorrência — dois compradores disputando a última unidade, dez cliques paralelos no carrinho,
duplo envio no checkout — e encontraram dois problemas médios que nenhum teste unitário tinha
pegado, porque os testes de dentro testavam o que o código _queria_ fazer, não o que o mercado
_espera_." Isso é conversa de QA sênior, não de "escrevedor de script".

Outro ponto honesto: caixa-preta também tem limite, e a equipe declarou o limite em vez de
esconder — ninguém renderizou a tela num navegador nesta rodada (detalhe na seção 6). Saber
dizer onde a sua evidência termina também é sinal de maturidade em entrevista.

## 2. O que Camila e Thiago fizeram, independentemente

Os dois receberam a mesma ordem, trabalharam **separados, sem ver o documento um do outro**, e
entregaram:

|                       | Camila Rocha (Cypress)                                                 | Thiago Santos (Playwright)                                                                         |
| --------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Documento             | `docs/qa/pente-fino-camila-cypress.pt-BR.md`                           | `docs/qa/pente-fino-thiago-playwright.pt-BR.md`                                                    |
| Cenários levantados   | 122                                                                    | 95                                                                                                 |
| Achados exploratórios | 8                                                                      | 8                                                                                                  |
| Estilo                | Cobertura larga: matrizes finas de admin, conta, rede e acessibilidade | Mais enxuto, classifica cada cenário por tipo e separou as perguntas de produto numa seção própria |

Cada um mapeou as jornadas ponta a ponta (visitante, cliente, admin e jornadas de falha),
escreveu as regras de mercado por domínio (catálogo, carrinho, checkout, pedidos, conta,
autenticação, admin, idioma/tema/acessibilidade, erros de rede), listou os cenários com
prioridade por risco e **oráculo observável** (como saber que passou sem olhar código — ver
glossário), propôs o que fica com a própria ferramenta e o que vai para a outra, e explorou a
loja rodando de verdade, com evidência (status e resposta de cada sonda).

### Onde concordaram — e por que isso vale ouro

- **As regras de mercado são praticamente as mesmas nos dois documentos.** Sinal de que o
  modelo mental de e-commerce está certo, não de cópia.
- **Sete achados foram encontrados pelos dois, separadamente**: idempotência silenciosa, corpo
  vazio JSON derrubando o logout, teto de estoque sem sinal, linha fantasma no restore, e-mail
  divergente no checkout, headers ausentes e limites não documentados. Quando duas pessoas
  independentes tropeçam no mesmo problema, não é opinião — é fato reproduzível.
- **A estratégia de dados chegou à mesma conclusão pelos dois caminhos** (seção 5).
- **Nenhum dos dois achou falha em dinheiro, estoque, autenticação ou isolamento entre
  usuários** — incluindo nas sondas de concorrência. O núcleo da loja está são; os achados são
  de contrato, sinalização e robustez. O Bruno conferiu e assinou embaixo.

### Onde divergiram — e o julgamento do Bruno

- **Severidade dos dois achados médios**: a Camila classificou mais leve (média-baixa e baixa),
  o Thiago mais pesado (média nos dois). O Bruno deu razão ao Thiago nos dois casos (motivos na
  seção 4).
- **Granularidade**: a Camila cobre mais borda (122 cenários); o Thiago classifica melhor. A
  matriz final usa a cobertura dela com a disciplina dele.
- **Segurança observável**: a Camila foi mais completa (CSRF, matriz de autorização inteira,
  sessão expirando no meio da compra); o Thiago não cenarizou CSRF.
- **Concorrência**: o Thiago pegou dois casos que ela não cenarizou — compra com vários itens
  sendo tudo-ou-nada (um item sem estoque não pode baixar o estoque dos outros) e a rede caindo
  no meio da fusão do carrinho no login. Ela pegou as adições paralelas ao carrinho, que ele
  não cenarizou.
- **Só a Camila achou**: falta de limite de tentativas em "esqueci a senha" e cadastro; contrato
  incompleto (e-mail obrigatório no endereço, formato da chave de idempotência); `data-testid`
  único; zoom de 200%.
- **Só o Thiago achou**: senha só de espaços aceita; campo `"state":""` vazio em vez de
  ausente; slug aceito no lugar do id do produto em silêncio; método HTTP errado devolvendo
  404 em vez de 405; compra completa só com teclado; e as perguntas de escopo de produto.

O Bruno também corrigiu os dois onde precisava: **oráculos fracos** (cenário do tipo "mostra
erro **ou** aviso" passa com qualquer comportamento mais ou menos — não prova nada),
**prioridade inflada** (P0 era um terço das listas; se tudo é urgente, nada é) e **lacunas**
que nenhum dos dois pegou — a mais séria: ninguém tinha cenarizado que a API de teste
(`/api/test/*`) e o header de namespace precisam estar desligados fora do ambiente de teste,
porque é a superfície mais perigosa do sistema (cria admin, apaga dados).

## 3. A matriz consolidada: de 217 cenários para 84

Somando os dois documentos são 217 cenários, mas a maioria é o mesmo comportamento descrito
duas vezes com nomes diferentes — esperado, já que trabalharam independentes. Automatizar os
217 seria pagar duas vezes pelo mesmo teste. O Bruno consolidou tudo numa **matriz única de 84
cenários** (`docs/qa/revisao-bruno-matriz-consolidada.pt-BR.md`, seção 4), cada um com dono,
prioridade final e o porquê.

**Por prioridade** (P0 = dinheiro, estoque, isolamento ou brecha; P1 = jornada principal ou
regra que o cliente percebe; P2 = borda e polimento):

| Prioridade | Quantidade |
| ---------- | ---------- |
| P0         | 30         |
| P1         | 39         |
| P2         | 15         |
| **Total**  | **84**     |

**Por destino** (quem automatiza o quê):

| Destino             | Cenários                                                                   | O que significa                                                                                           |
| ------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Cypress             | 21                                                                         | Jornada do usuário na tela, com a rede capturada e conferida                                              |
| Playwright          | 17                                                                         | Onde ele é estruturalmente melhor: vários usuários/abas, celular, teclado real                            |
| Ambos               | 6                                                                          | Duplicação **intencional** nas duas ferramentas (abaixo)                                                  |
| API puro            | 36                                                                         | Sem navegador: manda requisição e confere a resposta. Rápido e sem instabilidade                          |
| Manual-exploratório | 4                                                                          | Não automatizar agora: leitor de tela real, julgamento visual, expiração real de sessão, exploração livre |
| **Total**           | **84 cenários → 86 testes automatizados** (os 6 "ambos" contam duas vezes) |                                                                                                           |

Três leituras honestas desses números:

1. **API puro é o maior bloco (36 de 84) de propósito.** Matriz fina de validação (quantidade
   inválida, endereço por país, cartão vencido, fronteira do frete no centavo) não precisa de
   tela para ser provada — na tela ela só fica mais lenta e mais instável. Tela a gente usa
   onde a tela é o comportamento: foco, anúncio para leitor de tela, fusão do carrinho,
   compra feliz.
2. **A duplicação intencional é só em 6 jornadas**: fusão do carrinho no login, item
   indisponível no carrinho, visitante que loga e volta ao checkout, compra feliz completa,
   número do cartão nunca saindo do navegador, e API fora do ar (demo rotulada × erro honesto).
   São exatamente os lugares onde comparar "como o Cypress faz" com "como o Playwright faz"
   rende conversa de entrevista — que é o objetivo do portfólio. Todo o resto tem um dono só;
   quem duplicar fora dessa lista, o Bruno devolve no review.
3. **30 P0 continua sendo bastante (36% da matriz)**, mas agora cada P0 é dinheiro, estoque,
   isolamento ou brecha de verdade — sem "navegação feliz" disfarçada de urgência. E a fila
   real da primeira semana não é os 30: é o recorte da decisão 4.

## 4. Os achados: 10 no total, 2 médios em destaque

Juntando os 8 + 8 e tirando duplicação, são **10 achados unificados: 0 altos, 2 médios, 6
baixos, 1 baixo/informativo e 1 informativo**. Nenhum toca dinheiro cobrado errado, estoque
negativo, login furável ou vazamento entre usuários.

### Achado médio 1 — A "segunda compra" que finge que deu certo (idempotência silenciosa)

Primeiro o conceito, com exemplo da vida real: quando você clica duas vezes em "confirmar
compra" ou a rede cai e o navegador tenta de novo, o sistema precisa garantir **um pedido só**.
A técnica de mercado chama-se idempotência: o cliente manda uma chave única
(`Idempotency-Key`) e, se a mesma chave chegar de novo, o servidor devolve o pedido já criado
em vez de criar outro. Até aí, nossa loja faz certo — os dois testaram e funciona.

O problema é o passo seguinte: **reusar a mesma chave com uma compra diferente**. Exemplo
concreto do que a Camila fez: comprou com a chave K entregando numa cidade; repetiu a chave K
mudando a cidade para Dallas. O mercado (o Stripe é a referência) responde com **erro
explícito**: "essa chave já foi usada com outros dados". Nossa loja respondeu **200 (sucesso)
com o pedido antigo**, sem nenhum aviso. Ou seja: o cliente acha que comprou para Dallas, mas a
segunda compra **nunca aconteceu** — e o carrinho novo continua lá, intacto, como se nada
tivesse sido tentado.

Não há cobrança dupla nem baixa dupla de estoque (por isso não é alto), mas é **sucesso fingido
numa operação de dinheiro** — exatamente o caso que um entrevistador sênior explora para ver se
o QA entende idempotência de verdade ou só decorou a palavra.

### Achado médio 2 — Logout que falha em silêncio e deixa a sessão viva (corpo vazio JSON)

Clientes HTTP comuns (fetch, axios e cia.) costumam mandar o cabeçalho
`Content-Type: application/json` em toda requisição, mesmo nas que não têm corpo — como
"deslogar" ou "remover item". Nossa API, ao receber esse cabeçalho com corpo vazio, responde
**400 (erro)** em vez de executar a ação.

Nos "remover" isso seria só chato (severidade baixa). O problema é o **logout**: a pessoa clica
em sair, a requisição falha, e **a sessão continua válida no servidor** — quem pegar aquele
navegador depois continua logado na conta dela. Logout é ação de segurança; falhar em silêncio
é o pior jeito de falhar. A correção é barata (o leitor de JSON aceitar corpo vazio), e foi por
isso que o Bruno subiu a severidade para média, dando razão ao Thiago.

### Os baixos, resumidos (detalhe e decisão na decisão 6)

- **Teto de estoque sem sinal**: pedir 99 de um produto com 24 em estoque devolve sucesso com
  24, sem avisar que limitou. A quantidade final dá para perceber, mas o cliente pode achar que
  levou 99. (Se a tela também não avisa, vira problema de experiência mais sério — a passada de
  UI da decisão 2 confirma.)
- **Linha fantasma no restore**: dá para "desfazer a remoção" de um item que nunca foi
  removido, até de produto que não existe; a linha conta no ícone do carrinho e bloqueia o
  checkout até ser removida. Está documentado e justificado (só afeta o próprio carrinho, nunca
  é cobrado) — é confirmar se a decisão continua valendo.
- **E-mail divergente no checkout**: logado com um e-mail, dá para fechar o pedido com e-mail
  de terceiro, embora o README diga que o e-mail vem sempre da sessão. Pode ser legítimo
  (presente), mas hoje a tela e a API contam histórias diferentes.
- **Headers de proteção ausentes**: respostas privadas (conta, pedidos) sem
  `Cache-Control: no-store` e API sem headers de segurança. Localmente o risco é baixo; com
  cache compartilhado no meio, dado de conta cacheável vira problema.
- **Limites não documentados**: quantidade máxima 99, preço zero proibido, e-mail obrigatório
  no endereço e formato da chave de idempotência — nada disso está no contrato público; quem
  consome a API pelo README tropeça. Preço zero ainda é pergunta de produto (brinde? promoção?).
- **Sem limite de tentativas em "esqueci a senha" e cadastro**: 20 pedidos de reset e 10
  cadastros seguidos, todos aceitos. O login tem bloqueio exemplar; o reset sem limite vira
  spam quando houver envio de e-mail de verdade.
- **Senha só de espaços aceita**: 8 espaços passam na regra "mínimo 8 caracteres". É senha
  fraca disfarçada de válida.
- **Consistências menores**: campo de estado vazio em vez de ausente, slug aceito no lugar do
  id do produto em silêncio, método HTTP errado devolvendo 404 em vez de 405. Leniência não
  documentada vira dependência escondida.

Um registro de justiça: o Thiago tinha apontado "nome com `<script>` gravado cru" como achado,
e o Bruno **rebaixou para não-achado** — gravar o texto como veio e escapar na hora de exibir é
o comportamento correto; o risco mora na tela, e isso virou cenário de teste (XSS armazenado,
P0), não divergência.

## 5. Isolamento de dados: a proposta honesta (e o conflito com a regra atual)

Este é o ponto que você já tinha farejado quando questionou se injetar header era "padrão de
mercado". Camila e Thiago chegaram, independentes, à mesma proposta — e ela é honesta:

**A base é dado único por teste + purge por ID** (o padrão da sua empresa): cada teste cria o
que usa com identidade própria (usuário com e-mail único daquela execução, produto próprio
quando mexe em preço/estoque), monta o cenário por requisição em vez de clicar pela tela, e no
fim apaga **só o que ele mesmo criou, pelo ID** — mesmo se o teste falhar no meio. Assim, mil
testes rodando em paralelo não colidem, porque nenhum usa o dado do vizinho. E o principal:
**isso funciona em qualquer sistema do mercado**, inclusive nos que não têm nenhum recurso
especial de teste. É o que você defende em entrevista sem depender de muleta.

**O namespace (`x-test-run-id`) vira só camada extra**, para o pouco que dado único não
resolve: cenário que precisa de catálogo controlado (loja vazia, tudo esgotado) ou contagem
exata. Interceptar requisição para injetar esse header é técnica comum; o que **não** é honesto
é fingir que isso não muda o comportamento observado — o teste passa a falar com um "universo
paralelo" que o cliente real nunca vê. Por isso as travas do Bruno:

- Teste de **vazamento entre usuários e disputa de última unidade roda no mundo compartilhado,
  de propósito** — isolar esses testes esconderia exatamente o bug que eles caçam.
- Pelo menos um **smoke no mundo compartilhado** em toda execução. Frase da Camila que o Bruno
  assinou: "se só passa com namespace próprio, é achado de isolamento do produto, não motivo
  para apertar o namespace".
- **Purge que falha não é silencioso**: limpeza que engole erro acumula lixo e mascara
  vazamento.
- Nada de reset global em suíte paralela (apagar o mundo inteiro enquanto o vizinho testa é a
  receita clássica de teste instável).

**O conflito**: o `AGENTS.md` do projeto hoje manda o contrário — "workers paralelos isolam
dados pelo header `x-test-run-id`". A equipe concorda com a proposta nova, mas convenção e
prática não podem divergir em silêncio: se você aprovar, o `AGENTS.md` é emendado no mesmo PR
que inaugurar a suíte. É a decisão 1.

## 6. As ressalvas do Bruno (aprovado, mas com três travas)

O veredito foi **aprovado com ressalvas, sem retrabalho grave** — ninguém refaz pente fino. Mas
três travas antes do primeiro teste:

1. **Ninguém viu a tela.** Camila e Thiago exploraram a API de verdade (centenas de
   requisições, incluindo concorrência), mas **não renderizaram a interface num navegador**.
   Todo cenário de tela — foco do teclado, anúncio para leitor de tela, demo rotulada, fusão
   do carrinho a partir do navegador, retorno pós-login, tema sem piscar — nasceu do README e
   da regra de mercado, não de observação. Automatizar tela que ninguém viu é codificar
   suposição: se a tela divergir, não saberemos se é bug ou se o cenário nasceu errado. Antes
   da suíte, uma passada exploratória curta e manual na UI renderizada, confirmando os fluxos
   P0 de tela — ou você aceita o risco explicitamente. É a decisão 2.
2. **Achado sem decisão não vira teste.** Cenário com esperado "conforme a decisão do Matheus"
   ou "erro **ou** aviso" não é testável hoje: qualquer comportamento passa. Os cenários
   afetados estão marcados como bloqueados na matriz e só entram na suíte depois que você
   decidir corrigir ou aceitar cada achado. É o coração das decisões 3 e 6.
3. **O isolamento conflita com o `AGENTS.md`** (seção 5). É a decisão 1.

Além das travas, o Bruno deixou correções que Camila e Thiago aceitam como emenda aos
documentos deles (oráculos fracos, prioridades, lacunas) — em vez de cada um consertar o seu
por conta própria e os documentos divergirem de novo.

## 7. As 7 decisões que precisam do seu aval

Em ordem de bloqueio: as quatro primeiras travam o primeiro teste Cypress. Para cada uma, a
recomendação da equipe e o motivo — aprove o conjunto ou ajuste item a item.

### Decisão 1 — Isolamento: dado único + purge por ID como base?

**Pergunta:** você aprova a proposta da seção 5 (base = dado único + purge por ID; namespace só
como camada extra para catálogo controlado) e autoriza emendar o `AGENTS.md`, que hoje manda
isolar pelo header?

**Recomendação da equipe: aprovar e emendar.** Motivo: é o padrão da sua empresa, funciona em
sistema sem header de teste (ou seja, é defensável em qualquer entrevista), e namespace em tudo
esconderia justamente vazamento e colisão — os bugs mais caros. O header continua existindo,
mas como ferramenta pontual e visível no teste, não como fundação.

### Decisão 2 — Passada manual na tela antes da suíte?

**Pergunta:** fazemos uma sessão exploratória manual curta na UI renderizada, confirmando os
fluxos P0 de tela, ou você aceita automatizar tela ainda não observada?

**Recomendação da equipe: fazer a passada.** Motivo: é barata (uma sessão), confirma de quebra
se a tela avisa o teto de estoque (achado baixo que pode subir de severidade) e evita a Camila
escrever teste contra uma tela imaginada — retrabalho e discussão "é bug ou cenário errado?"
depois. Se você preferir velocidade e aceitar o risco, a equipe registra a aceitação e segue.

### Decisão 3 — Os dois achados médios: corrigir a loja ou aceitar como regra?

**Pergunta:** idempotência silenciosa (achado médio 1) e corpo vazio JSON derrubando o logout
(achado médio 2) — corrigimos a loja antes de automatizar, ou aceitamos o comportamento atual
e o teste trava ele como está?

**Recomendação da equipe: corrigir os dois.** Motivo: são correções baratas, são os achados que
mais pesam numa entrevista (sucesso fingido em dinheiro e logout que não desloga são histórias
que entrevistador sênior adora destrinchar — melhor contar como "achamos e corrigimos" do que
"achamos e aceitamos"), e teste escrito sobre comportamento errado vira carimbo do erro.

### Decisão 4 — Escopo inicial do Cypress: recorte P0 ou suíte inteira?

**Pergunta:** a Camila começa pelos P0 de destino Cypress/Ambos — fusão do carrinho no login,
subtotal só de disponíveis, item indisponível, retorno pós-login, compra feliz, cartão nunca
saindo do navegador, cadastro que já loga, XSS armazenado e login com API fora — mais os P0 de
API puro que sustentam esses fluxos, e só depois os P1? Ou você quer a suíte inteira de uma vez?

**Recomendação da equipe: recorte P0 primeiro.** Motivo: entrega valor cedo (a jornada que o
portfólio existe para mostrar, rodando e verde no CI), valida a estratégia de dados num
conjunto pequeno antes de escalar para 80+ testes, e mantém a fila com ordem — P0 que é tudo
não prioriza nada.

### Decisão 5 — Duplicação intencional e onde mora o "API puro"?

**Pergunta:** você aprova as 6 jornadas duplicadas em Cypress + Playwright (resto com dono
único) e o bloco de API puro morando, nesta fase, dentro da própria suíte Cypress via
`cy.request`?

**Recomendação da equipe: aprovar os dois.** Motivo: as 6 duplicações são o material de
comparação que rende entrevista; duplicar o resto é custo dobrado de manutenção. E API puro na
suíte Cypress porque ela nasce primeiro e é a ferramenta que você defende primeiro — quando o
Playwright entrar, ele não reescreve os 36, só duplica as 6 jornadas intencionais. Suíte de API
separada em outra stack é manutenção extra sem ganho aqui.

### Decisão 6 — Achados baixos: corrigir, aceitar ou documentar, um a um?

**Pergunta:** para cada achado baixo da seção 4, qual é o destino? Os cenários bloqueados na
matriz (restore fantasma, headers, rate-limit) esperam essa resposta.

**Recomendação da equipe, item a item:**

- **Teto de estoque sem sinal** — corrigir o sinal (a resposta dizer que limitou), depois da
  passada de UI confirmar o que a tela faz hoje. Motivo: cliente achar que levou 99 e receber
  24 é reclamação certa em loja real.
- **Restore fantasma** — aceitar e documentar como decisão (já está justificado: só o próprio
  carrinho, nunca cobrado), e o teste trava o comportamento documentado. Motivo: risco baixo e
  a justificativa é defensável; o que não pode é ficar sem decisão registrada.
- **E-mail divergente no checkout** — forçar o e-mail da sessão, como o README já promete.
  Motivo: tela e API contando histórias diferentes é o tipo de inconsistência que revisor de
  portfólio aponta; presente para terceiro é feature que ninguém pediu.
- **Headers de cache/segurança** — corrigir (adicionar `Cache-Control: no-store` nas respostas
  privadas e os headers básicos). Motivo: barato, e é item clássico de checklist de segurança
  em entrevista.
- **Limites não documentados** — documentar quantidade máxima 99, e-mail obrigatório e formato
  da chave; preço zero, sua chamada de produto (recomendação: manter proibido e documentar —
  brinde/promoção é feature futura, não comportamento acidental).
- **Rate-limit em reset/cadastro** — corrigir com limite generoso, ou aceitar registrando que
  é demo local sem envio de e-mail. Recomendação: corrigir o reset pelo menos, porque é o que
  vira spam de verdade quando houver e-mail.
- **Senha só de espaços** — corrigir (recusar senha só de espaços). Motivo: uma linha de
  validação, e "senha de 8 espaços" é o tipo de borda que QA é pago para pegar.
- **Consistências menores** — documentar ou recusar as leniências (slug como id, estado vazio);
  404 para método errado é aceitável se for consistente e documentado. Motivo: leniência não
  documentada vira dependência escondida de quem consome a API.

### Decisão 7 — Perguntas de produto: escopo fechado ou roadmap?

**Pergunta:** pedido sem ciclo de vida (sem cancelamento, sem status de envio/entrega), sem
cupom, sem imposto e um único endereço salvo — isso é o escopo fechado do portfólio ou entra
depois? E duas regras pontuais: qual é o limiar de "últimas unidades" no produto (abaixo de
quantas unidades o aviso aparece?) e o que acontece com link antigo de produto cujo slug
mudou (redireciona para o novo ou mostra não-encontrado)?

**Recomendação da equipe: declarar escopo fechado por enquanto e definir as duas regras.**
Motivo: portfólio forte é o que está completo e bem testado, não o que promete feature pela
metade — numa entrevista, "escopo fechado de propósito, aqui está o porquê" vence "ainda não
fiz". Se um dia entrar cupom ou cancelamento, entra como fatia nova com pente fino próprio.
Para as regras pontuais: limiar de "últimas unidades" em 5 ou menos (padrão comum de mercado,
cria urgência sem gritar à toa) e link antigo redirecionando para o slug novo (link quebrado é
venda perdida; redirecionar é o comportamento que o mercado espera). Sem essas duas definições,
os cenários correspondentes não têm esperado exato para testar.

---

## Como ler os documentos completos

- `docs/qa/pente-fino-camila-cypress.pt-BR.md` — os 122 cenários e 8 achados da Camila, com
  evidências.
- `docs/qa/pente-fino-thiago-playwright.pt-BR.md` — os 95 cenários, 8 achados e perguntas de
  produto do Thiago.
- `docs/qa/revisao-bruno-matriz-consolidada.pt-BR.md` — a crítica do Bruno, os 10 achados
  unificados, a matriz de 84 cenários com dono e prioridade, o veredito de isolamento e as 7
  decisões na forma original.

**Próximo passo:** você decide a seção 7 (conjunto ou item a item). Com o aval, a Camila ataca
o Cypress pelo recorte P0 da decisão 4; o Thiago espera a vez dele com a mesma matriz. Ninguém
automatiza cenário bloqueado nem duplica fora das 6 jornadas intencionais.

## Glossário (termos em inglês que apareceram nesta rodada)

- **Black-box (caixa-preta)**: testar só pelo comportamento observável — tela, respostas da API,
  dados — sem ler o código por dentro. O oposto é white-box (caixa-branca), testar conhecendo a
  implementação.
- **Oracle (oráculo)**: a fonte da verdade que diz se o resultado está certo. "Oráculo
  observável" = dá para conferir sem olhar código: texto na tela, status HTTP, total recalculado
  na mão. Oráculo fraco é o que passa mesmo com bug (ex.: "mostra erro **ou** aviso").
- **Idempotency (idempotência)**: repetir a mesma operação não muda o resultado além da primeira
  vez. No checkout: clicar duas vezes ou tentar de novo após queda de rede cria **um** pedido
  só, graças à `Idempotency-Key` (chave única da tentativa).
- **Seed / purge**: seed é semear dados de teste (criar usuário, produto, carrinho) por
  requisição, sem clicar pela tela; purge é apagar depois **só o que o próprio teste criou**,
  pelo ID. Juntos, deixam cada teste independente e rodável em paralelo.
- **Namespace (`x-test-run-id`)**: um "universo paralelo" de dados identificado por um header
  (cabeçalho) na requisição. Isola workers, mas o cliente real nunca manda esse header — por
  isso é camada extra, não base.
- **Header**: informação extra que viaja junto da requisição ou da resposta HTTP (ex.:
  `Content-Type: application/json` diz "o corpo é JSON"; `Cache-Control: no-store` diz "não
  guarde isso em cache").
- **Payload**: o corpo da requisição/resposta — os dados em si (ex.: os itens do pedido, o
  endereço). "Tamper de payload" é adulterar esses dados no caminho para tentar pagar menos.
- **Status HTTP**: o código numérico da resposta. Os que apareceram: 200 sucesso, 201 criado,
  204 sucesso sem corpo, 400 pedido inválido, 401 não logado, 403 logado mas sem permissão,
  404 não encontrado, 405 método errado, 409 conflito (ex.: estoque insuficiente), 429 tentativas
  demais.
- **Merge (fusão)**: juntar o carrinho de visitante com o carrinho da conta no login, somando
  quantidades com teto de estoque, sem perder nem duplicar item.
- **Snapshot (foto)**: o pedido guarda uma cópia dos preços e do endereço do momento da compra;
  mudar o preço do produto depois não altera pedido antigo.
- **Oversell**: vender mais do que tem em estoque (dois compradores levam a última unidade).
  Nunca pode acontecer; um compra, o outro recebe recusa clara.
- **Lockout / rate-limit**: bloqueio após tentativas demais (login: 5 falhas travam por um
  tempo) / limite de frequência de uma ação (ex.: pedidos de reset de senha por minuto).
- **CSRF / CORS**: CSRF é um site malicioso tentar fazer seu navegador mandar uma ação logada
  sem você saber; CORS é a regra que diz quais origens (sites) podem chamar a API. Os dois são
  conferíveis de fora, sem ler código.
- **XSS armazenado**: texto com código malicioso (ex.: nome com `<script>`) gravado e depois
  executado na tela de quem abre a página. A defesa é exibir como texto, nunca como código.
- **PAN**: o número completo do cartão. Regra de mercado: ele nunca trafega para a nossa API —
  só os últimos 4 dígitos (last4) e dados não sensíveis.
- **Flake (teste instável)**: teste que passa e falha sem o código mudar, geralmente por
  colisão de dados, espera por tempo ou dependência de ordem. Dado único + purge por ID é o
  antídoto principal.
- **Smoke test**: teste rápido do caminho principal ("a loja abre e compra?") rodado sempre,
  para pegar quebra grossa cedo. O da seção 5 roda no mundo compartilhado, sem namespace.
- **Arrange**: a montagem do cenário antes da ação testada (criar usuário, encher carrinho).
  Feito por requisição, o teste fica rápido e a tela só é usada no que está sendo provado.
- **Aria-live / acessibilidade (a11y)**: região da tela que o leitor de tela anuncia quando muda
  (ex.: "item adicionado, carrinho com 3 itens"). Conferir o atributo é automatizável; a
  experiência real com leitor de tela continua sendo teste manual.
