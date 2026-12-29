# TASK-509 - Ciclo de vida da captura Muse P2

| Campo | Valor |
|---|---|
| Status | Concluída localmente |
| ADR | ADR-0780 |

Escopo autorizado: correções locais para captura canônica; sem publicação, ativação, segredo real ou manutenção remota. Clone isolado homolog baseado em a83424489ba9a7d7234df90a19493c99c137e23c. Reserva confirmada pelo chat paralelo em 29/12/2026.

- [x] Migration aditiva coordenada e aplicada apenas ao PostgreSQL P2 localhost:55473/lectum_muse_p2.
- [x] Leitura limitada a snapshots de 30 dias e expurgo com dry-run, flag, lock e lotes.
- [x] Marcador de origem preserva canonical/legacy após expurgo.
- [x] Ticket curto vinculado à prova de permissão, revogação transacional e descarte no navegador.
- [x] Smoke segregado validado no banco e testes finais aprovados.
- [x] Relatório e roteiro OFF revisados; versão candidata e commit local.

Nenhuma mudança em algoritmo, social, admin ou video. Detalhes e pendências em MUSE-P2-LOCAL.md.
