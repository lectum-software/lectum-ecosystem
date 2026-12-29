# TASK-507 — Mídia estruturada e escala do resumo Muse

Base: homolog 80496b057, versão 0.1.1052, clone lectum-muse-feed.
Somente local. Provedor, publicação, leitura, captura e rotinas permanecem desligados.
Reserva confirmada pelo outro chat (HEAD 4a7d938d5, limpo); migration 20261229030000_muse_search_terms_aggregates aplicada só no PostgreSQL 55472.
ADR-0778. Nenhuma alteração social ou de algoritmo.

- [x] Bloquear termo livre na atribuição individual, inclusive legado/browser/projeção.
- [x] Registrar retenção diária de 730 dias e catálogo Google aprovado.
- [x] Importação semanal agregada, idempotente e leitura em domínio independente.
- [x] Supressão antes de persistir, semanas estáveis, retenção própria e cobertura.
- [ ] Diagnosticar conversão Google com evidência; configuração externa depende de acesso autorizado.
- [x] Remover tetos de vídeos/grupos do diário, processando blocos atomicamente.
- [x] Testes de escala, privacidade, segurança e checks completos.
- [x] Relatório final, flags e commit local.

Decisão posterior: termos também 730 dias; 5 cliques/semana ou 10/28 dias, partições sem sobreposição; totais suprimidos separados.
Export histórico 18/12/2026 continua ausente. Divergência Ads/GA4 informada pelo usuário não é diagnóstico verificado.

Evidências e inventário: [MUSE-STRUCTURED-MEDIA.md](MUSE-STRUCTURED-MEDIA.md). Validação local encerrada; configuração/conversão externa bloqueada por falta de acesso e autorização de alteração.


## Fechamento adicional autorizado em 29/12/2026
Base f7e01170d, 0.1.1053. Sem nova migration, social ou algoritmo.
- [x] Conferir montagem real e corrigir base no relatório/OpenAPI.
- [x] Remover teto de 1.000 campanhas com cursor SQL em snapshot consistente.
- [x] Padrão 28 dias e fila operacional sem texto não aprovado na API.
- [x] Registrar procedimento de guarda/revisão/expurgo escolhido pelo usuário.
- [x] Testar, conferir flags/credenciais e fechar commit local.

Fechamento 0.1.1054: [MUSE-THREE-CLOSURES.md](MUSE-THREE-CLOSURES.md). Check raiz e build backend aprovados; 8 testes dedicados sem skips. Sem migration nova.
