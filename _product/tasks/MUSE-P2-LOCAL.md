# Muse P2 — relatório local e roteiro de publicação OFF

Data: 29/12/2026, America/Sao_Paulo. Candidato local: 0.1.1056. Sem publicação ou ativação.

## Origem e isolamento

Clone work/lectum-muse-p2, branch homolog, base a83424489ba9a7d7234df90a19493c99c137e23c (árvore do candidato 0.1.1055). Não há remote configurado. Dependências reutilizadas por junction, fontes e saídas próprias. PostgreSQL exclusivo 127.0.0.1:55473/lectum_muse_p2; nenhum banco do outro chat foi usado. Reserva TASK-509/ADR-0780/migration confirmada pelo chat paralelo, que informou HEAD 4a7d938d5 sem colisão.

## Alterações

- Snapshot canônico: leitura expira em 30 dias contados do recebimento; analytics, monitoring e meta usam ai_contact_active. Ausência de evidência não prova ausência de atividade. Fontes canonical/legacy continuam separadas.
- Expurgo físico: operação independente de MUSE_RETENTION_ENABLED. Dry-run padrão; apply exige MUSE_CONTACT_RETENTION_ENABLED=true. Advisory lock exclusivo, lock timeout de 1s, statement timeout de 5s, transação de 10s; até 500 snapshots, 500 tickets vencidos e 500 smokes vencidos por chamada. backlog_at_least é limitado a 501, não total exato. Repetir lotes até zero; nenhuma agenda foi criada.
- Tickets: cinco minutos, uso idempotente; vinculados a profissional, sessão/visitante pseudonimizados e recibo existente de permissão. Depois de vencer/apagar, reenvio é recusado. Novo ticket representa nova ação; únicos por sessão/profissional/dia continuam calculados separadamente. Marcador booleano contact_requests.muse_canonical impede virar legado após apagar snapshot, sem guardar chave de idempotência permanente.
- Recusa/revogação: navegador elimina cache e payload pendente; servidor revalida recibo e usa SHARE lock. Revogação serializa com a captura e remove tickets, snapshots e smokes vinculados no mesmo commit. Sem conexão, recusa local impede nova captura naquele navegador, mas exclusão remota exige o pedido de revogação chegar ao servidor. Dados funcionais legados de contato/consentimento e seus identificadores continuam sujeitos às políticas existentes; não são apagados por este lote.
- Permissão: reutiliza o recibo/document_version atual; visitante sem recibo válido não gera snapshot canônico. Não constitui validação jurídica da finalidade do consentimento atual. Snapshots antigos sem permission_key não são vinculados retroativamente por suposição; expiram pela regra de 30 dias.
- Smoke: POST /api/private/directory/psychologists/:id/muse-intent aceita x-muse-smoke somente quando o hash e a flag internos autorizam. Ticket servidor marca smoke; campo público não decide isso. Contato de teste vai apenas para ai_contact_smoke; não cria contact_request nem aciona notificação/resultado de distribuição. Frontend suprime eventos de clique GA4/Meta ao receber o ticket de smoke. Não enviar telefone, não abrir wa.me e não usar paciente real. Se emissão falhar, abortar o smoke; não continuar pelo fallback legado.
- Guard: scripts/muse-off-guard.mjs valida deadline de até uma hora, destinatário e imagem fixa. Adapters devem ser arquivos absolutos privados de root. OFF do banco/configuração/runtime/frontend é tentado mesmo com falha de outro passo; verifica e notifica, com até três tentativas. Ensaio local declara explicitamente resultado simulado e zero ações remotas. Adapters reais e destino NÃO provisionados; não há garantia operacional de alerta enquanto isso não for validado.

## Schema

Única migration nova: 20261229180000_muse_contact_lifecycle, aditiva; aplicada por pnpm --dir backend db:migrate apenas no banco P2, sem reset. São 172 migrations locais.

Adições: contact_requests.muse_canonical; ai_contact_snapshot.permission_key/index; ai_contact_control (OFF inicial), ai_contact_lifecycle, ai_contact_tickets, ai_contact_smoke; view ai_contact_active; triggers de revogação e marcador de fonte. Nenhuma migration anterior editada. Sem alteração de regra social ou algoritmo.

## Retenção e cobertura

| Conjunto | Prazo/controle | Limitação operacional |
|---|---|---|
| Snapshot de contato | 30 dias; view + expurgo próprio | Sem job autorizado, leitura expira mas dado físico aguarda apply |
| Ticket | 5 minutos; rejeição em uso | Exclusão física pelo expurgo em lotes |
| Smoke segregado | 30 minutos | Exclusão física pelo mesmo expurgo |
| Auditoria ai_read_access | 90 dias, operação existente MUSE_RETENTION_ENABLED | Não cobre snapshots; nenhuma rotina ativada |
| Cursores | 24h, operação existente | Mantém mecanismo existente |
| Lifecycle | Estados ON/OFF/prazo/contagens sem identidade | Crescimento operacional; não guarda pseudônimo |

Analytics informa cutoff, lifecycle observado, limite e truncamento. Expiração de deadline pode fechar captura sem linha OFF: o prazo no lifecycle é a evidência. Zero observado não é zero real. Clique não comprova mensagem enviada ou lead qualificado. Export de 18/12/2026 permanece pendente.

## Comandos preparados (não executados remotamente)

Após build, em executor aprovado e com ambiente protegido:

```sh
node dist/operations/muse/contact-lifecycle.js purge
# Apenas com aprovação de expurgo e MUSE_CONTACT_RETENTION_ENABLED=true:
node dist/operations/muse/contact-lifecycle.js purge --apply
# Controle OFF requer MUSE_CONTACT_CONTROL_ENABLED=true somente no executor:
node dist/operations/muse/contact-lifecycle.js off
# ON exige autorização separada; prazo ISO no máximo uma hora:
node dist/operations/muse/contact-lifecycle.js on <ISO_DEADLINE>
node scripts/muse-off-guard.mjs --rehearse <MANIFEST_PRIVADO>
```

O comando on não altera flag do runtime. A captura requer simultaneamente flag, chave de pseudonimização, deadline de ambiente e controle persistido válido. Desligar flag bloqueia a próxima admissão; transações já admitidas podem concluir dentro do timeout. Revogação confirmada remove a evidência dessas transações pelo lock do recibo.

## Configuração futura OFF

Manter RUN_DB_MIGRATIONS=false e todas as flags Muse existentes OFF. Novas variáveis:

```dotenv
MUSE_CONTACT_CAPTURE_UNTIL=
MUSE_CONTACT_RETENTION_ENABLED=false
MUSE_CONTACT_CONTROL_ENABLED=false
MUSE_CONTACT_SMOKE_ENABLED=false
MUSE_CONTACT_SMOKE_TOKEN_HASH=
NEXT_PUBLIC_MUSE_CONTACT_CAPTURE_ENABLED=false
NEXT_PUBLIC_MUSE_VIDEO_MEASUREMENT_ENABLED=false
```

MUSE_READ_UNTIL é opcional; quando definido, inválido ou vencido fecha a leitura antes de autenticar. Não inserir vazio por acidente em um piloto autorizado. MUSE_CAPTURE_PSEUDONYM_KEY e credenciais de leitura ficam vazias na publicação OFF. Nenhum segredo real foi gerado.

## Roteiro de publicação OFF separado

1. Túlio aprova publicação OFF, executor único e janela. Conferir trabalho paralelo, árvore final, versão, diff, checks e backup/restore recente. Resolver disco/logs antes de build remoto: último relato era 1,42 GB livre e 8,4 GB de logs sem rotação; esse relato não foi reconferido por Codex.
2. Comparar integralmente migrations/checksums remotos; esperar base 171 e somente a nova migration ausente, preservando única exceção histórica já aprovada. Parar em divergência. Não inferir estado atual da evidência antiga.
3. Preservar artefatos de retorno e persistência de Environment. Preparar novas chaves OFF/vazias, RUN_DB_MIGRATIONS=false efetivo, autodeploy Dokploy OFF e Vercel exit 0.
4. Build backend isolado e fixar image ID; executor Prisma único separado, somente migration aprovada. Falha/timeout: parar, sem retry/resolve/reset automático.
5. Publicar backend OFF por imagem imutável, conferir health/ready/ping e runtime sanitizado; controle ai_contact_control.enabled=false. Frontend build manual com ambas as flags públicas false. Admin/Video/Redis sem rollout.
6. Smokes sem token e integração OFF; intent 404 sem data, leitor indisponível, contagens sem aumento. Nenhum clique real para validar publicação OFF.
7. Retorno: desligar captura/controle, restaurar imagem pré-release e deployment frontend OFF previamente conferidos. Manter schema aditivo; nunca down migration. Não restaurar automaticamente flags/credenciais ON. Confirmar paths e permissões dos archives atuais antes da janela.

## Gates e pendências

Validações locais detalhadas no relatório de evidências do lote. Não confundir teste sintético em banco isolado com aceite histórico ou validação do provedor. O ensaio do guard não envia mensagem real.

Antes de ativar: destinatário e recebimento de alerta, adapters remotos verificados, capacidade/log rotation, proxy/Cloudflare/Sentry sanitizados, política de revogação e finalidade aprovadas, janela e volume/limites de parada, rotina de expurgo autorizada, segredos provisionados no cofre sem exposição. Captura frontend Production alcança visitantes elegíveis globalmente; não há allowlist. Alterações sociais, feed/medição, histórico, termos e downloads ficam fora deste P2.

Migration SHA256: `c67470b5a1d69bf56fc67253c51c889572c90d0da2c73d04b5655618325d58a4`. Bytes aplicados preservados nominalmente em .gitattributes (um CRLF final); não editar/normalizar nem aceitar checksum alternativo automaticamente.

## Evidências locais

- `pnpm --dir backend db:migrate`: exit 0; migration aplicada somente em 127.0.0.1:55473/lectum_muse_p2, schema sincronizado, sem reset.
- `pnpm --dir backend build`: aprovado em 0.1.1056. A primeira tentativa detectou tipagem estrita nos testes; corrigida e recompilada com sucesso.
- `pnpm --dir frontend build`: aprovado em 0.1.1056, ambas as NEXT_PUBLIC_MUSE_* false; sem source maps públicos. Aviso preexistente de importação Sentry depreciada, sem erro de build.
- Suíte focada backend: 5 testes aprovados, 0 falhas, 55,8s no último ensaio (integração PostgreSQL: 42,7s sob compilação concorrente). Inclui ticket duplicado concorrente, recibo ausente, TTL, revogação concorrente com escrita real, ticket vencido, reenvio após expurgo, smoke HTTP servidor, 501 snapshots em 500+1, canonical separado de legacy, deadline/read OFF.
- Frontend: 4 testes aprovados, 0 falhas, 5,3s. Recusa durante request, troca de recibo, prazo vencido, remoção do cache e transporte real com portas externas isoladas: zero chamadas de distribuição e GA4 no smoke. Nenhuma chamada real a Google/Meta foi realizada.
- Guard: ensaio local com flags OFF, `remote_actions=0`, `off_verified=null`, `notification_delivered=null`; sucesso explicitamente simulado. Dois testes verificam falhas independentes e configuração inválida. Destino real não testado.
- Pós-check PostgreSQL local: migrations=172, snapshots=0, tickets=0, smoke=0, enabled_controls=0. Fixtures removidas; lifecycle de testes permanece apenas neste banco descartável.
- Check integral do repositório: pnpm check aprovado (exit 0), incluindo frontend, backend, admin, video e testes do guard. Nenhuma etapa de produção executada.

Tempos acima são os medidos pelos testes, não estimativa de operação produtiva. Não houve medição confiável de tempo ativo total ao longo das retomadas; não atribuir a validação um total inventado.

Limites do aceite: browser real contra infraestrutura produtiva, entrega de alerta, adaptadores de retorno remoto, proxy/Cloudflare/Sentry e reconciliação de 18/12 não foram validados nesta etapa. Testes opcionais do monorepo que requerem Playwright/bancos de outros módulos permanecem opt-in; o teste PostgreSQL P2 foi habilitado explicitamente no banco dedicado.

Smoke do artefato backend compilado, somente loopback e sem importar bootstrap de schedulers: /health=200, /ready=200, /api/private/ai-read/v1/meta=404 sem data. Nenhuma chamada produtiva foi usada como evidência.

Resumo final do backend no check integral: 1.973 testes, 1.858 aprovados, 115 opt-in não executados, zero falhas; duração 179,2s. O ensaio P2 PostgreSQL separado continua adicional a essa suíte.
