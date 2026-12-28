# TASK-469 - Consolidacao diaria de desempenho

Status: validada localmente, sem publicacao.

## Escopo

Persistir snapshots diarios UTC por ativacao, com metricas agrupadas por
profissional, video e contexto, sem identificadores de visitantes. Reprocessar
substitui o snapshot atomicamente; nao soma contagens antigas. Nao descartar
eventos nem ligar job nesta etapa. Integracao dos leitores, fechamento contra
eventos tardios e descarte de 90 dias sao gates posteriores obrigatorios.

## Criterios

- [x] Migration aditiva aplicada somente no banco local isolado.
- [x] Consolidacao preserva oportunidades, acoes, contatos e retencao.
- [x] Tempo bruto e percentual conservados separadamente, sem inventar medicao.
- [x] Repeticao, limites UTC, falha e isolamento validados em PostgreSQL real.
- [x] Checks/build e ADR registrados, sem deploy ou rotina automatica.

Risco: novo armazenamento cresce por dia/contexto/video. Rollback: parar chamadas
ao repositorio, mantendo tabela; nenhuma contracao de schema necessaria. Nenhuma
env nova. Snapshots sao revisaveis, nao certificados para autorizar exclusao.

Validacao PostgreSQL: 17 testes passaram sem skips, combinando o leitor de
evidencia existente com snapshots. Inclui 10001 grupos para verificar recusa
sem truncamento, concorrencia, acoes tardias, contatos repetidos, atores
excluidos e preservacao do resumo anterior. Fonte detalhada permaneceu intacta.
Log local: .tmp/task469-postgres.log. Typecheck aprovado. Versao 0.1.1015.

Check raiz integral aprovado (.tmp/task469-root-check.log), build backend
aprovado (.tmp/task469-backend-build.log). App compilado com banco isolado:
/health, /ready e /ping responderam 200, versao 0.1.1015. Nenhum job foi iniciado.
