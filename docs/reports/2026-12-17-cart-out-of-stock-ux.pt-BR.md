# Relatório — Indicativo de item sem estoque no carrinho e varredura de UX

Data: 2026-12-17 · Pedido: Matheus Ferreira · Varredura de UX: Sofia Almeida · Implementação: Diego Ferreira · Revisão: Bruno Carvalho (aprovado para publicar) · Relatório: Lucas Mendes

Branch `feat/cart-out-of-stock-indicator`. Este relatório explica, em
linguagem simples, o que mudou e por quê. Os termos novos em inglês
estão traduzidos no glossário no fim.

## O pedido do Matheus

Duas coisas, juntas na mesma branch:

1. **Indicativo claro no carrinho quando um produto não tem estoque**
   (ou não tem estoque suficiente, ou saiu do catálogo): a pessoa
   precisa entender o que aconteceu com aquele item e o que fazer,
   sem o item sumir em silêncio e sem ser cobrado.
2. **Uma varredura de UX do sistema inteiro** — olhar a loja toda
   (home, catálogo, página do produto, carrinho, checkout, conta,
   admin e formulários de login) seguindo boas práticas de
   e-commerce, e corrigir o que estivesse fora do padrão, mantendo a
   identidade monocromática em cinza e o dark mode (modo escuro).

## O que já existia (verificado antes de mexer)

- O carrinho já **mantinha o item indisponível visível**, marcado de
  forma genérica como "indisponível", **fora do subtotal** e nunca
  cobrado em silêncio. Isso já valia para visitante (carrinho salvo
  no navegador) e para conta logada (carrinho na API), incluindo o
  merge (junção) dos dois carrinhos no login.
- O checkout (fechamento da compra) já **recusava itens
  indisponíveis** com uma explicação.
- O cabeçalho já tinha o ícone do carrinho com contador, a saudação
  "Olá, Matheus" e o avatar com menu (relatório anterior), e a loja
  completa já estava no ar com **268 testes**.
- Ou seja: a regra de negócio estava certa. O que faltava era
  **clareza**: um selo genérico não dizia se o problema era "acabou
  o estoque", "só restam 2" ou "o produto saiu de linha" — e cada
  caso pede uma ação diferente da pessoa.

## O que mudou no carrinho

### Selo (badge) específico por estado, em inglês e português

Cada linha indisponível agora mostra um selo com o motivo exato, uma
frase explicando o que fazer e o total da linha como "— Não
incluído" (fora do subtotal, como já era):

| Estado                         | Selo EN         | Selo PT-BR      | Frase de explicação (PT-BR)                                     |
| ------------------------------ | --------------- | --------------- | --------------------------------------------------------------- |
| Estoque zerado                 | Out of stock    | Sem estoque     | "Sem estoque — remova ou deixe para depois; ele não é cobrado." |
| Quantidade maior que o estoque | Only X in stock | Só X em estoque | "Só restam X em estoque — diminua a quantidade para continuar." |
| Produto removido do catálogo   | Unavailable     | Indisponível    | "Este produto não é mais vendido — ele não é cobrado."          |

O X é o estoque real daquele momento (ex.: "Só 2 em estoque").

### Borda tracejada — nunca só cor

A linha indisponível ganhou **borda tracejada** (na linha e na
caixinha da imagem/iniciais), além do selo e da frase. Isso importa
porque nem todo mundo enxerga cor do mesmo jeito: o estado precisa
ser percebido pela forma e pelo texto, não só por uma cor diferente.
É uma regra de acessibilidade (WCAG: não usar cor como único meio de
passar informação). O texto continua com contraste alto nos dois
temas — nada é "apagado" com transparência.

### ARIA — o leitor de tela ouve o mesmo que a pessoa vê

ARIA é o conjunto de marcações que ajuda leitores de tela (software
que lê a tela em voz alta para quem não enxerga) a entender a página.
Na linha indisponível:

- a frase de explicação fica **ligada** à linha inteira, ao campo de
  quantidade e ao botão Remover (atributo `aria-describedby`): ao
  chegar em qualquer um deles pelo teclado, a pessoa ouve o motivo;
- o nome do produto continua sendo o título da linha
  (`aria-labelledby`);
- cada linha expõe seu estado de forma estável para teste
  (`data-availability`) e testids únicos com o slug do produto, como
  `cart-unavailable-badge-<slug>` e `cart-unavailable-<slug>`, além
  dos que já existiam (`cart-item-<slug>`, `cart-remove-<slug>` etc.).

### Checkout bloqueado, com o caminho de saída

Enquanto houver item indisponível, o botão de ir para o checkout
fica **bloqueado** e o resumo mostra um aviso acionável: quantos
itens estão indisponíveis, que eles não entram no subtotal e o que
fazer ("Remova-o ou diminua a quantidade para fechar a compra"). O
aviso também fica ligado ao botão para o leitor de tela, então quem
usa teclado entende por que o botão não funciona. O resumo ainda
separa a contagem ("3 disponíveis · 1 indisponível"), mostra o
progresso para frete grátis (a partir de US$ 75) e oferece
"Continuar comprando" mesmo com itens no carrinho. O contador do
cabeçalho conta **todas** as unidades, inclusive as indisponíveis —
elas continuam no carrinho; só o subtotal as exclui.

### Desfazer (undo) que restaura a linha exatamente como era

Remover um item (inclusive levando a quantidade a zero) agora mostra
um aviso com **Desfazer**, e o foco do teclado vai para a próxima
linha (ou para o título "carrinho vazio"), em vez de se perder. O
desfazer devolve a linha **exatamente como foi removida** — mesma
quantidade, mesmo estado indisponível se era o caso (ver correções
do Bruno abaixo). Para isso a API ganhou uma rota nova,
`POST /api/cart/items/:productId/restore`, usada só pelo desfazer da
conta logada; o carrinho de visitante já guardava a linha no
navegador.

### Redução de quantidade sempre aceita

Se a linha tem 5 unidades e só restam 2 em estoque, apertar o botão
de diminuir (o stepper, o controle − / +) leva direto para 2, e a
API aceita **qualquer redução** de uma linha que já existe, passo a
passo — reduzir nunca pode ser recusado, porque é justamente o
caminho para destravar o checkout. O que continua recusado é
**aumentar** acima do estoque. Repetir a mesma quantidade que a
linha já tem também vira sucesso sem efeito (útil se a rede falhar e
o pedido for repetido). No seletor de quantidade, as setinhas nativas
do navegador saíram (ficou campo de texto com teclado numérico no
celular) e, ao atingir o teto, aparece a dica "Máximo disponível: X".

## Varredura de UX da Sofia — achado → correção

A Sofia varreu a loja inteira comparando com referências conhecidas
de e-commerce e acessibilidade: **Baymard Institute** (pesquisa de
usabilidade de lojas online), **Nielsen Norman Group** (referência
clássica de usabilidade) e **WCAG 2.2 AA** (a norma de
acessibilidade web que o projeto já segue). Resumo do que foi achado
e corrigido:

| Área                  | Achado                                                                                                          | Correção                                                                                                                                                                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Adicionar ao carrinho | Clicar em "Adicionar" não dava retorno visível; erro era engolido em silêncio                                   | Botão mostra carregamento, confirmação visível e anunciada ao leitor de tela ("Adicionado…") com atalhos "Ver carrinho"/"Finalizar compra"; erro aparece em alerta ao lado da grade                                                                                |
| Cartão do produto     | Selo de estoque em todo cartão (ruído), rodapé desalinhado, descrição sem limite, avaliação sem escala          | Selo só para estoque baixo/zerado; botão vira "Sem estoque"; link cobre imagem + nome; rodapé alinhado; descrição limitada a 2 linhas; avaliação como "4,5/5"                                                                                                      |
| Checkout no celular   | Resumo ficava no fim da página; a pessoa preenchia sem ver o total                                              | Resumo recolhível no topo no celular e fixo na lateral no desktop; total dentro do botão de confirmar                                                                                                                                                              |
| Checkout — campos     | Sem máscara de cartão/validade; erro só no envio; sem campo de complemento                                      | Máscaras de cartão e validade; validação ao sair do campo já visitado; resumo de erros com links para cada campo inválido e foco nele; campo opcional "Complemento" (address line 2) de ponta a ponta; estado opcional onde não é postal                           |
| Checkout — envio      | Campos travavam de um jeito que derrubava o foco do teclado                                                     | Campos travam como somente leitura (readonly) durante o envio, sem perder o foco; erro do pedido recebe foco                                                                                                                                                       |
| Página do pedido      | Confirmação logo após a compra igual à consulta posterior                                                       | A página distingue "pedido confirmado" de uma visita posterior ao detalhe                                                                                                                                                                                          |
| Carrinho              | Remover era definitivo e sem retorno; contagem misturava disponíveis e indisponíveis; sem noção de frete grátis | Desfazer (undo) com foco gerenciado; contagem separada; progresso para frete grátis; estado de "atualizando" por linha                                                                                                                                             |
| Cabeçalho             | Slogan ocupava espaço no celular; página atual não era indicada; checkout com cabeçalho cheio                   | Slogan some no celular; item atual marcado (`aria-current`); cabeçalho reduzido no checkout (tema/idioma ficam onde estão)                                                                                                                                         |
| Catálogo no celular   | Filtros sempre abertos empurravam os produtos para baixo                                                        | Filtros recolhíveis com contagem de ativos, etiquetas (chips) removíveis, botão "Aplicar filtros" junto ao preço e foco no campo de preço inválido                                                                                                                 |
| Catálogo atualizando  | A grade "desbotava" (transparência) e o texto caía abaixo do contraste mínimo                                   | Sem desbotar: o estado de atualização é dito em texto e marcado para leitor de tela (`aria-busy`), mantendo contraste AA                                                                                                                                           |
| Admin                 | Abrir/fechar formulário perdia o foco; Excluir com mesmo peso visual de Editar; trocar o slug sem aviso         | Foco vai ao primeiro campo e volta ao botão que abriu; confirmação de exclusão foca em Cancelar (listado primeiro); Excluir discreto e afastado; aviso ao trocar slug; título de edição nomeia o produto; descrições em área de texto maior; estado vazio com ação |
| Login/cadastro        | Validação só de campo digitado; botão de recuperação genérico                                                   | Campo visitado valida ao sair (blur), erro só some quando fica válido; nota de campos obrigatórios em todos os formulários; botão diz "Solicitar redefinição de senha"                                                                                             |
| Base do design system | Textos fixos em inglês dentro de componentes; faltavam botão-link e área de texto                               | Textos movidos para o arquivo de mensagens EN/PT-BR; novos componentes `BaseLinkButton` e `BaseTextarea`; esqueleto de carregamento (skeleton) na página do produto                                                                                                |

## Itens só documentados — opinião ou decisão, sem mexer no código

Nem tudo que a varredura levantou virou mudança. Os itens abaixo
ficaram **registrados como opinião/decisão**, para o Matheus decidir
quando (e se) quiser — nada foi alterado neles nesta branch:

- **Tema/idioma mudam de lugar ao logar** (visitante: no cabeçalho;
  logado: dentro do menu do avatar). É **decisão do Matheus** da
  fatia anterior e foi mantida de propósito — não é defeito.
- **Textos técnicos/de demonstração** na interface (ex.: avisos de
  catálogo demo, mensagens voltadas a quem avalia o portfólio): são
  intencionais num portfólio, mas numa loja real seriam reescritos
  para o cliente final.
- **Home como vitrine**: hoje a página inicial é uma vitrine simples
  de destaques; transformá-la numa home comercial completa é decisão
  de produto, não correção.
- **Busca no cabeçalho**: lojas grandes costumam ter busca fixa no
  topo; aqui a busca vive na página do catálogo. Mover/duplicar é
  decisão de produto.
- **Frete e devolução na página do produto (PDP)**: mostrar prazo,
  custo de frete e política de troca já na página do produto é
  prática comum (Baymard), mas exige regras de negócio que ainda não
  existem no projeto.
- **Grade de produtos com 2 colunas no celular**: hoje a grade mobile
  é mais espaçosa; 2 colunas mostram mais produtos por tela, mas
  apertam nome/preço/botão. Opinião registrada, sem mudança.
- **Botão principal fixo (sticky CTA) no celular**: manter o
  "Adicionar ao carrinho" sempre visível ao rolar a página do produto
  é comum em lojas grandes; ficou como sugestão.
- **Rodapé com links**: um footer com links institucionais (sobre,
  ajuda, trocas, contato) completaria a loja; hoje ele é mínimo.
  Sugestão registrada.

## Bloqueios do Bruno no review — e as correções

O Bruno revisou a branch e bloqueou a publicação até corrigir os
pontos abaixo. Todos foram corrigidos e re-revisados; ele aprovou
para publicar.

1. **Desfazer na conta logada não restaurava item indisponível.** O
   desfazer reusava a rota normal de adicionar, que recusa produto
   sem estoque, produto removido e corta a quantidade no estoque —
   ou seja, desfazer a remoção de justamente o item problemático
   falhava ou voltava diferente. Correção: rota nova de restauração
   (`POST /api/cart/items/:productId/restore`) que devolve a linha
   exatamente como removida e a resolve como indisponível. Ficou
   documentado por que ela não exige "prova" da remoção (sem
   tombstone): ela só escreve no carrinho da própria pessoa, item
   indisponível nunca é cobrado (o checkout recusa) e o merge do
   visitante já permitia o mesmo caminho.
2. **Stepper preso acima do estoque.** Com 5 no carrinho e 2 em
   estoque, diminuir ia para 4 e a API recusava (acima do estoque),
   prendendo a pessoa. Correção: diminuir pousa no estoque (2), a
   API aceita qualquer redução de linha existente e repetir a
   quantidade atual é sucesso sem efeito; só aumentar acima do
   estoque continua recusado.
3. **Foco do teclado se perdia nos estados de carregamento e erro.**
   Botão/campo desabilitado do jeito nativo derruba o foco para o
   "nada" da página (`<body>`) no meio da operação — quem navega por
   teclado perde o lugar. Correções: controles em carregamento usam
   `aria-disabled` (continuam focáveis, clique ignorado), formulários
   travam como somente leitura, o Cancelar do admin idem; avisos de
   confirmação/erro (live regions) já nascem montados vazios para o
   leitor de tela anunciar de forma confiável, sem anunciar duas
   vezes; erro de checkout, resumo de erros e os estados "carrinho
   vazio"/erro após atualizar o carrinho recebem o foco; validação
   ao sair do campo passou a valer para campo visitado (não só
   digitado) e o botão de mostrar/ocultar senha não dispara validação
   no meio da interação.
4. **Flake (teste que falha de vez em quando) nos testes de
   autenticação.** Os testes de login/bloqueio encadeiam de 9 a 15
   operações de senha com scrypt (o algoritmo que protege as senhas,
   propositalmente lento: ~0,1 a 0,5 segundo por operação). O limite
   padrão de 5 segundos por teste ficava abaixo do custo legítimo e,
   com vários testes rodando em paralelo, estourava de vez em
   quando. Correção justificada: orçamento de **15 segundos** só para
   os testes da API, documentado no arquivo de configuração —
   **sem** enfraquecer a proteção das senhas e **sem** esperas fixas
   (sleep), que são proibidas no projeto.

## Testes: 268 → 329

- Antes desta branch: **268 testes** (108 da API + 160 da loja).
- Agora: **329 testes** (**114 da API + 215 da loja**), ou seja, 61
  novos. Eles cobrem, entre outros: os três estados indisponíveis do
  carrinho em EN e PT-BR (selo, frase, borda, ARIA, checkout
  bloqueado), estoque zerado depois que o item já estava no carrinho
  da conta, desfazer restaurando linha indisponível, redução de
  quantidade passo a passo, retorno visível ao adicionar, cartões,
  checkout (máscaras, validação ao sair do campo, resumo de erros,
  travamento), filtros do catálogo com etiquetas, resumo do carrinho
  separado e frete grátis, admin (foco, aviso de slug) e os estados
  de foco/carregamento corrigidos no review.
- Lint, formatação, typecheck (conferência de tipos), builds e build
  do Storybook verdes. Sem Cypress/Playwright nesta fatia, como
  combinado — as suítes E2E continuam esperando a conversa dirigida
  pelo Matheus.

## Como rodar e reproduzir um item sem estoque (Windows, PowerShell)

Passos completos, sem depender de mensagens anteriores. A ideia:
colocar um produto qualquer no carrinho e depois zerar o estoque de
tudo com o cenário de teste `out-of-stock`, só na sua máquina.

1. Abra o **PowerShell** (menu Iniciar → digite `PowerShell` →
   Enter).
2. Entre na pasta do projeto no seu PC. Troque o caminho abaixo pelo
   caminho onde você clonou o repositório, se for diferente:

   ```powershell
   cd C:\Users\Matheus\qa-automation-portfolio
   ```

3. Atualize o código e instale as dependências (só ferramentas
   gratuitas, como sempre):

   ```powershell
   git switch main
   git pull
   npm install
   ```

   (Se esta branch ainda não tiver sido mergeada, troque `main` por
   `feat/cart-out-of-stock-indicator` no primeiro comando.)

4. Suba a API nesta janela e deixe ela aberta:

   ```powershell
   npm run dev:api
   ```

   Ela roda em `http://127.0.0.1:3333`, com os endpoints de teste
   ligados só no ambiente local.

5. Abra uma **segunda janela do PowerShell**, repita o passo 2
   (`cd` para a pasta do projeto) e suba a loja:

   ```powershell
   npm run dev:web
   ```

   Ela roda em `http://127.0.0.1:5173`.

6. No navegador, abra `http://127.0.0.1:5173`, entre no catálogo e
   clique em **Adicionar ao carrinho** (Add to cart) em qualquer
   produto com estoque. Não precisa fazer login.
7. Abra o carrinho pelo ícone no cabeçalho (ou
   `http://127.0.0.1:5173/cart`) e confira que o item está normal,
   com preço e subtotal.
8. Abra uma **terceira janela do PowerShell** e rode o comando que
   zera o estoque de todos os produtos (cenário de teste, só local):

   ```powershell
   Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3333/api/test/seed -ContentType "application/json" -Body '{"scenario":"out-of-stock"}'
   ```

9. Volte ao navegador e recarregue a página do carrinho (F5). O item
   continua lá, agora com **borda tracejada**, selo **"Sem estoque"**
   (ou "Out of stock", se a loja estiver em inglês), a frase "Sem
   estoque — remova ou deixe para depois; ele não é cobrado.", o
   total da linha como "— Não incluído", o aviso no resumo e o botão
   de checkout **bloqueado**.
10. Teste o desfazer: clique em **Remover** no item e depois em
    **Desfazer** no aviso que aparece — o item volta exatamente como
    estava, ainda sem estoque.
11. Para voltar ao normal, rode na terceira janela o cenário padrão
    e recarregue o carrinho — o item volta a ficar disponível:

    ```powershell
    Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3333/api/test/seed -ContentType "application/json" -Body '{"scenario":"default"}'
    ```

12. Para rodar a suíte completa e as conferências (na terceira
    janela, depois do passo 2):

    ```powershell
    npm test
    npm run lint
    npm run typecheck
    npm run build
    npm run build-storybook
    ```

13. Para encerrar, volte às janelas da API e da loja (passos 4 e 5) e
    aperte **Ctrl+C** em cada uma.

Observação: o comando do passo 8 mexe só nos dados de teste da API
rodando na sua máquina; nada é publicado e nenhum dado real existe
para ser afetado.

## Glossário — termos novos em inglês

- **badge** — selo/etiqueta pequena com um estado (ex.: "Sem
  estoque").
- **checkout** — fechamento da compra (a tela de endereço e
  pagamento).
- **undo / restore** — desfazer / restaurar: trazer de volta o item
  removido, do jeito que ele estava.
- **stepper** — o controle de quantidade com botões − e +.
- **blur** — o momento em que você sai de um campo (clica fora ou
  aperta Tab); validar no blur é avisar o erro ao sair do campo, sem
  esperar o envio.
- **readonly** — somente leitura: o campo aparece e pode receber
  foco, mas não aceita digitação naquele momento.
- **aria-disabled** — marcação que diz ao leitor de tela "este botão
  está desativado", mantendo o botão focável pelo teclado (diferente
  de desabilitar de verdade, que derruba o foco).
- **live region** — região da página que o leitor de tela anuncia em
  voz alta quando o texto muda (ex.: "Adicionado ao carrinho").
- **aria-describedby / aria-labelledby** — ligações que dizem ao
  leitor de tela qual texto descreve ou nomeia um elemento.
- **aria-busy** — marcação de "esta parte está atualizando".
- **aria-current** — marcação de "você está nesta página" no menu.
- **chip** — etiquetinha removível (ex.: um filtro ativo do
  catálogo, com um × para tirar).
- **skeleton** — esqueleto de carregamento: blocos cinzentos no
  formato do conteúdo enquanto ele carrega.
- **mask** — máscara de campo: formata enquanto digita (ex.: espaços
  no número do cartão).
- **sticky** — fixo na tela ao rolar a página.
- **CTA (call to action)** — o botão principal de ação (ex.:
  "Adicionar ao carrinho").
- **PDP (product detail page)** — página de detalhe do produto.
- **footer** — rodapé do site.
- **flake / flaky test** — teste instável, que passa e falha sem o
  código mudar.
- **timeout** — tempo limite; se passar dele, o teste é dado como
  falho.
- **scrypt** — algoritmo que protege as senhas guardadas; é lento de
  propósito, para dificultar ataques.
- **tombstone** — "lápide": registro deixado para provar que algo foi
  apagado. A restauração do carrinho não usa um, pelos motivos
  explicados no item 1 dos bloqueios do Bruno.
- **dark mode** — modo escuro da interface.
- **merge** — junção (aqui, do carrinho de visitante com o da conta
  no login).
