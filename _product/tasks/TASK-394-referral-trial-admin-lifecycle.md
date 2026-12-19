# TASK-394 - Exclusao e encerramento separado do periodo gratis

## Escopo

Substitui a decisao da TASK-393 sobre cancelamento automatico na exclusao. Assinaturas pagas exigem cancelamento separado. Indicacao ainda sem inicio pode ser encerrada ao excluir; periodo gratis em andamento exige uma acao administrativa isolada.

## Criterios

- [x] Exclusao nunca cancela assinatura ativa, mesmo com o parametro legado `close_billing`.
- [x] Indicacao pendente pode ser encerrada com auditoria antes da anonimizacao; operacoes financeiras ambiguas continuam bloqueadas.
- [x] Acao `Encerrar periodo gratis` exige motivo, confirmacao forte e verificacao do contrato no provedor.
- [x] Encerramento mantem a conta, restaura o plano gratuito, preserva historico e nao cria recompensa.
- [x] Renovacao cancelada com dias gratis restantes ainda bloqueia exclusao.
- [x] Checks, builds, teste PostgreSQL isolado e conferencia visual desktop/mobile.

## Validacao local

- Backend: check aprovado, 1654 testes passaram e 70 opt-in foram pulados; build aprovado.
- Admin: check e build aprovados.
- PostgreSQL isolado em 127.0.0.1:55439: encerramento de trial, rollback de auditoria, retorno ao gratuito e desbloqueio da exclusao aprovados; cancelamento pre-ativacao aprovado.
- Playwright no painel compilado: exclusao bloqueada para contrato ativo, habilitada para cadastro pendente e envio do modo `end_referral_trial` com confirmacao propria. Desktop 1440px e mobile 390px sem overflow horizontal; erro da API mantem o modal. Rede financeira totalmente interceptada.
- Checks de versao, ciclos, tamanho, ADRs, tasks, seguranca de fontes e encoding aprovados.
- Runtime local Node 24.16.0 emite aviso de engine (repositorio pede >=24.22.1); nao houve falha de validacao por esse aviso.

## Referencias

- ADR-0757.
- Layout existente do painel e referencias enviadas pelo usuario. Builder indisponivel; nenhum novo sistema visual.
- Nenhuma exclusao de conta ou chamada financeira real durante testes. Sem publicacao nesta task.
