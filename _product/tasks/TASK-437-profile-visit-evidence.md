# TASK-437 - Evidencia de visitas ao perfil por video

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Consultar visitas ao perfil admitidas pela TASK-433, separadas de contatos.
Deduplicar por exposicao, preservar contexto, periodo e identidade da midia.
Visita antes de cinco segundos entra como oportunidade de acao, sem fabricar
exposicao qualificada. Referencia independente exclui todos os candidatos.

## Criterios
- [x] Visitas repetidas na mesma exposicao contam uma vez.
- [x] Contexto, ativacao, periodo e candidatos isolados em snapshot consistente.
- [x] Visita precoce nao vira clique nem exposicao qualificada.
- [x] Rota real de perfil e fixture PostgreSQL validam a consulta.
- [x] Checks, build, saude e ADR; entrega em commit local.

## Validacao
Versao 0.1.978. Integracao real PostgreSQL/HTTP: 18 passaram, nenhum skip.
Integracao e typecheck executados diretamente em Node 24.24.0.
Check padrao backend: 1774 passaram, 84 skips, nenhuma falha.
Build passou; app compilado respondeu 200 em /health, /ready e /ping,
com versao conferida e flags de distribuicao desligadas. Sem schedulers.
Guards de raiz e git diff --check passaram. Scripts pnpm ainda reportam
Node 24.16.0; toolchain nao alterado nesta task.

## Limites
Consulta interna, nao agregado duravel. Nao autoriza apagar eventos em 90 dias.
Peso aprovado de visita permanece 0.2 na politica existente; nao produzir
score auxiliar completo com zeros inventados para acoes ainda nao coletadas.
Denominador deste sinal inclui exposicoes qualificadas ou com visita valida;
nao deve ser misturado diretamente ao denominador de conversao.
Sem schema, endpoint, flag, dependencia, permissao ou layout novo.
Sem push/deploy. Rollback de codigo; sem acao operacional produtiva.
