# TASK-452 - Controlador compartilhavel da dobra
## Escopo
Controlar a entrega atual para compartilhamento entre feed e reels, sem montar
UI nem substituir a paginacao existente. Retomar antes de avancar para obter a
revisao atualizada pelo encerramento das observacoes e contatos.
## Aceite
- [x] Uma transicao por vez; sem retry, polling ou fila paralela no cliente.
- [x] Retomada preserva ordem do servidor; troca de identidade descarta o estado.
- [x] Entrega vazia pode buscar outros elegiveis; pending nao apaga a entrega.
- [x] Testes unitarios, transporte real local e check geral aprovados.
## Evidencias locais (0.1.993)
- 23 testes frontend do cliente/controlador aprovados.
- 62 testes PostgreSQL/HTTP reais, sem skips, incluindo retomada pelo controlador.
- pnpm check geral passou; suites condicionais mantiveram seus skips existentes.
- Logs: .tmp/task452-integration.log e .tmp/task452-check.log.
- Banco local encerrado. Sem push, deploy, ativacao ou alteracao visual.
## Operacao
Sem schema, pacote, ativacao, layout ou alteracao produtiva. Rollback remove o
controlador. Montagem no feed/reels e fechamento de observacoes ainda pendentes.
