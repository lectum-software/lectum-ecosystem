# TASK-476 - Recarregamento com continuidade de interesse

Status: validada localmente em 0.1.1022; sem ativacao.

## Escopo

Documento novo inicia fluxo novo, herdando somente progresso validado do fluxo
anterior do mesmo visitante/contexto. Remount e retorno por focus/pageshow usam
o fluxo atual. Reload libera videos anteriores para ordenacao por memoria,
sem apagar interesse nem contar falta de medicao como rejeicao.

## Criterios

- [x] Fluxo novo preserva interesse e reordena vistos/pulados sem exclui-los.
- [x] Videos ainda nao observados podem reaparecer sem consumir segunda chance.
- [x] Cliques, ocultacoes, consentimento e reset continuam soberanos.
- [x] Origem concorrente/expirada nao restaura progresso indevido.
- [x] StrictMode/remount/retorno nao criam fluxos extras; retries sao idempotentes.
- [x] Testes PostgreSQL, cliente, checks, builds e smoke aprovados.

Contrato aditivo de start com previousStateId opcional; backend deve preceder
frontend no rollout. Backend antigo recusa o campo e cliente usa fallback
existente. Sem migration, dependencia, env ou layout novo; sem ativacao.
Rollback do cliente preserva estados existentes. Nao remover dados em rollback.

## Evidencias locais

- 313 testes do modulo com PostgreSQL isolado, sem skips.
- 62 testes de cliente, sem skips.
- Chrome real, 390 e 1440px: helper de ciclo executado com sessionStorage real,
  retorno estavel e sucessor apos reload. Nao representa login/E2E produtivo.
- Check integral, builds frontend/backend e check:version aprovados.
- Backend compilado: /health, /ready e /ping HTTP 200, versao 0.1.1022.

O ciclo validado usa a identidade/contexto atuais e IDs guardados na sessao do
navegador. Retomada de interesse entre novas sessoes/abas e sem esse ID ainda
precisa de auditoria/integracao; nao foi comprovada por este harness.

Contagem dos 20% de exploracao aguarda distincao entre escolhas de video e
exposicoes qualificadas; pergunta enviada ao usuario. Nao alterar a regra de
5 segundos/80% visivel nem ativar exploracao antes de fechar essa distincao.
