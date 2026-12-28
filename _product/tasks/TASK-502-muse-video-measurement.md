# TASK-502 — Medição por entrega, sem alterar distribuição

Autorização de 28/12/2026. Base 95c02e51460e92f5fe823281b3594059a34883dd,
0.1.1048, incorporada por cópia do delta local e avanço da referência, sem merge.
Reaplicação do trabalho Muse anterior ainda no mesmo clone. ADR-0773.

Escopo: instrumentação aditiva, com gates independentes desligados; nenhuma
alteração de seleção, ordem, dobra, repetição, pesos ou critérios de interesse.
Nenhuma publicação, chave real, banco remoto ou ativação.

Coordenação: chats 01a0f418-2523-7942-8f76-d5659bc2a67c e
01a2bd85-f1ff-7471-8763-26188af954ad confirmaram ausência de novas migrations
e conflito de reserva. Primeiro confirmou propriedade das novas tabelas Muse.
Nome reservado: 20261228180000_muse_video_measurement_v1.
Banco exclusivo 127.0.0.1:55472/lectum_muse_test. As três migrations locais
do feed ainda pendentes foram aplicadas intactas antes da expansão Muse.

Fatia A: definições, ledger de entregas, snapshots e validação do servidor.
Fatia B: coletor independente, transporte limitado e integração sem feedback na fila.
Fatia C: testes reais locais, simulação identificada, documentação e revisão.
Estimativa de implementação: 1–2 dias úteis; não inclui ativação ou aceite produtivo.
Reportar cada fatia e interromper se exceder o teto.

- [x] Definições versionadas e histórico sem reconstrução.
- [x] Migration aditiva aplicada somente no banco exclusivo.
- [x] Entregas confirmadas separadas de tentativas perdedoras de seleção.
- [x] Exposição, reprodução, retenção, eventos e encerramento separados.
- [x] Resultados ligados somente pelo vínculo de exposição já registrado.
- [x] Idempotência, recusa, falha de rede e relógio divergente testados.
- [x] Testes de invariância da seleção e de navegação/retorno.
- [x] Gates, builds, health/ready locais e relatório/simulação.
- [x] Commit local com único bump, sem publicação.
- [ ] Aprovação posterior de ativação (não faz parte desta execução).
