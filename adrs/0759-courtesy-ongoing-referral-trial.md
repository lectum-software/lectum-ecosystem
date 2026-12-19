# ADR-0759 - Cortesia respeita vigencia do teste de indicacao

Status: aceito. Data: 2026-12-19.

## Contexto

O cancelamento de renovacao pode manter os dias restantes do teste. Verificar
somente o status cancelada da assinatura permite conceder cortesia indevidamente.

## Decisao

Reutilizar ongoingReferralTrialWhere por perfil tanto na resposta administrativa
quanto na concessao transacional, depois do lock do perfil. Estados trial e
cancelled com inicio passado e fim futuro impedem a concessao com erro seguro 409.
Encerramento explicito (expired) ou vencimento removem apenas este impedimento;
as verificacoes existentes de operacoes e assinaturas externas permanecem.

## Consequencias

Nao ha alteracao de cobranca, datas do teste, schema ou integracao externa.
Testes usam somente PostgreSQL local e verificam bloqueio, liberacao e preservacao
do impedimento por assinatura externa ativa. A previa completa segue separada.
