# ADR-0760 - Painel administrativo de indicacao recebida

Data: 2026-12-19
Status: Aceita para implementacao local

## Decisao
Preservar plano, pagamento, cortesia e historico financeiro. A indicacao recebida possui bloco proprio, com consulta independente, indicador acima do codigo, proxima etapa imediata e historico expansivel em ordem decrescente, com data/hora de Brasilia. Falha da consulta nao equivale a ausencia de indicacao.

GET /billing/referral deriva informacoes de selecao, registro, assinatura, credito e auditoria persistidos. Nao retorna hashes de identidade, payloads de gateway nem credenciais. Datas reservadas no estado activating nao comprovam inicio do teste. Cancelamentos historicos sem evidencia de autoria permanecem sem autor identificado. Os estados ilustrativos da previa que nao possuem evidencia persistida nao sao inventados em producao.

POST /billing/referral/cancel exige motivo e confirmacao forte e reutiliza cancelPendingReferralCheckout: propriedade, identidade do gateway, ausencia de cobranca/ativacao, locks e auditoria transacional. Encerramento durante o teste reutiliza a acao ja existente, no bloco de indicacao. Nenhum fluxo de exclusao de conta ou cancelamento de assinatura paga foi flexibilizado.

A tabela aditiva professional_referral_actions registra futuras acoes do usuario (solicitacao cancelada e renovacao cancelada), com unicidade por assinatura/acao. A escrita acompanha a transacao existente; o painel nao infere autor pela ausencia de auditoria administrativa. Repetir cancelamento de assinatura ja cancelada nao atribui retroativamente sua autoria ao usuario. Auditoria administrativa existente continua sendo a fonte para admin, incluindo motivo. Identificadores internos sem dados cadastrais permitem manter a trilha sem nova copia de PII.

## Rollout
Aplicar a migration 20261219040000_referral_action_audit antes do backend novo; depois publicar admin. Migration apenas adiciona tabela e indices, sem backfill, remocao ou alteracao de registros existentes. Versoes anteriores continuam funcionando. Nenhuma variavel nova. Sem publicacao nesta task.

## Validacao
Banco PostgreSQL isolado em 127.0.0.1:55439/lectum_referral_test. Integracoes de cancelamento pre-ativacao e encerramento de teste cobrem leitura do painel, autoria, preservacao da conta e bloqueio/liberacao da cortesia. Validacao Playwright usa aplicativo HTTP real, autenticacao normal e fixtures efemeras removidas ao final, sem endpoints simulados, em 1440px e 390px. Builder indisponivel; referencia e a previa aprovada pelo usuario.
