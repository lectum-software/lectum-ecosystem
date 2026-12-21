# TASK-444 - Avanco interno da dobra persistida

## Escopo
Conectar compositor real, entregas emitidas e snapshot com CAS. Historico de
entrega por fluxo evita repeticoes na rolagem sem inventar visualizacao ou pulo.
Somente API interna; transporte HTTP, fechamento por navegacao e frontend pendentes.

## Aceite
- [x] Inicio e retomada preservam IDs de entrega e revisao.
- [x] Avanco usa observacoes e historico persistidos, nao progresso do navegador.
- [x] Repeticao/concorrencia nao avancam duas vezes a mesma revisao.
- [x] Pendencia, contato, midia removida e permissao respeitados.
- [x] Migracao, integracao real, checks, build e saude aprovados.

## Operacao
Expansao aditiva: tabela de entregas ligada ao snapshot, com exclusao em cascata.
Migration antes do backend; rollback de codigo mantendo a tabela. Sem backfill
obrigatorio, flags ou dependencias novas. Sem push/deploy/ativacao publica.

## Evidencias locais (0.1.985)
- db:migrate aplicou 20261221003543_distribution_feed_delivery no PostgreSQL isolado.
- Integracao real: 25 testes aprovados, sem skips; inclui CAS concorrente,
  retorno do WhatsApp, midia indisponivel, retomada, isolamento e esgotamento.
- pnpm check aprovado; build backend e tsc isolado aprovados.
- Backend compilado: /health, /ready e /ping responderam 200.
- Primeira tentativa de check parou por task ainda nao indexada; indice corrigido
  e check integral repetido com sucesso. Aviso de engine preexistente do pnpm;
  integracao e smoke executados explicitamente com Node 24.24.0.
