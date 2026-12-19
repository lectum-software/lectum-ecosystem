# ADR-0743 - Avisos de cortesia (TASK-382)

## Padronizacao visual em 18/12/2026

O email de cortesia reutiliza os campos invited_description, hello e reply_notification do template transactional, como o aviso de nova resposta. O corpo deixa o slot HTML bruto e passa pelo escape de texto existente. Builder puro permite validar os estados de 7/3/1 dias, com ou sem cobranca futura, sem enviar mensagens. Template global, agendamento, timeout, preferencias e reservas de entrega nao mudam. Rollback deste ajuste restaura somente a composicao do email; nao reenvia avisos anteriores.

Status: implementacao local; previa aprovada, publicacao e ativacao pendentes.
Previa dos avisos aprovada em 30/11/2026; publicacao continua pendente. Pedido adicional: prazo de concessao de 14 dias, sem alterar o padrao de 90 dias ou o calendario de avisos. A selecao padrao deixa de depender do indice da lista.

Reutilizar notification, notification_delivery, push e template transactional. Feature flag backend opcional COURTESY_EXPIRY_NOTICES_ENABLED=false; nenhum envio por startup ate ativacao explicita. Contrato aditivo courtesy_notice no billing/current; frontend antigo ignora, novo tolera ausencia.

Envios nas janelas de 24h que faltam 7, 3, 1 dias (ceil); banner continuamente nos ultimos 7 dias. Sem catch-up de etapas perdidas e sem avisos apos vencimento. Datas de exibicao America/Sao_Paulo. Valor so de contrato mensal BRL persistido, nunca catalogo atual. Setup Stripe exige operacao courtesy_renewal completa na mesma data; MP legado exige referencia de cartao do contrato.

Chave SHA-256 por assinatura/data/etapa/canal na PK existente de notification_delivery; createMany skipDuplicates arbitra workers sem migration. Provedor externo recebe no maximo uma tentativa; falha/timeout ambiguo nao tem retry automatico. Delivery queued apos crash precisa inspecao operacional (trade-off: evitar spam em vez de prometer exactly-once). Estado da conta/cortesia reavaliado por canal. Janela minima concorrente entre revalidacao e provider permanece, como demais envios externos.

Rollback: desativar flag e reiniciar backend. Historico preservado. Publicar backend/frontend com flag false, conferir candidatos e configurar origem publica/email/push existentes antes de ativacao. Sem mudancas em planos, cobrancas, provedores ou banco. Sem WhatsApp/modal. Preview usa fixtures locais sem disparar APIs.

A reserva e a persistencia da notificacao interna compartilham uma transacao; falha faz rollback de ambas. Email/push mantem reserva duravel antes do efeito externo. Regressao concorrente validada em PostgreSQL local descartavel, sem canais externos.
