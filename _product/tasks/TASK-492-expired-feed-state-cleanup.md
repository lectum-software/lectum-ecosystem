# TASK-492 - Limpeza segura dos estados expirados do feed

## Escopo

Conectar a limpeza limitada ao scheduler de retencao existente, sem ativar flags.
Preservar os IDs opacos de estados expirados para impedir recriacao por requisicoes
antigas. Remover somente membros e historico de entregas derivados; nao alterar
exposicoes, resultados, preferencias ou resumos de aprendizado.

## Aceite

- [x] Limpeza transacional, limitada e idempotente, com tombstones preservados.
- [x] Scheduler exige os dois gates existentes e nao depende de haver dia consolidavel.
- [x] PostgreSQL real valida expiracao, repeticao, isolamento e IDs nao reutilizaveis.
- [x] Checks/build, ADR e commit local; sem push ou deploy.

## Evidencias

- PostgreSQL isolado em 127.0.0.1:55461/lectum_distribution_test: 384 testes
  aprovados, zero falhas e zero skips. Teste adicional cobre workers concorrentes,
  limite por lote, contador legado nulo, estado ativo e outra ativacao.
- Check backend: 1812 aprovados, 100 testes opt-in ignorados, zero falhas.
  Testes em banco da distribuicao executados separadamente sem skips.
- Sem migration, dependencia ou flag nova. Conteudo publicado nao e alvo da limpeza.
- Build backend aprovado; health/ready/ping 200 no artefato local 0.1.1036,
  sem schedulers. Commit versionado em 0.1.1037. Nenhuma alteracao visual.
