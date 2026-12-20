# TASK-441 - Interesse individual por entrega da dobra

## Escopo
Ler retencao e visita ao perfil da mesma entrega, validando permissao,
identidade, ativacao e disponibilidade atual do video. Nao ativar o feed publico.

## Aceite
- [x] Retencao usa 50% e 15 segundos ou 60 segundos efetivos.
- [x] Visita ao perfil vale somente para a entrega observada.
- [x] Ausencia de medicao permanece desconhecida; nao encerra observacao.
- [x] Isolamento e disponibilidade validados com PostgreSQL local real.
- [x] Checks, build e saude local validados.

## Riscos e rollout
Leitura interna sem rota nova, migration, dependencias ou flags novas.
Rollback por reversao do commit local. Nenhuma acao manual de producao.
Ainda faltam persistencia/orquestracao das dobras e integracao publica.

## Validacao
36 testes de integracao PostgreSQL/HTTP aprovados, sem skips, incluindo cinco
cenarios novos. Check geral das quatro aplicacoes aprovado; backend com
1774 testes aprovados e 85 skips opt-in, integracao nova executada separadamente.
Build backend e /health, /ready, /ping compilados aprovados (200, versao 0.1.982).
Integracao e smoke em Node 24.24.0; pnpm usa 24.16.0 com aviso preexistente.
Sem migration, ativacao, push ou deploy. ADR-0767 atualizado.
