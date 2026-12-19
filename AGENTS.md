# AGENTS.md

Convenções deste projeto, válidas para qualquer agente de IA ou pessoa trabalhando aqui.

## Restrição principal

- Custo zero. Só ferramentas e serviços gratuitos. Nada de Cypress Cloud, hospedagem paga, runners maiores do GitHub Actions ou qualquer serviço que peça cartão.

## Stack

- Apps web em JavaScript e TypeScript, com Node.js e Vite.
- Cypress em JavaScript, Playwright em TypeScript.
- CI/CD com GitHub Actions em repositório público, usando apenas runners padrão.

## Convenções de testabilidade

- Todo elemento interativo relevante tem `data-testid` estável, descritivo e único: um para cada botão/elemento, sem repetir na mesma tela. Em listas, o testid inclui o id ou o slug do nome do item (ex.: `add-to-cart-prod_headphones`, `remove-item-aurora-headphones`). Testid repetido reprova no Code Review.
- **Isolamento base dos testes: dado único por teste + seed/purge por ID via requisição.** Cada teste cria os próprios dados (usuário, produto, pedido) com valores únicos, roda em paralelo sem depender de ordem e limpa só o que criou, pelo ID — o mesmo padrão da empresa do Matheus. É esse o isolamento que os cenários de segurança e concorrência devem usar: sem namespace, para provar o comportamento real compartilhado (dois compradores disputando a última unidade, chave de idempotência de outro usuário, sessão de outro usuário).
- O header `x-test-run-id` (namespace) é só uma **camada extra**, para cenários que precisam de catálogo controlado inteiro (catálogo vazio, tudo esgotado, seed determinístico) — nunca a base do isolamento, porque namespace pode mascarar comportamento real de concorrência e vazamento entre usuários. Seed/reset/purge nunca vazam entre namespaces.
- Estado previsível: dados de seed conhecidos e forma de resetar o estado antes dos testes.
- Nada de depender de rede externa, relógio real ou aleatoriedade sem seed nos cenários testados.

## Convenções de teste

- Testes independentes entre si, sem ordem obrigatória.
- Seletores por `data-testid` ou papel acessível, nunca por classe de estilo ou posição no DOM.
- Sem esperas fixas (`sleep`/`wait` por tempo); esperar por condição.
- Cada suíte cobre UI e API dos mesmos fluxos principais.

## Idioma e apresentação

- O portfólio mira vagas internacionais: inglês é o idioma principal do repositório.
- `README.md` em inglês e `README.pt-BR.md` em português, sempre atualizados juntos.
- Código, nomes de testes, commits e PRs em inglês. Documentação em `docs/` em inglês, com versão PT quando fizer sentido.

## Git

- Branch principal: `main`, protegida.
- Mudanças entram por pull request com CI verde.
- Commits pequenos e descritivos, em inglês, seguindo Conventional Commits (`feat:`, `test:`, `ci:`, `docs:`).
