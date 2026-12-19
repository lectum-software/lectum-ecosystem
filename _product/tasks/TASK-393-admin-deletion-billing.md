# TASK-393 - Exclusao administrativa e recuperacao de cadastro

## Escopo autorizado

Em 2026-12-18, o usuario autorizou cancelamento imediato no provedor,
sem reembolso automatico, antes da anonimizacao ao confirmar EXCLUIR CONTA.
Nao executar exclusoes reais durante os testes. A opcao independente de
remover indicacao do cadastro foi descartada.

## Aceite

- [x] Opt-in explicito e aviso no admin; clientes anteriores mantem bloqueio.
- [x] Encerrar cadastro de indicacao anterior a ativacao com auditoria atomica.
- [x] Cancelar contratos identificados no provedor antes de anonimizar.
- [x] Preservar conta em falha ou resultado financeiro desconhecido.
- [x] Revalidar bloqueios sob lock antes da anonimizacao existente.
- [x] Atualizar cache administrativo inclusive em falha parcial.
- [x] Refazer consulta de onboarding ao montar, mesmo com cache recente.
- [x] Nao chamar tentativa nao financeira de pagamento pendente.
- [x] Builds e verificacao visual finais.

## Evidencias

Checks de frontend, admin e backend aprovados; backend com 1650 testes
aprovados e 69 opcionais ignorados. Builds das tres aplicacoes aprovados.
No admin foi necessario separar cache dev antigo da pasta .next antes
de repetir com sucesso os dois scripts de pos-build.
Playwright 390/1440px: sem overflow, botao disponivel, confirmacao forte
e close_billing no payload; erro controlado preserva a tela. APIs
interceptadas e CSP desabilitada apenas no contexto local do teste visual
(build local sem API configurada); nao e teste de autenticacao em producao.
Teste PostgreSQL isolado na porta 55439 aprovado: concorrencia, rollback de
auditoria e liberacao de exclusao antes da ativacao.
Testes de orquestracao com dependencias controladas aprovados: autorizacao,
falha do provedor, cancelamento imediato e interrupcao no primeiro erro.
Nao houve chamada financeira de producao, exclusao real, push ou deploy.

## Limite conhecido

Operacoes review_required e resultados desconhecidos continuam bloqueando
a exclusao; nao sao convertidos em cancelamento apenas local. O caso real
reportado exige inspecao/conciliacao antes de afirmar que esta desbloqueado.
Nao se promete exclusao incondicional quando o provedor esta indisponivel.
