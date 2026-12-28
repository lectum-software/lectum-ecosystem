# TASK-422 - Persistencia de exposicoes qualificadas

Status: validada localmente; coleta publica pendente.
Data: 2026-12-20.

## Escopo
Persistir snapshots cumulativos normalizados de reproducao por exposicao emitida
pelo servidor. Reenvios e concorrencia nao criam oportunidades extras. Nao expor
HTTP antes de integrar emissao e validacao dos heartbeats no feed.

## Criterios
- [x] Migracao aditiva aplicada no PostgreSQL local isolado.
- [x] Marco, permissao, identidade e vinculo imutavel validados.
- [x] Cinco segundos com 80% visivel; snapshots atrasados nao reduzem contagem.
- [x] Concorrencia, recusa e isolamento cobertos com banco real.
- [x] Checks e build locais.

## Operacao
Sem coleta habilitada, sem tarefa de exclusao. A retencao de 90 dias depende de
consolidacao verificada em etapa posterior. Rollout: migracao antes do consumidor;
versao anterior ignora tabela nova. Rollback: desabilitar consumidor/manter tabela,
sem apagar registros. Nenhuma variavel obrigatoria, package ou UI nova. Nao publicar.

## Evidencias e limites
- db:migrate aplicou 20261220160000_distribution_video_exposures no banco
  lectum_distribution_test, 127.0.0.1:55461. Sem reset ou backfill.
- Quatro testes focados passaram, incluindo integracao real sem skip e oito
  chamadas concorrentes. Fixtures removidas no finally.
- Backend check passou: 1760 testes aprovados, zero falhas e 79 integracoes
  opcionais ignoradas na suite geral. Integracao nova executada separadamente.
- Build, versao, tasks, ADRs, tamanho, ciclos, encoding, source-safety, segredos
  e diff passaram. Sem tela alterada ou smoke HTTP/browser nesta etapa interna.
- Versao 0.1.963. pnpm aninhado ainda alerta Node 24.16 inferior ao minimo
  24.22.1; revalidar runtime suportado antes de publicar.
- Ainda faltam emissao persistente dos IDs, admissao de heartbeat, reconciliacao
  da identidade das exposicoes ao login e integracao com catalogo/ranking.
  O repositorio recebe metadados confiaveis do servidor, nunca IDs arbitrarios
  do cliente. A contagem retornada nao inclui contatos precoces nem substitui
  o denominador de conversao. Nenhum evento e coletado automaticamente.
