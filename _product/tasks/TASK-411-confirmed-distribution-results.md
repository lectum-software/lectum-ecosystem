# TASK-411 - Resultados confirmados persistentes

Data: 2026-12-20.
Status: concluida e validada localmente; sem ativacao produtiva.

## Escopo
Conectar o CTA compartilhado de WhatsApp ao registro duravel da fila, mantendo
compatibilidade de clientes antigos e os gates existentes de privacidade.
Nao ativar a fila em producao nem concluir integracao do feed nesta task.

## Criterios
- [x] Confirmacao enviada somente depois da modal e verificacao de acesso.
- [x] Contato validado no servidor e a fonte; analytics paralelo nao comanda saldo.
- [x] Registro unico por visitante/profissional, retries e concorrencia idempotentes.
- [x] Reconciliar visitante com conta sem unir duas contas diferentes.
- [x] Respeitar tres resultados por rodada e cinco para prioridade inicial.
- [x] Sem marco de ativacao ou opt-in, nenhuma nova contagem.
- [x] Retomar falhas sem bloquear encaminhamento ao WhatsApp.
- [x] Migration expansiva e testes concorrentes no PostgreSQL isolado.

## Validacao

- db:migrate aplicado no PostgreSQL isolado 127.0.0.1:55461/lectum_distribution_test.
- Teste real do ledger: concorrencia, retry, historico anterior, identidade,
  rodada, lancamento, recusas, falha/retomada e conta removida.
- Backend check: 1731 aprovados, 73 integracoes opcionais ignoradas; build aprovado.
- Frontend check e typecheck aprovados; aviso de preco validado em Chrome real
  (2 testes aprovados, sem contato externo).
- ContactRepository permite perfil publicado sem video de apresentacao. Pagina
  legada separa consentimento de servico da permissao de medicao.
- Integracao adaptativa com feed/reels permanece na TASK-406, nao nesta entrega.

## Operacao
VIDEO_DISTRIBUTION_RESULTS_ENABLED e opcional e false por padrao. Ativar exige
marco persistente revisado. A migration deve anteceder backend; frontend antigo
continua sem sinal de confirmacao e nao entra na nova contagem. Rollback desliga
opt-in e preserva tabelas/dados. Sem push/deploy. Nenhuma escrita remota autorizada.
