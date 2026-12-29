# TASK-506 — Resumo diário e alertas Muse

Base homolog 679bad5dd, clone isolado e PostgreSQL exclusivo 55472.
ADR-0777. Migration 20261229020000_muse_daily_rollups reservada com o outro chat,
HEAD 4a7d938d5 limpo, sem schema pendente. Sem publicação ou ativação.

- [x] Resumo diário persistido, idempotente, sem identificador de visitante/sessão.
- [x] Leitura separada e cobertura; nenhum somatório com evidência ao vivo.
- [x] Avaliação operacional de cobertura, falhas, HTTP e manutenção.
- [x] Testes PostgreSQL/HTTP e um pnpm check completo aprovado.
- [x] Documentação, versão sem colisão e commit local.

Retenção ampliada depende de decisão; rotina exige configuração explícita e nasce
desligada. Dia fechado não implica observações fechadas. Limites preservam falha
explícita, sem gravação parcial. Não alterar regras sociais ou algoritmo.

Evidências e limites: MUSE-DAILY-OPERATIONS.md. Retenção e ativação pendentes.
