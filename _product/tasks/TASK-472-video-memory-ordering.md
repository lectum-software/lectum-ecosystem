# TASK-472 - Ordem pessoal sem excluir videos do catalogo

Status: validada localmente, sem publicacao.

## Escopo

Conectar memoria minima a selecao real de novas dobras. Ineditos precedem
pulados, que precedem vistos; dentro de cada faixa manter interesse, temas,
fila e reserva limitada. Exclusao de entregas da rolagem atual permanece
separada: uma memoria antiga reordena, nao remove o video para sempre.
Respeitar identidade atual da midia, consentimento e reset. A mudanca de ciclo
no reload do navegador sera integrada separadamente, sem alterar o retorno
do WhatsApp nesta etapa. Sem novos layouts, migrations, envs ou ativacao.

## Criterios

- [x] Ineditos de outros profissionais precedem vistos da frente da fila.
- [x] Pulados e vistos continuam selecionaveis apos esgotar faixas anteriores.
- [x] Memoria real usa identidade da midia e nao afeta outros visitantes.
- [x] Reserva e exclusao da rolagem atual continuam limitadas e independentes.
- [x] Recusa de medicao nao usa memoria pessoal.
- [x] Testes, check integral, build, smoke e ADR aprovados.

Rollback retorna a selecao anterior sem apagar memoria. Risco: alterar
concentracao das dobras ao esgotar videos ineditos; testes precisam cobrir
continuidade de interesse e troca de faixa. Nenhuma publicacao nesta tarefa.

304 testes do modulo passaram com PostgreSQL habilitado, sem skips
(.tmp/task472-distribution-tests.log). Rodada adicional com substituicao real
da midia: 37 testes passaram (.tmp/task472-catalog-tests.log). Typecheck aprovado.
Check raiz aprovado (.tmp/task472-root-check.log), build backend aprovado
(.tmp/task472-backend-build.log) e /health, /ready, /ping compilados retornaram
200, versao 0.1.1018. Sem push/deploy. A fronteira de uma nova visita e a
exclusao de videos assistidos fora do feed durante o mesmo fluxo ainda exigem
integracao de ciclo; nao se declara o comportamento completo de reload pronto.
