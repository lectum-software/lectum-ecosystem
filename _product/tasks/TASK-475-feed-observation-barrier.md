# TASK-475 - Medicoes pendentes antes da selecao

Status: validada localmente em 0.1.1021; sem ativacao.

## Escopo

Antes de iniciar, retomar ou avancar uma selecao, aguardar brevemente snapshots
e fechamentos ja iniciados por videos em outras superficies. Nao criar pulo,
interesse ou fechamento por navegar. Limite tecnico de 1500ms; falhas nao
bloqueiam feed e a medicao continua pelo transporte existente.

## Criterios

- [x] Medicoes e fechamento pendentes antecedem consulta do feed.
- [x] Sem pendencias nao ha atraso artificial nem envio de fechamento.
- [x] Troca de identidade, revogacao e abort impedem consulta antiga.
- [x] Erro ou timeout nao trava navegacao nem cria retry adicional.
- [x] Testes, checks e build locais aprovados.

Sem layout, schema, dependencia, env ou ativacao nova. Rollback remove a espera
do cliente sem alterar registros. Risco residual: com rede indisponivel, a
selecao pode anteceder a medicao; nao inventar evidencia no navegador.

## Evidencias locais

43 testes de reproducao/transporte e 56 de fluxo aprovados, sem skips.
Check integral da raiz, build frontend e check:version aprovados.
Teste de limite usa relogio controlado: 1499ms ainda espera, 1500ms libera;
o envio original pode terminar depois, sem ser cancelado ou repetido.
