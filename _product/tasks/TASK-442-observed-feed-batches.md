# TASK-442 - Dobras internas com observacoes persistidas

## Escopo
Conectar evidencias por entrega ao compositor interno com fila e ranking reais.
O encerramento da observacao vem de estado confiavel do servidor, nao de
parametro publico. Persistencia desse estado e rota adaptativa continuam pendentes.

## Aceite
- [x] Retencao e visita ao perfil preservam o profissional na proxima dobra.
- [x] Ausencia de medicao/observacao aberta nao significa rejeicao.
- [x] Video indisponivel nao incrementa penalidade nem bloqueia avancar.
- [x] Contato confirmado remove apenas o contatado; os demais continuam.
- [x] Segunda chance, isolamento e repeticao validados em PostgreSQL real.
- [x] Checks, build e saude local aprovados.

## Validacao
Versao 0.1.983. Suite focada: 66 testes aprovados sem skips (47 de integracao
PostgreSQL/HTTP e 19 de politica). Check geral aprovado; backend com 1776
aprovados, 86 skips opt-in e zero falhas. Build backend e saude compilada
aprovados: /health, /ready e /ping retornaram 200, com versao conferida.
Primeiro check encontrou oscilacao no teste frontend de timeout de 20ms;
reexecucao isolada passou os 32 testes e novo check geral passou sem alteracao
desse teste. Integracao e smoke com Node 24.24.0; pnpm ainda informa runtime
interno 24.16.0 abaixo da engine declarada. Nenhuma alteracao de toolchain.

## Operacao
Sem layout, schema, dependencias ou flags novas. Sem ativacao publica,
push ou deploy. Rollback de codigo; nenhuma acao manual em producao.
