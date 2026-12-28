# TASK-440 - Coorte conjunta de performance dos videos

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Consultar conversao canonica, visitas, acoes confirmadas e retencao na mesma
coorte por entrega/contexto/midia. Conectar ao compositor interno existente.
Preservar pesos, suavizacao de 30 oportunidades e precedencia de conversao.

## Criterios
- [x] Uma oportunidade por entrega com exposicao qualificada ou acao valida.
- [x] Fontes repetidas nao multiplicam oportunidades; referencia sem candidatos.
- [x] Retencao desconhecida separada de zero; ator excluido nao participa.
- [x] Ranking interno preserva contexto/autor e usa pesos aprovados.
- [x] PostgreSQL real, checks/build e ADR validados localmente.

## Operacao
Consulta somente leitura; sem schema, dependencia, segredo ou layout novo.
Nenhuma flag habilitada. Rollback de codigo; sem backfill ou acao manual.
Nao substitui consolidacao duravel nem autoriza limpeza dos eventos de 90 dias.
Feed adaptativo publico continua pendente.

## Validacao (0.1.981)
- 39 testes PostgreSQL/HTTP reais aprovados sem skips: coorte conjunta e
  regressao do catalogo, transporte frontend/API, fontes e compositor.
- Check completo da raiz aprovado nas quatro aplicacoes; backend com
  1774 aprovados e 85 skips opt-in. Os testes novos foram executados separados
  com opt-in, nao declarados concluidos por skip.
- Build backend aprovado; app compilado respondeu 200 em /health, /ready e
  /ping com versao conferida, flags desligadas e PostgreSQL local isolado.
- Integracao/smoke em Node 24.24.0; scripts pnpm ainda em 24.16.0 com aviso
  preexistente de engine. Nenhuma alteracao de toolchain.
- Sem layout, migration, ativacao, push ou deploy.
