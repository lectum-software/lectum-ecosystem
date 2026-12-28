# TASK-473 - Memoria entre superficies durante a rolagem

Status: validada localmente, sem publicacao.

## Escopo

Usar o inicio persistido do fluxo para evitar que novas dobras repitam videos
vistos ou pulados em outras superficies durante a mesma navegacao. Memoria
anterior continua apenas reordenando o catalogo. O horario e fornecido pelo
servidor, nao pelo visitante. Vincular uma identidade nao cria uma observacao.
Sem layout, migrations, mudanca da fila global ou ativacao. Reload e fechamento
generico de observacoes permanecem etapas separadas.

## Criterios

- [x] Inicio do fluxo permanece estavel entre revisoes e retomadas.
- [x] Evidencia recente impede repeticao; antiga apenas reordena.
- [x] Sem medicao confiavel nao ha exclusao adicional.
- [x] Identidade, midia e permissao isolam a memoria.
- [x] Testes, check integral, build, smoke e ADR validados.

Risco: confundir transferencia de identidade com nova observacao. Preservar
o horario da memoria ao vincular visitante. Rollback desliga apenas o filtro
temporal; dados existentes permanecem. Nenhuma acao de producao autorizada.

304 testes do modulo passaram com PostgreSQL habilitado; rodada final de
fluxo persistido passou 69 testes e catalogo passou 37, todos sem skips.
Typecheck, check raiz integral e build backend aprovados. Smoke compilado:
/health, /ready e /ping retornaram 200, versao 0.1.1019.
Logs locais: .tmp/task473-distribution-tests.log, .tmp/task473-flow-tests.log,
.tmp/task473-catalog-tests.log, .tmp/task473-root-check.log e
.tmp/task473-backend-build.log. Sem ativacao, push ou deploy.
