# TASK-403 - Verificacao de cadastro sem piscar na navegacao

## Escopo

Reutilizar a resposta recente de billing no PrivateTemplate, sem remover as
exigencias de endereco fiscal, WhatsApp e registro profissional.

## Aceite

- [x] Navegacao com cache recente nao dispara consulta pelo guard nem bloqueia a tela.
- [x] Cache antigo revalida em segundo plano; primeira consulta e erro continuam bloqueantes.
- [x] Pendencias reais continuam direcionando para a etapa obrigatoria.
- [x] Alteracoes de endereco e confirmacao de WhatsApp invalidam billing e sessao.
- [x] Testes de ciclo real do QueryClient e typecheck aprovados.

Sem alteracao de layout, contrato, banco ou variaveis. ADR-0766.

23 testes focados aprovados, incluindo transicoes de cache e bloqueios reais.
Validacao automatizada local; navegacao com a conta produtiva nao foi executada.
