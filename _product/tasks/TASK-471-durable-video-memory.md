# TASK-471 - Memoria minima de videos vistos e pulados

Status: validada localmente, sem publicacao.

## Escopo

Separar marcadores pessoais minimos dos eventos detalhados antes de qualquer
retencao de 90 dias. Registrar visto somente com exposicao qualificada; pulo
somente com reproducao confiavel inferior a dois segundos encerrada. Nao
transformar passagem sem medicao em desinteresse. Integrar reset e impedir
recriacao por heartbeat de entrega anterior a limpeza. Preservar consentimento,
isolamento de identidade e contatos. Nao ligar descarte automatico.

## Criterios

- [x] Schema aditivo aplicado ao banco local isolado.
- [x] Marcadores capturados pelas medidas reais e fechamento validado.
- [x] Reset, aliases e concorrencia nao recriam aprendizado antigo.
- [x] Sem consentimento/identidade valida nao ha gravacao ou leitura pessoal.
- [x] Testes PostgreSQL, checks, build e smoke aprovados.

Integracao da reordenacao entre visitas sera validada separadamente; nao usar
estes marcadores como exclusao permanente de catalogo. Sem backfill ou exclusao
de eventos nesta etapa. Rollback ignora tabelas aditivas, sem perda dos eventos.

185 testes de integracao PostgreSQL passaram sem skips (.tmp/task471-postgres.log).
Migracoes aditivas aplicadas e nova execucao de db:migrate confirmou sincronismo.
Typecheck e check raiz integral aprovados (.tmp/task471-root-check.log).
Build backend aprovado (.tmp/task471-backend-build.log); /health, /ready e /ping
compilados retornaram 200 no banco isolado, versao 0.1.1017. Sem push/deploy.
