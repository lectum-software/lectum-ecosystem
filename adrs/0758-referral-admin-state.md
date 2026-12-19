# ADR-0758 - Teste gratis e encerramento do cadastro indicado

Data: 2026-12-19

## Contexto

O painel liberava exclusao para qualquer operacao aberta, mas a mutacao aceitava
somente processing/referral_pending_validation com cartao confirmado. Um checkout
indicado com falha de retomada (review_required/checkout_resume_unresolved) ficava
bloqueado mesmo sem o inicio do teste. O HTTP 409 tambem virava erro de duplicidade.
A resposta de producao confirma o bloqueio de conciliacao, mas nao revela o estado
exato da operacao daquela conta; nao foi feita alteracao em producao nesta task.

## Decisao

- O status de acesso trial e derivado do registro de indicacao e do contrato,
  sem novo enum persistido e sem alterar o status financeiro do provedor.
- O admin mostra Teste gratis, inicio/fim reais e gerenciamento proprio, sem o
  formulario de cortesia durante esse periodo. Assinaturas pagas mantem cancelamento
  previo; testes ativos exigem encerramento separado antes da exclusao.
- Leitura das capacidades e encerramento transacional compartilham uma politica.
  Somente checkout Stripe manual_credit_v1 com selecao de indicacao, assinatura
  local inativa, identidade correspondente, sem referencias de assinatura/fatura/
  pagamento nem lease vigente pode ser encerrado. Registro ausente ou pending_validation
  sem datas de teste e exigido. Estados iniciais de setup e falha de retomada sao
  aceitos; outros erros ficam bloqueados.
- A prova de ausencia de ativacao depende do invariante de trial-activation.ts:
  o marcador activating e as datas sao persistidos sob lock ANTES de criar qualquer
  assinatura remota. Nao se usa apenas a ausencia de um identificador remoto.
- Revalidar sob locks compartilhados com ativacao; preservar consentimento,
  historico de identidade e auditoria. A exclusao final mantem seu proprio guard.
- Codigo de erro especifico e mensagem allowlisted no admin, sem mensagens cruas
  de banco ou provedor. Configuracao de identidade indisponivel falha fechado.

## Validacao e operacao

Testes de politica, PostgreSQL isolado com exclusao administrativa completa e teste
de encerramento independente; checks/build e UI desktop/mobile. Nenhuma chave real,
cobranca, exclusao ou consulta ao banco produtivo. Sem migration/variavel nova.
Rollback: reverter commit. Publicacao e verificacao da conta real permanecem etapas
separadas; o sucesso local nao comprova o estado especifico daquela conta.
