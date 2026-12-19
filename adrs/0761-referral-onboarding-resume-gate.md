# ADR-0761 - Preservar cadastro pendente apos falha de retomada

## Status

Aceita.

## Contexto

O bloqueio de navegacao usa referral_registration_pending do billing/current.
Antes de existir professional_referral_registration, uma falha de retomada
do checkout muda a operacao para review_required/checkout_resume_unresolved.
A selecao e o cartao persistem, mas o resolvedor ignorava esse estado.

## Decisao

Reconhecer esse par de estado/erro como cadastro pendente quando permanecem
as evidencias ja exigidas: titular, perfil, ambiente e conta Stripe atuais,
termos aceitos, setup e meio de pagamento, assinatura local inativa e ausencia
de referencias de assinatura remota, fatura ou pagamento.

Nao iniciar teste, conceder beneficios, criar cobrancas nem concluir conciliacao.
Cancelamentos e estados terminais nao sao reabertos. O frontend continua usando
o resolvedor existente: endereco, WhatsApp, registro; editar perfil nao bloqueia.

## Validacao

Regressao em PostgreSQL isolado reproduz o retorno incorreto antes da mudanca.
Testes verificam titularidade, referencias financeiras e cancelamento, alem da
ordem das etapas no resolvedor do frontend.
