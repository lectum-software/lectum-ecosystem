# TASK-439 - Transporte das acoes auxiliares no frontend

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Conectar util, salvar, favoritar e compartilhar confirmados a exposicao emitida
no card/reels. Preservar identidade e permissao desde o inicio da acao.
Nao mudar pesos, fila, layout ou flags produtivas.

## Criterios
- [x] Transporte limitado, sem retry automatico nem armazenamento persistente.
- [x] Somente confirmacao positiva; revogacao/troca de conta invalida envio.
- [x] Posts/respostas/reels preservam o alvo original.
- [x] Testes locais, typecheck/check/build e ADR preparados para commit local.

## Operacao
Contrato aditivo TASK-438; backend antigo ou desligado nao afeta acao principal.
Sem migration, segredo, dependencia ou layout novo. Rollback de codigo.
Coorte conjunta/ranking adaptativo e consolidacao duravel permanecem pendentes.

## Validacao (0.1.980)
- Frontend check completo aprovado; build webpack aprovado.
- 32 testes de transporte/reproducao aprovados, incluindo seis novos cenarios.
- PostgreSQL/HTTP: 29 testes sem skips; transporte real do frontend enviou as
  quatro confirmacoes depois das mutacoes reais, em rota autenticada.
- Regressao focal de cards/compartilhamento: 102 aprovados, um skip preexistente.
- Typecheck backend em Node 24.24.0; guards de arquitetura, ciclos, seguranca,
  encoding, env, tasks, ADR e versao aprovados.
- Frontend compilado: /version 200 com 0.1.980; servidor local encerrado.
- Scripts pnpm ainda usam Node 24.16.0 com aviso de engine; integracao e smoke
  executados em Node 24.24.0. Sem alteracao de toolchain.
- Nenhuma mudanca visual ou flag publica habilitada; sem push/deploy.
