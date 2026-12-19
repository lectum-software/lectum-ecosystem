# TASK-401 - Assinatura do usuario durante o teste de indicacao

## Status

Implementacao local validada (0.1.943). Sem push ou deploy. Incidente de ativacao da conta real ainda aberto.

## Escopo

Pedido do usuario: corrigir a tela Minha assinatura, texto de Minhas indicacoes,
banner de upgrade e investigar a ativacao inconclusiva. Referencia visual: previa
aprovada e capturas fornecidas pelo usuario; PROTO-INVENTORY consultado. Builder
indisponivel neste ambiente. Reutilizar tokens e componentes atuais da Lectum,
mobile-first (390px), sem uma nova familia visual.

## Criterios

- [x] DTO aditivo e autenticado distingue solicitacao, processamento, revisao e teste vigente.
- [x] Datas provisoriamente reservadas nunca concedem estado de teste ativo.
- [x] Renovacao cancelada preserva teste confirmado ate o vencimento.
- [x] Teste encerrado retorna a apresentacao do plano efetivo, gratuito ou profissional.
- [x] Ocultar upgrade durante solicitacao/teste e adaptar texto de elegibilidade sem alterar a regra do programa.
- [x] Nao mostrar historico da indicacao nem disclosure de beneficios na tela do teste.
- [x] Historico de pagamentos aparece somente com registros.
- [x] Varredura de cobrancas nao consulta cadastros sem assinatura remota.
- [x] Diagnostico fechado distingue erro local/provedor e ponto de falha do enrollment, sem mensagens ou dados sensiveis.
- [x] Testes focados e integracao PostgreSQL isolada de leitura, cancelamento e isolamento.
- [x] Verificacao visual no navegador local em 320, 390 e 1440px.
- [x] Checks e builds completos das aplicacoes afetadas (backend e frontend).
- [ ] Confirmar causa e recuperacao da ativacao da conta real com evidencias do provedor.

## Limite da evidencia

Backend check: 1663 testes aprovados, 71 condicionais ignorados, zero falhas.
Uma execucao anterior teve timeout no teste optional-auth; o teste isolado e a
repeticao completa passaram. Integracao de cancelamento com PostgreSQL executada
separadamente e aprovada. Frontend check e builds de backend/frontend aprovados.
Guards de versao, secrets, encoding, ADRs, tasks, source-safety, env, source-size
e ciclos aprovados. Node local 24.16.0 emite aviso frente ao minimo 24.22.1;
nao impediu checks/builds. Nenhuma validacao externa foi substituida por mock.

Validacao visual com Next e Express reais, PostgreSQL isolado e fixtures removidas
ao fim, sem respostas de API simuladas. Quatro cenarios: teste ativo, renovacao
cancelada, ativacao em revisao e retorno ao gratuito. Os 12 casos passaram sem
overflow horizontal ou erros de pagina; confirmacao de cancelamento conferida
sem executar operacao no provedor. Testes unitarios cobrem tambem retorno ao
plano profissional e contrato de pagamento sem direito de acesso vigente.

Os logs produtivos fornecidos mostram unknown_failure e HTTP nulo. Nao provam
qual guard ou chamada falhou. O filtro da varredura corrige um defeito comprovado,
mas nao constitui evidencia de recuperacao da ativacao. Nenhuma assinatura real
foi criada, cobrada, cancelada ou ativada manualmente nesta task. Os novos logs
precisam ser observados apos publicacao autorizada para concluir o incidente.

## Decisao

ADR-0764. Sem migration, dependencia ou variavel obrigatoria nova.

## Publicacao conjunta

Autorizada pelo usuario em 19/12/2026 junto com TASK-400 (emails editoriais),
ja integrada pelo PR #244. Esta task e ADR foram renumeradas para evitar colisao
com os documentos ja integrados. Lote 0.1.944; backend antes do frontend.
Check completo do repositorio integrado e build do backend aprovados em 19/12/2026.
Backend: 1663 aprovados, 71 condicionais ignorados, zero falhas.
Deploy e confirmacao da ativacao real continuam pendentes.
