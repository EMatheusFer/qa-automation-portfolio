# Relatório do PR: telas de autenticação (fatia 1, a fachada da portaria)

**Branch:** `feat/auth-screens` · **Data:** 16/12/2026 · **Autor do relatório:** Lucas Mendes (mentor)

Matheus, este relatório cobre a segunda metade da fatia 1 (login/cadastro): as **telas de autenticação**, consumindo a API que você aprovou no PR anterior. Com isso, a fatia 1 fecha o ciclo — dá para se cadastrar, entrar, sair, recuperar a senha e ver a página da conta pelo navegador, em inglês e português, nos temas claro e escuro. Cypress/Playwright continuam em espera até a conversa que você pediu sobre como quer abordar as suítes; nada disso foi mexido aqui. As regras de negócio são as que você aprovou (cadastro só nome/e-mail/senha, sem confirmação de e-mail, "lembrar de mim" de 30 dias, bloqueio de 5 tentativas por 15 minutos, recuperação com token de uso único) — este PR não muda regra nenhuma, ele dá rosto a elas. E um aviso importante logo de cara, porque é a decisão mais visível da fatia: **autenticação não tem fallback de demonstração**. Se a API estiver desligada, as telas dizem honestamente que não conseguiram falar com o servidor, em vez de simular um login de mentira. O porquê está na seção 2.

## 1. O que este PR entrega, em linguagem simples

Se a API era a portaria, este PR constrói a **fachada e a recepção**: as páginas que a pessoa vê e usa. Até aqui a loja era uma página única (o catálogo); agora ela vira um site com endereços próprios, como qualquer e-commerce:

| Rota (endereço)             | O que a pessoa encontra                                                                                                                                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                         | A vitrine/catálogo que já existia, agora como página inicial do site roteado. Continua com busca, tema e o fallback demo do catálogo (só do catálogo — ver seção 2).                                                                          |
| `/register`                 | Criar conta: nome, e-mail e senha (mínimo 8, com mostrar/ocultar), dica da regra embaixo do campo, e a conta já nasce logada, como você aprovou. E-mail já cadastrado mostra o erro **no campo do e-mail**, onde dá para corrigir.            |
| `/login`                    | Entrar: e-mail, senha com mostrar/ocultar, caixa "Lembrar de mim por 30 dias", link "Esqueceu sua senha?" e link para criar conta. Senha errada ou e-mail inexistente mostram o **mesmo erro genérico**, sem dizer qual campo errou.          |
| `/forgot-password`          | "Esqueci minha senha": pede o e-mail e responde com a mensagem genérica e honesta — um token **foi criado** (nunca "enviamos um e-mail", porque e-mail ainda não existe nesta fatia). Dá para trocar o e-mail e pedir de novo sem recarregar. |
| `/reset-password?token=...` | Definir nova senha a partir do link com token. Sem token no link, a tela explica e oferece pedir um novo; token inválido/expirado mostra erro e o caminho para pedir outro. Ao concluir, volta para o login com aviso de sucesso.             |
| `/account`                  | "Minha conta" (protegida): nome, e-mail e data de criação da conta. Visitante que tenta abrir é mandado para o login e **volta para cá depois de entrar**.                                                                                    |
| qualquer outro endereço     | Página "não encontrada" (404) com link de volta para a loja, em vez de tela em branco.                                                                                                                                                        |

E o **cabeçalho** agora reflete a sessão de verdade, perguntando à API (`GET /api/auth/me`) quem está logado:

- **Visitante:** links "Entrar" e "Criar conta".
- **Logado:** o nome da pessoa (link para "Minha conta") e botão "Sair". Se o logout falhar (API fora do ar, por exemplo), o cabeçalho **continua mostrando o nome** e explica a falha — fingir que saiu enquanto a sessão continua viva no servidor seria mentira que o próximo recarregamento desmascara.
- **Verificando:** enquanto a primeira consulta à API não responde, um aviso "Verificando sessão…" segura o lugar, para não piscar "Entrar" na cara de quem já está logado.
- **API fora do ar:** um estado próprio, "Sessão indisponível", com botão de tentar de novo. Não mostramos os links de visitante, porque não sabemos se a pessoa está deslogada — e fingir que sabemos é exatamente o tipo de simulação que este portfólio não faz.

Resumo de uma frase: **a portaria ganhou fachada — cadastro, login com "lembrar de mim", recuperação de senha, página da conta protegida e cabeçalho que sabe quem você é — tudo falando com a API real, sem login de mentira quando ela cai.**

## 2. Por que cada decisão foi tomada

### Sem fallback demo na autenticação (o catálogo mantém o dele)

O catálogo tem um plano B documentado: se a API cai, ele mostra os produtos de demonstração e avisa na tela ("API indisponível: exibindo catálogo de demonstração"). Para autenticação, plano B seria simular login — e login simulado num portfólio de QA é uma mentira no pior lugar possível: o recrutador testaria justamente "o que acontece quando a API cai?" e encontraria uma encenação. Então aqui a regra é oposta: sem API, as telas mostram erro de conexão honesto ("Não conseguimos falar com o servidor, então nada foi confirmado…"), a página da conta abre com explicação e botão de tentar de novo (em vez de expulsar para um login que também não funcionaria), e o cabeçalho mostra o estado "indisponível" descrito acima. É uma decisão que você pode defender numa entrevista: **demo pode fingir produto, nunca pode fingir identidade.**

### O navegador nunca vê o token: cookie `httpOnly` + `credentials: "include"`

Como combinamos no PR da API, a sessão mora num cookie que o JavaScript da página não consegue ler. Para esse cookie viajar nas chamadas, o código do front manda `credentials: "include"` em toda requisição de auth — é a instrução que diz ao navegador "pode anexar o cookie e aceitar o que o servidor mandar de volta". Sem isso, o login até responderia sucesso, mas a sessão não ficaria guardada e a página seguinte te trataria como visitante. Nenhum token passa pelo código da tela: ela só sabe o nome, o e-mail e o id que a API devolve.

### Roteamento de verdade, com guarda na porta da conta

Entrou o **Vue Router** (a biblioteca oficial de rotas do Vue), na linha 4.x — a 5.x arrasta dezenas de pacotes de ferramentas de desenvolvimento que esta loja não precisa, e custo/peso zero continua sendo regra. As URLs são limpas (`/login`, `/account`), sem `#` no meio: isso se chama **history mode**. O preço, documentado no README: quando um dia houver hospedagem, o servidor precisa devolver o `index.html` para endereços desconhecidos (senão, recarregar em `/account` daria 404 do servidor); os servidores locais do Vite já fazem isso.

Sobre as rotas, uma **guarda** (route guard) decide quem entra onde, sempre reconferindo a sessão com a API ao entrar numa página protegida ou só-para-visitante:

- Visitante abrindo `/account` vai para `/login` com um parâmetro `redirect` lembrando o destino — depois de entrar (ou de se cadastrar, o destino acompanha a troca de tela), ele pousa onde queria.
- Quem já está logado e abre `/login` ou `/register` é mandado para o destino (ou para a vitrine), em vez de ver um formulário que não faz sentido para ele.
- A reconferência a cada entrada pega sessão expirada e logout feito em outra aba. A aba também reconfere quando volta a ganhar foco. Não é tempo real, mas ninguém fica vendo dados de conta velhos indefinidamente.
- Se a API não responde, a página da conta **abre mesmo assim** e se explica com botão de tentar de novo, em vez de rebater a pessoa para um login quebrado.

### O parâmetro `redirect` é tratado como entrada de atacante

Aqui mora um golpe clássico: **open redirect**. Se a tela aceitasse qualquer destino vindo da URL, um link malicioso do tipo "entre aqui" poderia fazer a vítima logar na loja de verdade e pousar numa página de phishing logo depois, com a confiança do login recém-feito. Por isso o destino passa por uma faxina rigorosa: só sobrevivem caminhos internos simples. Endereço externo, `//outro-site`, barras invertidas, barras codificadas (`%2f`), espaços, caracteres de controle — tudo cai para a vitrine. Nem as próprias páginas de auth servem como destino (para um link forjado não devolver a pessoa logada ao formulário de login), nem disfarçadas com barra no fim ou maiúsculas (`/login/`, `/LOGIN`). Um detalhe que o desenvolvimento pegou e vale você saber: truques como `/..//evil.com` parecem caminho interno no texto cru, mas o navegador **normaliza** isso para `//evil.com` — então a faxina valida de novo o caminho já normalizado, não só o texto original. Tem teste para cada variante dessas.

### Erros no lugar certo: campo quando é do campo, formulário quando é do formulário

A validação da tela espelha o contrato da API (nome até 100 caracteres, formato de e-mail, senha nova de 8 a 128 sem regra de símbolo) para o erro comum aparecer **embaixo do campo**, em texto — nunca só cor, porque cor sozinha exclui quem não a distingue e some para leitor de tela. Ao enviar com erro, o foco do teclado pula para o primeiro campo inválido, em vez de deixar a pessoa caçando onde errou.

Três cuidados de regra de negócio nessa parte:

1. **E-mail duplicado (409) cai no campo do e-mail**, com a mensagem "Já existe uma conta com este e-mail. Tente entrar em vez disso." — é um erro corrigível ali mesmo. Isso não vaza nada de novo: o cadastro já revelava a duplicidade na API, como você aprovou.
2. **Erro de login é genérico e do formulário inteiro** ("E-mail ou senha inválidos."), nunca grudado num campo — grudar no e-mail ou na senha entregaria qual dos dois estava errado, desfazendo a anti-enumeração da API.
3. **A senha do login não é julgada pela política na tela.** Senha curta no login é só uma credencial errada, respondida pelo 401 genérico; se a tela dissesse "mínimo 8 caracteres" antes de enviar, estaria dando dica sobre a política para quem está chutando. (Senha longa demais, acima de 128, é erro de campo, porque a API recusaria de qualquer jeito.) E senha nunca tem espaços aparados: espaço pode fazer parte da senha.

Como rede de segurança, se a API responder um erro de validação nomeando um campo que a tela não previu, a tela traduz e coloca o erro naquele campo mesmo assim, com foco nele — em vez de um erro genérico de formulário. Foi um ajuste feito durante o desenvolvimento: a validação de e-mail da tela ficou idêntica à da API (endereços como `a@b.c` ou `a..b@c.com` agora falham no campo, não como erro genérico do servidor).

### Bloqueio de login: a tela mostra o tempo de espera que a API manda

Depois de 5 falhas, a API responde 429 com o header `Retry-After` (quantos segundos esperar). A tela transforma isso em frase humana no idioma ativo ("Tentativas demais. Aguarde 15 minutos antes de tentar de novo."), arredondando **para cima** — a tela nunca promete espera menor do que o servidor impõe. Para isso funcionar houve um ajuste de uma linha na API: em requisições entre origens diferentes (a loja roda na porta 5173, a API na 3333), o navegador esconde headers que o servidor não declarar publicamente via CORS; `Retry-After` entrou na lista de headers expostos, com teste provando. Sem essa linha, a API mandava o tempo e a tela não conseguia ler.

### Formulário "burro", página "esperta" (componentes de apresentação × views)

Cada formulário (login, cadastro, esqueci, redefinir) é um componente de **apresentação**: ele cuida dos campos, da validação local e de desenhar os estados (erro, enviando, bloqueado), mas não fala com a API. Quem conversa com a API é a **view** (a página), que recebe o formulário pronto, chama o endpoint e traduz a resposta de volta para o formulário (duplicado vira erro de campo, 401 vira erro genérico, 429 vira tempo de espera, rede fora vira erro honesto). Essa separação é o que permite mostrar cada formulário no Storybook em todos os estados sem precisar de API no ar — e é a mesma divisão que as suítes E2E vão exercitar de fora para dentro depois.

### Estado da sessão sem biblioteca nova, textos sem biblioteca nova

O estado "quem está logado" mora num objeto compartilhado simples (um **singleton**: uma única instância para a loja inteira), alimentado pelo `GET /api/auth/me`. Não entrou Pinia (a biblioteca de estado do ecossistema Vue): um objeto pequeno não justifica a dependência, e a decisão está documentada no código para ser revisitada quando carrinho e pedidos pedirem mais. Um cuidado interno: se uma consulta de sessão lenta responder depois de um login/logout que aconteceu no meio do caminho, a resposta velha é descartada em vez de sobrescrever o estado novo.

Os textos EN/PT-BR seguem o mesmo espírito: um dicionário tipado, sem biblioteca de i18n. O inglês é a fonte; o português é obrigado pelo TypeScript a ter exatamente as mesmas chaves — tradução faltando vira erro de compilação, não texto em branco na tela. O idioma escolhido fica guardado no navegador e o título da aba acompanha a página e o idioma. Tem até teste garantindo que nenhum texto está vazio nos dois idiomas e que nenhuma frase promete e-mail de recuperação enviado.

### Acessibilidade e testabilidade desde o nascimento

- Mostrar/ocultar senha é botão de verdade, com texto visível ("Mostrar"/"Ocultar") e nome acessível que muda com o estado — sem `aria-pressed` por cima, porque anunciar a mesma coisa duas vezes confunde quem usa leitor de tela (esse redundância foi removida durante o desenvolvimento).
- Campos usam `autocomplete` correto (`email`, `current-password`, `new-password`, `name`), para o gerenciador de senhas do navegador entender cada um.
- Mensagens de formulário têm ícone + texto e papéis acessíveis (`role="alert"` para erro, `role="status"` para aviso), e recebem o foco após um envio que falhou no nível do formulário.
- Ao trocar de página, o foco vai para o título da página nova — quem navega por teclado ou leitor de tela não fica preso no topo da página antiga. Existe também link "Pular para o conteúdo".
- Alvos de toque de 44px, incluindo a linha inteira do "lembrar de mim" (clicar no texto marca a caixa).
- **`data-testid` único por elemento**, como você determinou: `login-email`, `login-password`, `login-password-toggle`, `login-remember-me`, `login-submit`, `register-name`, `forgot-password-sent`, `header-sign-in`, `header-account-link`, `account-email` e assim por diante. Nenhum repetido na mesma tela.
- Todo componente novo entrou no **Storybook no mesmo PR**, com estados de erro, bloqueio, enviando, sucesso, PT-BR e mobile, incluindo os pseudo-estados de hover/foco/ativo. O painel de acessibilidade (axe-core) continua manual — transformar violação em falha de CI é trabalho planejado, dito sem rodeio na seção 7.

### Testes unitários do front, finalmente

O front ganhou o **Vitest** (o mesmo executor de testes da API, sem pilha nova de ferramentas) e os primeiros testes unitários da loja: cliente da API de auth, estado da sessão, validação, faxina do redirect, guarda de rotas e dicionário de textos. São testes "de bancada" das regras — não substituem Cypress/Playwright, que vão testar a jornada inteira no navegador quando você dirigir essa conversa. Os números reais estão na seção 4.

## 3. Mapa dos arquivos mudados

São 55 arquivos no diff contra `feat/auth-api` (contando `package-lock.json` e stories). Agrupados por papel:

### Núcleo de autenticação do front (novos)

| Caminho                                        | O que é, em linguagem simples                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/storefront/src/auth/authApi.ts`          | O "telefone" para a API de auth: cadastro, login, logout, quem sou eu, esqueci e redefinir, sempre com `credentials: "include"`. Traduz respostas em erros tipados (código, status, campo ofensor, tempo de espera). Sem fallback demo: rede fora vira erro honesto. Resposta malformada do servidor também vira erro, nunca um usuário inventado. |
| `apps/storefront/src/auth/useSession.ts`       | O estado da sessão da loja inteira: verificando / logado / visitante / indisponível, com proteção contra resposta velha sobrescrevendo login/logout recente e logout que só limpa a tela se o servidor confirmar.                                                                                                                                  |
| `apps/storefront/src/auth/validation.ts`       | As regras de campo espelhando a API (nome, e-mail, senha nova, senha de login) devolvendo chaves de mensagem para o dicionário traduzir; mais a tradução de erro de validação do servidor de volta para o campo certo.                                                                                                                             |
| `apps/storefront/src/auth/redirect.ts`         | A faxina do destino pós-login (anti open-redirect), incluindo revalidação do caminho normalizado e recusa das páginas de auth como destino.                                                                                                                                                                                                        |
| `apps/storefront/src/router.ts`                | O mapa de endereços da loja e a guarda: página protegida manda visitante ao login lembrando o destino, página só-para-visitante devolve quem está logado, API fora abre a conta com tentativa de novo, e o foco vai para o título a cada navegação.                                                                                                |
| `apps/storefront/src/lib/api.ts`               | Endereço base da API num lugar só (configurável na compilação por `VITE_API_BASE_URL`, padrão `http://127.0.0.1:3333`), compartilhado por catálogo e auth.                                                                                                                                                                                         |
| `apps/storefront/src/i18n/messages.ts`         | Todos os textos da loja (casca, catálogo e auth) em EN e PT-BR, com o português obrigado a espelhar o inglês; inclui a frase do tempo de espera do bloqueio nos dois idiomas.                                                                                                                                                                      |
| `apps/storefront/src/composables/useLocale.ts` | O idioma ativo da loja inteira, guardado no navegador e sincronizado com o documento para tecnologias assistivas.                                                                                                                                                                                                                                  |
| `apps/storefront/src/composables/useCart.ts`   | O contador do carrinho, extraído da página única para ser compartilhado entre cabeçalho e vitrine. Continua sendo só contador — carrinho de verdade é fatia futura.                                                                                                                                                                                |

### Páginas e formulários (novos)

| Caminho                                                      | O que é, em linguagem simples                                                                                                                                                            |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/storefront/src/views/HomeView.vue`                     | A vitrine/catálogo que morava na página única, agora como página inicial roteada. Comportamento igual ao de antes, incluindo o fallback demo do catálogo.                                |
| `apps/storefront/src/views/LoginView.vue`                    | Página de login: chama a API, guarda a sessão, volta para o destino seguro e traduz 401/429/rede para as mensagens certas. Mostra avisos de "entre para continuar" e "senha redefinida". |
| `apps/storefront/src/views/RegisterView.vue`                 | Página de cadastro: cria a conta (já logada), volta para o destino seguro e coloca o e-mail duplicado como erro do campo.                                                                |
| `apps/storefront/src/views/ForgotPasswordView.vue`           | Página do "esqueci": pede o token e mostra a mensagem genérica e honesta, igual exista a conta ou não.                                                                                   |
| `apps/storefront/src/views/ResetPasswordView.vue`            | Página da nova senha: lê o token do link, troca a senha, esquece a sessão local (a troca derruba todas as sessões no servidor) e volta ao login com aviso.                               |
| `apps/storefront/src/views/AccountView.vue`                  | "Minha conta": nome, e-mail e data de criação; estados de verificando, indisponível com tentar de novo e visitante com caminho para o login.                                             |
| `apps/storefront/src/views/NotFoundView.vue`                 | Página 404 com volta para a loja.                                                                                                                                                        |
| `apps/storefront/src/components/auth/AuthLayout.vue`         | O cartão compartilhado das telas de auth: título, subtítulo, formulário e rodapé de links cruzados, nos tokens do design system monocromático.                                           |
| `apps/storefront/src/components/auth/LoginForm.vue`          | Formulário de login (apresentação): campos, mostrar/ocultar, "lembrar de mim", validação local e desenho dos erros que a página devolve.                                                 |
| `apps/storefront/src/components/auth/RegisterForm.vue`       | Formulário de cadastro (apresentação), com dica da regra da senha e erro de duplicidade no campo do e-mail.                                                                              |
| `apps/storefront/src/components/auth/ForgotPasswordForm.vue` | Formulário do "esqueci" (apresentação), com estado de pedido recebido e botão para usar outro e-mail.                                                                                    |
| `apps/storefront/src/components/auth/ResetPasswordForm.vue`  | Formulário da nova senha (apresentação), com estado sem-token explicando e oferecendo pedir um novo link.                                                                                |
| `apps/storefront/src/components/AppHeader.vue`               | O cabeçalho que reflete a sessão: visitante, logado, verificando e indisponível com tentar de novo; mais idioma, tema e contador do carrinho.                                            |
| `apps/storefront/src/components/PasswordInput.vue`           | Campo de senha com botão mostrar/ocultar de 44px e nome acessível que muda com o estado, construído sobre o campo base.                                                                  |
| `apps/storefront/src/components/BaseCheckbox.vue`            | Caixa de seleção com a linha inteira clicável (44px), mantendo o comportamento nativo de teclado e leitor de tela.                                                                       |
| `apps/storefront/src/components/FormAlert.vue`               | Mensagem de nível de formulário (erro genérico, bloqueio, aviso) com ícone + texto e papel acessível; pode receber foco após envio que falhou.                                           |

### Arquivos existentes que mudaram

| Caminho                                        | O que mudou e por quê                                                                                                                                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/storefront/src/App.vue`                  | Deixou de ser a vitrine inteira e virou a **casca** da loja: link de pular para o conteúdo, cabeçalho, página atual e rodapé. Cuida de sair, tentar de novo e reconferir a sessão quando a aba volta ao foco. |
| `apps/storefront/src/main.ts`                  | Liga o roteador e dispara a primeira verificação de sessão já na abertura, para o cabeçalho refletir o estado real assim que a API responder.                                                                 |
| `apps/storefront/src/components/BaseInput.vue` | Ganhou um espaço de ação dentro do campo (onde mora o mostrar/ocultar senha) e a capacidade de receber foco a pedido do formulário.                                                                           |
| `apps/storefront/src/data/products.ts`         | Passou a usar o endereço base compartilhado da API e o tipo de idioma do dicionário. O fallback demo do catálogo não mudou.                                                                                   |
| `apps/storefront/src/style.css`                | Título de página que recebe foco programático não desenha anel de foco (ele não é interativo).                                                                                                                |
| `apps/storefront/src/vite-env.d.ts`            | Declara a variável `VITE_API_BASE_URL` para o TypeScript conhecê-la.                                                                                                                                          |
| `apps/storefront/package.json`                 | Duas dependências novas, gratuitas: `vue-router` 4.x (rotas) e `vitest` (testes unitários do front, mesma versão da API), mais o script `test` da loja.                                                       |
| `apps/api/src/app.ts`                          | Uma linha: `Retry-After` entrou nos headers que o CORS expõe ao navegador, para a tela de login conseguir ler o tempo de espera do bloqueio.                                                                  |
| `apps/api/test/auth.test.ts`                   | Uma asserção nova no teste de CORS provando que `retry-after` é exposto.                                                                                                                                      |
| `README.md` / `README.pt-BR.md`                | Telas de auth documentadas nos dois idiomas: rotas, regra de não haver fallback demo, configuração do front, nota de hospedagem do history mode e como completar a recuperação localmente pela API de teste.  |
| `docs/design-system.md`                        | Lista de componentes atualizada: os novos (senha, checkbox, alerta, cabeçalho e formulários de auth) entraram; checkbox e header saíram da lista de planejados.                                               |
| `package-lock.json`                            | Registro exato das versões instaladas (`vue-router` e `vitest` e suas dependências).                                                                                                                          |

### Testes e stories (novos)

| Caminho                                                                                                                                         | O que cobre                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/storefront/src/auth/authApi.test.ts` (8 testes)                                                                                           | Credenciais incluídas, duplicado 409 tipado, campo ofensor exposto, leitura do `Retry-After`, 401 do "quem sou eu" como visitante, nunca simular sessão sem API, logout 204 e corpos de esqueci/redefinir, resposta malformada recusada.                                                                                                                                             |
| `apps/storefront/src/auth/useSession.test.ts` (9 testes)                                                                                        | Estados da sessão, indisponível sem fingir visitante, uma consulta só para chamadas simultâneas, resposta lenta não sobrescreve login, logout sem API mantém a sessão local, recuperação e expiração no refresh sem piscar.                                                                                                                                                          |
| `apps/storefront/src/auth/redirect.test.ts` (5 testes)                                                                                          | Destino interno com query/hash preservado; tentativas de open-redirect recusadas, incluindo os truques de normalização e páginas de auth como destino.                                                                                                                                                                                                                               |
| `apps/storefront/src/auth/validation.test.ts` (4 testes)                                                                                        | Nome, e-mail plausível igual ao da API, senha nova 8–128 e senha de login só obrigatória, sem política nem aparar espaços.                                                                                                                                                                                                                                                           |
| `apps/storefront/src/router.test.ts` (8 testes)                                                                                                 | Guarda de rotas: visitante mandado ao login lembrando o destino, logado abre a conta, API fora abre com tentar de novo, logado fora das páginas de visitante, destino externo nunca honrado, reconferência a cada entrada e 404.                                                                                                                                                     |
| `apps/storefront/src/i18n/messages.test.ts` (3 testes)                                                                                          | Nenhum texto vazio nos dois idiomas, nenhuma frase promete e-mail de recuperação enviado, tempo de espera arredondado para cima em EN e PT-BR.                                                                                                                                                                                                                                       |
| `*.stories.ts` de `AppHeader`, `PasswordInput`, `BaseCheckbox`, `FormAlert`, `BaseInput` (ajuste) e dos cinco componentes de `components/auth/` | Cada componente novo no Storybook no mesmo PR: estados de erro, bloqueio, enviando, sucesso, PT-BR, mobile e pseudo-estados de hover/foco/ativo (o `FormAlert`, por não ser interativo, documenta por que pseudo-estado não se aplica em vez de fingir). Um decorador de roteador em memória (`src/stories/withMemoryRouter.ts`) permite os links cruzados renderizarem nas stories. |

## 4. Como rodar e testar na sua máquina (PowerShell)

Na pasta do projeto, no PowerShell. Enquanto o PR não mergear, a branch é `feat/auth-screens` (depois de publicada, o `git checkout` abaixo a baixa); depois do merge, o mesmo roteiro roda na `main`:

```powershell
cd C:\Users\Mathe\qa-automation-portfolio
git fetch
git checkout feat/auth-screens   # antes do merge; depois do merge: git checkout main
npm install                      # necessário neste PR: entraram vue-router e vitest
```

**Terminal 1 — liga a API** (o script já habilita a API de teste localmente, como no PR anterior):

```powershell
npm run dev:api
```

**Terminal 2 — liga a loja:**

```powershell
npm run dev:web
```

Abra **http://127.0.0.1:5173** no navegador. Roteiro para ver a fatia inteira com os próprios olhos:

1. **Visitante:** o cabeçalho mostra "Entrar" e "Criar conta". Tente abrir `http://127.0.0.1:5173/account` direto: você cai no login com aviso para continuar — e, depois de entrar, volta para "Minha conta".
2. **Cadastro:** em "Criar conta", cadastre nome/e-mail/senha (teste o mostrar/ocultar). Você já entra logado e o cabeçalho passa a mostrar seu nome. Saia pelo botão "Sair" e tente cadastrar o mesmo e-mail de novo: o erro aparece no campo do e-mail.
3. **Login:** senha errada e e-mail inexistente mostram a mesma mensagem genérica. Marque "Lembrar de mim por 30 dias" e entre. (Se quiser ver o bloqueio: erre a senha 5 vezes seguidas e a tela passa a dizer quanto esperar — sabendo que aquele e-mail fica bloqueado por 15 minutos, então use um e-mail descartável para esse teste.)
4. **Recuperação de senha:** em "Esqueceu sua senha?", informe o e-mail e envie. A tela diz que um token foi criado — repare que ela **não** diz que enviou e-mail. Como ainda não há entrega de e-mail, o token se pega pela API de teste, num terceiro terminal, **sem** header de gaveta (a tela usa a gaveta padrão, então o PowerShell precisa olhar na mesma):

```powershell
$body = @{ email = "seu-email@example.com" } | ConvertTo-Json
$token = (Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3333/api/test/password-reset-token -ContentType "application/json" -Body $body).data.token
Start-Process "http://127.0.0.1:5173/reset-password?token=$token"
```

Defina a nova senha: você volta ao login com aviso de sucesso, e a senha antiga não entra mais. Abrir `/reset-password` sem token mostra a explicação com caminho para pedir um novo link.

5. **API desligada (a decisão da seção 2):** pare o terminal da API (Ctrl+C), recarregue a loja e tente entrar. Nada de login simulado: erro honesto de conexão, cabeçalho em "Sessão indisponível" com tentar de novo, e a vitrine continua de pé com o catálogo demo avisado. Religando a API e clicando em tentar de novo, a sessão volta a ser reconhecida.
6. **Idioma e tema:** alterne EN/PT e claro/escuro no cabeçalho e navegue pelas telas de auth — textos, títulos da aba e mensagens de erro acompanham.

**Storybook** (componentes isolados, sem precisar da API):

```powershell
npm run storybook
```

Abra **http://127.0.0.1:6006** e procure `Components/AppHeader`, `Components/PasswordInput`, `Components/BaseCheckbox`, `Components/FormAlert` e `Components/Auth/*` (AuthLayout e os quatro formulários), com estados de erro, bloqueio, enviando, PT-BR e mobile, e o painel de acessibilidade de cada story.

E as verificações que o CI roda:

```powershell
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npm run build-storybook
```

Sobre os números, sem inventar: a suíte total agora tem **81 testes** — os 44 da API do PR anterior mais **37 novos do front**. Na minha execução local para este relatório, o front passou **37/37**; na API, um teste antigo de bloqueio estourou o timeout de 5 segundos sob carga desta máquina e, rerodado sozinho em seguida, passou — ou seja, foi lentidão do ambiente (o scrypt é propositalmente pesado), não falha de comportamento, mas quem dá a palavra final é o CI do PR, numa máquina limpa. Se o CI ficar vermelho, o PR não mergeia, como sempre.

## 5. O que o desenvolvimento corrigiu no caminho

Sem teatro: não vou inventar uma história de review que não está registrada. O que dá para afirmar pelo histórico de commits da branch é que várias correções importantes entraram antes de o PR ficar pronto, cada uma com teste ou story provando. Em linguagem simples:

1. **Open redirect pela normalização.** A primeira faxina do destino olhava o texto cru; `/..//evil.com` passava e o navegador normalizava para `//evil.com` — o golpe que a função existe para impedir. Correção: revalidar o caminho já normalizado e recusar páginas de auth também com barra no fim e maiúsculas, com testes de regressão para cada variante.
2. **Cabeçalho fingindo visitante sem API.** A primeira versão mostrava "Entrar/Criar conta" quando a API não respondia, como se a pessoa estivesse deslogada. Correção: estado "indisponível" próprio com tentar de novo, guarda reconferindo a sessão a cada entrada em página protegida/só-para-visitante e reconferência quando a aba volta ao foco.
3. **E-mail válido na tela, inválido na API.** A validação de e-mail do front era mais frouxa que a da API, então endereços como `a@b.c` passavam na tela e morriam como erro genérico do servidor. Correção: regra idêntica dos dois lados, senha de login limitada a 128 na tela e, como rede de segurança, erro de validação do servidor nomeando um campo é traduzido de volta para aquele campo nos quatro formulários.
4. **Anúncio duplicado no mostrar/ocultar senha.** O botão tinha nome que muda ("Mostrar senha"/"Ocultar senha") **e** `aria-pressed`; leitor de tela anunciava o estado duas vezes. Correção: só o nome que muda.
5. **Beco sem saída no "esqueci minha senha".** Depois de enviar, a tela ficava presa na mensagem de sucesso até recarregar. Correção: botão "Usar outro e-mail" volta ao formulário.
6. **Pseudo-estados nas stories.** Hover, foco e ativo dos componentes novos ganharam stories próprias, como manda a regra do design system; o `FormAlert`, por não ser interativo, documenta por que isso não se aplica a ele em vez de encenar.

## 6. Glossário EN → PT (termos novos deste PR)

| Termo                  | Significado                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| route / router         | Rota é um endereço da loja (`/login`); router (roteador) é quem troca de página conforme o endereço, sem recarregar o site inteiro.                                    |
| SPA                    | Single Page Application: o site carrega uma vez e troca de "página" por dentro. É por isso que o foco precisa ser movido a cada navegação.                             |
| history mode           | URLs limpas sem `#` (`/account` em vez de `/#/account`). Exige que a hospedagem devolva o `index.html` para endereços desconhecidos.                                   |
| route guard            | A "guarda" que decide, antes de abrir a página, se a pessoa pode entrar ou deve ser desviada (ex.: visitante em `/account` vai ao login).                              |
| protected / guest-only | Página protegida (só logado: `/account`) / só-para-visitante (login e cadastro, que devolvem quem já está logado).                                                     |
| query parameter        | O trecho depois do `?` na URL (`?redirect=/account`, `?token=...`). Vem da URL, então é entrada não confiável até prova em contrário.                                  |
| open redirect          | Golpe em que um parâmetro de destino malicioso faz a vítima logar no site real e pousar num site falso logo depois.                                                    |
| fallback               | Plano B quando algo falha. O catálogo tem (produtos demo avisados); a autenticação deliberadamente não tem.                                                            |
| unavailable state      | Estado "indisponível": a tela admite que não sabe (API fora do ar) em vez de fingir um estado. Tem botão de tentar de novo.                                            |
| credentials: "include" | Instrução ao navegador para anexar o cookie de sessão nas chamadas à API e aceitar o cookie que ela devolver.                                                          |
| CORS / exposed headers | Regras do navegador para chamadas entre origens (portas diferentes contam). Header não exposto pelo servidor fica invisível para a tela — foi o caso do `Retry-After`. |
| view                   | A página em si: conversa com a API e traduz respostas. Formulário de apresentação só desenha campos e estados, sem falar com a API.                                    |
| composable / singleton | Composable é um pedaço de lógica reutilizável do Vue (`useSession`, `useLocale`); singleton é existir uma única instância compartilhada.                               |
| i18n / locale          | Internacionalização: textos por idioma. Locale é o idioma ativo (`en`, `pt-BR`). Aqui, dicionário tipado sem biblioteca.                                               |
| autocomplete           | Dica no campo para o navegador/gerenciador de senhas saber o que aquilo é (`current-password` × `new-password` importa).                                               |
| aria-live / role       | Avisos para leitor de tela: `role="alert"` interrompe para anunciar erro; `role="status"` anuncia sem interromper.                                                     |
| focus management       | Mover o foco do teclado de propósito: para o primeiro campo com erro, para o alerta do formulário, para o título da página nova.                                       |
| pseudo-state           | Estado visual forçado numa story (hover, foco, ativo) para conferir o desenho sem precisar passar o mouse de verdade.                                                  |
| unit test              | Teste de bancada de uma regra isolada (validação, faxina de redirect), sem navegador. Complementa, não substitui, o E2E.                                               |
| catch-all / 404        | Rota que captura qualquer endereço desconhecido e mostra a página "não encontrada", em vez de tela em branco.                                                          |

## 7. Limitações honestas e o que fica para os próximos passos

O que este PR **não** entrega, dito sem rodeio:

- **Recuperação de senha sem e-mail real.** A tela do "esqueci" cria o token e diz honestamente que ele foi criado, mas ninguém recebe link nenhum: fora do ambiente local (onde o token sai pela API de teste, seção 4), a recuperação **não pode ser completada**. Entrega de e-mail gratuita continua trabalho futuro, declarado nos READMEs. É a maior limitação da fatia e está escrita na própria tela, não escondida.
- **Sem login simulado quando a API cai — de propósito.** Se um dia a demo pública estiver sem API no ar, as telas de auth vão mostrar erro de conexão e ninguém entra. É o preço da honestidade da seção 2; a vitrine continua navegável pelo catálogo demo.
- **Tudo continua em memória na API.** Reiniciar a API apaga contas e sessões, e a tela vai refletir isso (sessão some, login volta a ser necessário). Banco de dados é passo futuro.
- **"Minha conta" é mínima de propósito:** nome, e-mail e data de criação. Pedidos, endereços e edição de perfil não existem ainda.
- **Carrinho continua só contador.** A fusão do carrinho de visitante com o da conta ao logar, que você aprovou, entra quando o carrinho existir de verdade (fatia do carrinho). Hoje logar não mexe no contador.
- **Sessão não é tempo real.** Expiração e logout em outra aba são percebidos ao entrar numa página protegida/só-para-visitante ou quando a aba volta ao foco — não instantaneamente com a página parada aberta.
- **Acessibilidade ainda é conferência manual.** O painel axe-core do Storybook mostra violações story a story, mas nada reprova o CI por isso hoje. Automatizar (`@storybook/addon-vitest`) está planejado junto das suítes E2E.
- **Hospedagem do history mode é requisito futuro:** qualquer servidor estático precisa devolver `index.html` para rotas desconhecidas, e o endereço da API (`VITE_API_BASE_URL`) é fixado na compilação do front, não em tempo de execução. Ambos documentados no README.
- **Cypress/Playwright: nada ainda**, por decisão sua. A fundação está pronta e esperando a sua direção: `data-testid` único em tudo, seed/purge por ID e gavetas na API, token de recuperação pela API de teste, estados honestos de API fora do ar para testar sem simulação.

Quando você quiser abrir a conversa das suítes, os cenários que esta fatia deixa prontos para exercitar — na abordagem que você dirigir, não na que eu presumir — incluem: cadastro já logado e duplicado no campo, login genérico e bloqueio com tempo de espera, "lembrar de mim", visitante desviado da conta e devolvido ao destino, destino externo recusado, recuperação completa via token da API de teste, logout que falha sem fingir, e API fora do ar sem login simulado — em UI e API, como manda a nossa convenção. Próximas fatias na ordem que você definiu: catálogo com busca/filtros (a vitrine atual é a base), página de produto, carrinho (com a fusão no login) e checkout.

## O que olhar para aprovar este PR

1. **As regras são as que você aprovou?** Cadastro só nome/e-mail/senha com mostrar/ocultar e já logado; "lembrar de mim por 30 dias" explícito na caixa; erro de login genérico; bloqueio dizendo quanto esperar; recuperação honesta sem prometer e-mail. Se algo divergir do combinado, é aqui que você barra.
2. **Você concorda com não haver login de demonstração?** É a decisão de produto mais visível da fatia: API fora do ar significa tela de erro honesta, nunca sessão fingida. Se preferir outro comportamento para demo pública, é agora que se decide.
3. **Rode o roteiro da seção 4** e veja com os próprios olhos: desvio da conta e volta, duplicado no campo, genérico idêntico, token pela API de teste, e o comportamento com a API desligada.
4. **Passe pelo Storybook** dos componentes de auth nos dois idiomas e temas, e pelo painel de acessibilidade.
5. **Confira o CI verde** no PR: lint, formatação, tipos, os 81 testes, builds e build do Storybook numa máquina limpa.
6. **Tire as dúvidas comigo** antes de aprovar. Se um termo não ficou claro, o relatório falhou, não você.

— Lucas
