# TASK-398 - Bloqueio do cadastro indicado apos falha de retomada

## Escopo

Preservar o bloqueio de endereco, WhatsApp e registro profissional quando uma
indicacao anterior a validacao de identidade muda para review_required com
checkout_resume_unresolved. Perfil incompleto continua opcional.

## Criterios

- [x] Reproduzir a falha no PostgreSQL local isolado, sem acessar contas reais.
- [x] Reconhecer a solicitacao pendente com cartao registrado, mantendo os filtros
  de titular, ambiente, conta do provedor, termos e ausencia de cobranca/assinatura remota.
- [x] Manter a ordem endereco -> WhatsApp -> registro e liberar apos cancelar a solicitacao.
- [x] Validar testes e build sem alterar dados ou publicar em producao.

## Evidencia inicial

O admin reconhecia a selecao de indicacao, mas pendingReferralRegistration exigia
processing/referral_pending_validation quando o registro de identidade ainda nao
existia. A retomada pode persistir review_required/checkout_resume_unresolved,
fazendo o billing/current remover o sinal usado pelo bloqueio de navegacao.

A regressao no PostgreSQL falhou antes da correcao (false !== true).

## Validacao concluida

- PostgreSQL isolado e teste unitario: 2 aprovados; a regressao antes da correcao falhou.
- Resolvedor do frontend: 17 testes aprovados (ordem das etapas e perfil opcional).
- Backend check: 1657 aprovados, 71 testes opt-in ignorados, nenhuma falha.
- Backend build e check:version aprovados; versao 0.1.941.
- Nenhuma conta real alterada; sem push ou deploy. Nao houve teste autenticado
  da conta reportada em producao nem nova validacao visual no navegador.
