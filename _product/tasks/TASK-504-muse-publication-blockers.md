# TASK-504 — Bloqueadores de publicação do Muse

Base homolog 9228da24b, clone lectum-muse-feed, PostgreSQL exclusivo 55472.
Sem publicação, ativação, token real ou alteração das regras sociais.
ADR-0775. Migrations 20261229010000_muse_observability_history e
20261229011000_muse_history_trigger_guards reservadas com o outro chat,
aplicadas apenas ao banco dedicado; schema sincronizado, captura desligada.

- [x] Leitura feed por vídeo/psicólogo, métricas com cobertura e paginação.
- [x] Catálogo Meta/Instagram confirmado; Google apenas proposta; UTMs desconhecidas explícitas.
- [x] Histórico futuro e publicação autoritativa, com cobertura e limites de fonte.
- [x] Monitoring parcial e filtros.
- [x] Testes reais locais de segurança, volume e falhas.
- [x] Operação, reversão, exemplos e relatório de pendências.
- [ ] Reconciliação 18/12/2026 (export ainda não recebido).

Sequências de sessão fora desta fatia. Campanhas Google e ativação aguardam decisão.

Catálogo: Meta/Instagram confirmados pelo usuário. Google manual pendente.
Relatório de entrega e operação: MUSE-PUBLICATION-BLOCKERS.md.
