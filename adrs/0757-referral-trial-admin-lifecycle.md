# ADR-0757 - Exclusao separada do encerramento do periodo gratis

Data: 2026-12-18

## Decisao

Substitui o cancelamento automatico de assinatura na exclusao descrito na ADR-0756, conforme revisao expressa do usuario.

1. Assinatura paga ativa precisa ser cancelada separadamente antes da exclusao.
2. Cadastro com indicacao ainda nao iniciada e tratado como gratuito para exclusao: apenas a operacao comprovadamente pendente de validacao pode ser encerrada pelo fluxo existente, com auditoria e revalidacao transacional. Estado financeiro ambiguo nao pode ser apagado.
3. Periodo gratis ativo recebe acao isolada `end_referral_trial`, com motivo, confirmacao e ID explicito. O provedor e consultado novamente imediatamente antes do cancelamento; conversao paga, divergencia de contrato/datas ou pagamento recebido impedem esta acao de periodo gratis.
4. Depois da confirmacao remota, uma transacao expira a indicacao, encerra o acesso e restaura o plano gratuito com auditoria. Nao exclui a conta nem gera credito ao indicador. As datas originais sao preservadas para historico e regras de qualificacao; o estado `expired` impede reativacao do acesso por sincronizacao.
5. Cancelar apenas renovacao nao equivale a encerrar os dias gratis. A exclusao verifica tambem a indicacao em andamento sob o bloqueio existente do perfil.

## Compatibilidade e falhas

Sem migration ou nova variavel de ambiente. Novo modo e capability aditivos; admin antigo nao pode usar `close_billing` para cancelar contratos. Cancelamento remoto nao confirmado preserva a conta e impede a finalizacao local. Falha local apos cancelamento remoto pode ser retentada, consultando novamente o estado canonico.

## Validacao

Testes de politica local/remota, exclusao sem cancelamento de contratos, transacao PostgreSQL isolada com rollback de auditoria, preservacao de conta e ausencia de recompensa. Conferencia visual usa fixtures efemeras com rede interceptada; nao representa uma operacao produtiva de pagamento.
