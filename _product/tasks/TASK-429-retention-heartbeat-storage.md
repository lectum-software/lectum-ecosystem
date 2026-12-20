# TASK-429 - Retencao persistente por exposicao

Status: validada localmente; coleta publica desativada.
Data: 2026-12-20.

## Escopo
Preparar admissao e persistencia de cobertura unica assistida na exposicao ja
emitida pelo servidor. Duracao vem do asset validado, nunca do corpo do cliente.
Heartbeats antigos continuam validos e nao recebem retencao inventada.

## Criterios
- [x] Migration aditiva e duracao confiavel fixada na emissao.
- [x] Intervalos opcionais completos, sem seeks/replay inflando cobertura.
- [x] Atualizacao monotona sob concorrencia, identidade e permissao preservadas.
- [x] Testes reais no PostgreSQL isolado, checks e build local.

## Evidencias
pnpm --dir backend db:migrate aplicou a migration no PostgreSQL isolado
127.0.0.1:55461/lectum_distribution_test, sem reset. Primeira tentativa falhou
porque o processo local iniciou na porta padrao; reiniciado na porta isolada.
17 testes focados, incluindo HTTP real e PostgreSQL, passaram sem skips.
Backend check passou: 1774 testes aprovados, zero falhas, 79 condicionais ignorados.
Build e smoke compilado /health e /ready passaram com HTTP 200.
Checks de tasks, ADRs, encoding, source-safety, segredos, tamanho, ciclos e diff
passaram. Runtime pnpm aninhado ainda alerta Node 24.16 abaixo do minimo;
revalidar ambiente suportado antes de publicar. Nenhum ambiente remoto alterado.

## Limites e deploy
Frontend ainda envia apenas exposicao. Esta task nao liga novas metricas ao
ranking nem cria agregacao de 90 dias. Contrato aditivo; clientes antigos seguem
validos. Migration antes do backend; nao remover colunas no rollback. Flags
atuais permanecem false. Sem UI, nova dependencia ou publicacao.
