# TASK-396 - Cortesia durante teste de indicacao

## Escopo

Cancelar renovacao nao encerra o teste gratis. A concessao de cortesia deve
continuar bloqueada enquanto o beneficio estiver vigente, mesmo com assinatura
cancelada. Nao implementar a previa completa de indicacoes nesta task.

## Aceite

- [x] Servico de concessao verifica o teste dentro da transacao com lock do perfil.
- [x] Resposta administrativa usa o mesmo predicado por perfil, sem depender da
  assinatura selecionada na tela.
- [x] Estados trial e cancelled com periodo vigente bloqueiam a concessao.
- [x] Vencimento natural e encerramento administrativo removem esse bloqueio.
- [x] Outros impedimentos financeiros continuam sendo respeitados.
- [x] Integracao real em PostgreSQL local isolado, sem alteracoes em producao.

## Operacao

Sem migration, dependencia ou variavel nova. Rollback por reversao do commit.
Publicacao nao autorizada neste ajuste. ADR-0759 documenta a regra.

## Evidencias locais

- Backend check: 1657 testes passaram, 70 integracoes opt-in puladas; typecheck,
  Biome e verificacao de dependencias passaram.
- Integracao admin-trial-ending executada separadamente em PostgreSQL isolado
  (127.0.0.1:55439/lectum_referral_test): passou.
- check:version passou com os cinco manifests em 0.1.939.
- Build do backend passou.
- Runtime local Node 24.16.0 emitiu aviso por ser inferior ao minimo declarado
  24.22.1. Nenhuma dependencia ou configuracao global foi alterada.
