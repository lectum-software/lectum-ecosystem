# TASK-395 - Estado de teste gratis e exclusao de cadastro pendente

Separar teste gratis, cortesia e plano gratuito no admin. Substituir concessao de
cortesia pelo gerenciamento do teste durante o periodo ativo. Corrigir a divergencia
entre a permissao de exclusao e o encerramento do cadastro indicado.

## Aceite

- [x] Teste gratis mostra periodo real e acao isolada de encerramento.
- [x] Cortesia nao aparece durante teste gratis.
- [x] Cadastro indicado sem ativacao pode ser encerrado com seguranca na exclusao.
- [x] Assinatura paga, teste iniciado, operacao concorrente e resultado financeiro
  incerto continuam protegidos.
- [x] Interface exibe motivo seguro do bloqueio, sem erro generico de duplicidade.
- [x] Testes locais e build; nenhuma exclusao ou cobranca em producao.

## Operacao

Sem nova dependencia ou migration. Publicacao pendente de autorizacao. Rollback por
reversao do commit. Nenhum dado produtivo sera alterado para validar esta task.
Referencia visual: screenshots do usuario e painel existente; Builder indisponivel
nesta sessao. Layout mobile-first, verificacao em 390px e desktop.

## Evidencias locais (2026-12-19)

- Backend check: 1657 testes passaram; 70 integracoes opt-in puladas.
- PostgreSQL isolado: 2 integracoes passaram, incluindo a exclusao administrativa
  completa de uma conta com retomada falha, sem cartao vinculado e sem inicio do teste.
- Admin check e testes de mensagens seguras passaram; builds backend/admin passaram.
- Playwright com rede interceptada: desktop 1440px e mobile 390px; teste gratis sem
  cortesia, cartao preservado, exclusao bloqueada em teste ativo, confirmacao separada
  e payload end_referral_trial, sem overflow horizontal ou erro de pagina.
- Evidencias em .tmp/task395-* (artefatos locais, nao versionados).
- Nenhuma operacao na conta real. Sua resposta 409 nao informa o estado exato da
  operacao produtiva; confirmacao desse caso fica para depois da publicacao autorizada.
