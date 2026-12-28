# TASK-443 - Estado persistido da dobra

## Escopo
Persistir os cinco membros e seus contadores em snapshot interno, com identidade,
contexto, revisao otimista e validade maxima de 90 dias. Nao aceitar progresso
arbitrario do cliente. Orquestracao publica e historicos de paginacao seguem pendentes.

## Aceite
- [x] Snapshot sobrevive a nova instancia do repositorio.
- [x] Identidade, contexto, permissao e entregas validados no servidor.
- [x] Duas gravacoes concorrentes nao sobrescrevem progresso.
- [x] Expiracao e limpeza limitada preservam eventos e resultados originais.
- [x] Migracao local, testes reais, check, build e saude aprovados.

## Validacao
Versao 0.1.984. Migration 20261221001658_distribution_feed_state criada/aplicada
por db:migrate no PostgreSQL isolado em 127.0.0.1:55461, sem reset ou db push.
Suite real com 18 testes aprovados, zero skips: inclui retomada de membros
persistidos apos WhatsApp, concorrencia, consentimento real de conta, logout,
expiracao, limpeza limitada e exclusao em cascata da conta.
Check geral aprovado (backend: 1776 aprovados, 86 skips opt-in, zero falhas).
Build backend e smoke compilado aprovados: /health, /ready e /ping 200, versao
conferida. Integracao e smoke com Node 24.24.0; permanece aviso preexistente do
runtime interno 24.16.0 do pnpm. Sem alteracao de toolchain.

## Operacao
Expansao aditiva de uma tabela vazia; backend antigo continua compativel.
Aplicar migration antes do novo backend. Sem flag, dependencia ou rota nova.
Rollback de codigo mantendo tabela; sem drop ou backfill. Sem publicacao nesta task.
