# TASK-467 - Invalidacao de entregas encerradas

Status: validada localmente, sem publicacao.

## Escopo

Preparar a conexao da limpeza de aprendizado: quando o servidor desabilita
uma entrega antiga, descartar os snapshots do controlador e todo o historico
de renderizacao compartilhado entre feed e reels. Erros transitorios continuam
preservando a entrega, sem confundir indisponibilidade com revogacao.

## Criterios

- [x] Resposta disabled invalida snapshots de entrega e de retomada.
- [x] Resume/advance disabled limpam videos, encerram continuacao e usam fallback.
- [x] Respostas pending/conflict/unavailable preservam a politica existente.
- [x] Testes de controlador/sessao, check e documentacao validados.

Nao inclui ainda o botao visual de limpeza, nem a retencao de 90 dias.

53 testes do cliente e 68 testes PostgreSQL/HTTP aprovados, sem skips.
Build backend e smoke compilado aprovados: health/ready/ping 200 e feed 204
com flags desligadas. Sem schema, dependencia, env ou ativacao nova.
Check raiz integral aprovado em .tmp/task467-root-check.log; versao 0.1.1013.
Tentativas iniciais detectaram o contrato ainda normalizado como unavailable;
backend, parser e testes HTTP foram corrigidos e revalidados em conjunto.
