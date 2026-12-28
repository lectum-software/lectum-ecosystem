# TASK-417 - Sequencia de destaques do feed nos reels

Data: 2026-12-20.
Status: validada localmente; sem publicacao.

## Escopo
Home e comunidade fornecem aos reels o video realmente destacado no card,
em vez de expandir automaticamente todas as respostas de cada post. Preservar
o contrato de discussao dentro do post e as publicacoes do perfil.
Este consumidor segue a ordem recebida do feed; nao ativa o ranking adaptativo.

## Criterios
- [x] Transportar identidade exata do video/resposta exibido.
- [x] Reels do feed seguem somente os destaques na mesma ordem.
- [x] Mesmo post com respostas diferentes pode ter entradas distintas.
- [x] Midia removida nao e substituida silenciosamente por outra resposta.
- [x] Paginacao do feed, erros e caminhos antigos preservados.
- [x] Testes de dominio e React/Chrome; check e build frontend.

## Validacao
- Queue real em React/Chrome: 43 testes passaram, sem skips.
- Frontend: Biome, ESLint, TypeScript e suites do check passaram ate
  test:release-batch. Esta suite encontrou CSS ainda ausente durante build
  concorrente; repetida apos o build: 67/67 passaram. Ultima suite do check,
  test:theme-selection: 10/10 passaram. Nenhuma falha restante dessas suites.
- Build frontend completo: passou, versao 0.1.958.
- Checks de versao, tasks, ADRs, tamanho, ciclos, encoding e diff passaram.
- Runner pnpm aninhado ainda avisa Node 24.16 abaixo do minimo de 24.22.1;
  revalidar runtime suportado antes da publicacao.
- Testes de componente controlam a fronteira HTTP. Nao comprovam o funil
  adaptativo completo contra API real, que permanece fora desta task.

## Operacao
Sem schema, dependencia, permissao, tracking ou layout novos.
Sem push/deploy. Rollback remove selection=featured dos consumidores.
O motor adaptativo e sua persistencia continuam pendentes; selecao usa o feed
atual ate sua integracao. Builder indisponivel; mantido layout real existente.
