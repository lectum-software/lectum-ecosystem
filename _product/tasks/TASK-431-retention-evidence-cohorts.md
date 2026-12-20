# TASK-431 - Consulta de evidencias reais de retencao

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Ler exposicoes qualificadas por video e contexto em uma janela explicita.
Separar retencao desconhecida de faixa zero, preservar faixas exclusivas e
produzir referencia independente que exclui todos os candidatos consultados.
Nao inventar conversoes nem eventos auxiliares ausentes.

## Criterios
- [x] Consulta consistente, limitada e isolada por ativacao/contexto/periodo.
- [x] Faixas exclusivas, denominadores conhecidos e totais sem dados pessoais.
- [x] Referencia exclui candidatos e resultados vazios permanecem desconhecidos.
- [x] Validar com PostgreSQL real, checks e build/smoke locais.

## Evidencias
- PostgreSQL isolado: 7 testes de consulta/exposicoes passaram sem skips.
- Backend check: 1774 testes passaram, 80 ignorados; build concluido.
- Backend compilado local: /health e /ready responderam 200.
- Checks de tarefas, ADRs, encoding, segredos, fontes, ambiente e ciclos passaram.
- Toolchain local ainda emite aviso de Node 24.16 em scripts aninhados contra
  requisito >=24.22.1; revalidar no runtime suportado antes de publicar.
- Sem push, deploy ou ativacao de flags.

## Limites
Consulta interna, sem nova rota, esquema, UI, dependencia ou ativacao.
Nao substitui consolidacao persistente antes da exclusao de dados de 90 dias.
Ranking publico depende ainda de atribuicao/consolidacao de conversoes e acoes.
Rollback apenas de codigo; nenhuma acao manual de deploy nesta etapa.
