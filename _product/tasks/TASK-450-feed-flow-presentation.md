# TASK-450 - Conteudo publico das dobras adaptativas

## Escopo
Enriquecer a entrega persistida com o DTO publico existente do post, mantendo
o video escolhido pela fila e seu identificador de exposicao. Revalidar o
catalogo, nao trocar silenciosamente por outra resposta e preservar anonimato
e estados pessoais. Transporte permanece desligado; frontend ainda pendente.

## Aceite
- [x] Ordem e destaque exatos para originais e respostas, inclusive aninhadas.
- [x] Conteudo removido, bloqueado, substituido ou indisponivel nao e entregue.
- [x] Serializacao publica existente e estados pessoais isolados por conta.
- [x] Testes reais PostgreSQL/HTTP, check, build e smoke local.

## Evidencias locais (0.1.991)
- Suite observed-feed-batch: 61 testes PostgreSQL/HTTP passaram, sem skips.
- pnpm check geral, typecheck e build backend passaram.
- Aplicacao compilada: /health, /ready e /ping responderam 200; transporte
  desativado respondeu 204, preservando o rollout desligado.
- Logs locais: .tmp/task450-integration.log, .tmp/task450-check.log,
  .tmp/task450-typecheck.log, .tmp/task450-build.log e .tmp/task450-smoke.log.
- Integracao do frontend e medicao de desempenho com volumes reais pendentes.

## Operacao
Sem schema, migration, dependencia, nova flag ou alteracao visual.
Campo aditivo post em cada video. Rollback remove o campo e mantem snapshots.
Sem push/deploy/ativacao; nenhum dado de producao e usado nos testes.
