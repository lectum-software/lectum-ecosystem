# ADR-0756 - Encerramento financeiro antes da exclusao administrativa

Data: 2026-12-18
Status: Aceita

## Contexto

Cadastros com indicacao podem ter cartao confirmado sem cobranca e sem
assinatura ativa. O bloqueio existente impedia o administrador de excluir
essas contas. O usuario autorizou cancelamento imediato sem reembolso
automatico, mantendo confirmacao forte, motivo e auditoria.

## Decisao

Adicionar close_billing opcional, restrito a exclusao administrativa.
Anunciar suporte com can_delete_with_billing_cleanup; o admin so envia
o opt-in quando o backend declara suporte. Fluxos antigos e exclusao pelo
proprio usuario nao passam a cancelar contratos automaticamente.

Reutilizar cancelamento transacional de cadastro de indicacao somente
quando comprovadamente anterior a ativacao. Registrar auditoria na mesma
transacao. Para contratos remotos identificados, reutilizar cancelamento
administrativo imediato, verificacao de titularidade e registro existentes.
Preservar historico financeiro. Revalidar ausencia de operacoes abertas e
contratos bloqueantes sob lock na anonimizacao.

Falhas do provedor e operacoes de resultado desconhecido falham fechadas.
Cancelamentos anteriores bem-sucedidos nao sao desfeitos se etapa posterior
falhar; a conta permanece e o cache e atualizado para nova tentativa.
Nao adicionar reembolso, remocao independente de indicacao ou limpeza
forcada de operacoes review_required.

## Consequencias

O administrador pode iniciar exclusao com indicacao pendente/contrato
vigente suportado sem depender da navegacao do usuario. Isso nao equivale
a ignorar pendencias desconhecidas. Nao ha migracao ou variavel nova.
Onboarding refaz a consulta de etapa ao montar para resolver cache recente
sem isFetchedAfterMount. Avisos distinguem cadastro pendente de pagamento.
