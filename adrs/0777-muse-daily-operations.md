# ADR-0777 — Agregados diários e avaliação operacional Muse

Status: validado localmente; retenção e operação externa pendentes, nenhuma ativação autorizada.

Persistir snapshots por dia civil, vídeo, profissional, superfície, comunidade,
versão da política e algoritmo. Reutilizar o projetor de métricas: numeradores,
denominadores, cobertura e motivos nulos são preservados. Nenhuma identidade de
visitante, sessão, exposição, texto ou contato é armazenada no agregado.

Lote atômico de um dia fechado e recente (até 28 dias), antes de expirar evidência.
Reprocessamento substitui o dia, sem somar revisões. Falha/limite desfaz o lote.
A fotografia declara instante da leitura e não promete fechamento dos eventos.
Leitura agregada separada da evidência ao vivo, com cursor invalidado por revisão.

Retenção do agregado exige dias explicitamente aprovados e flag; sem default de
prazo ampliado. Expiração é ancorada no dia, não prorrogada por reprocessamento.
Rotinas locais sem scheduler, rede externa ou ativação automática.

Avaliar alertas em leitura, sem persistir PII: cobertura mínima com amostra,
erros HTTP, backlog e saúde do gravador por processo. Perda total entre reinícios
continua desconhecida. Monitor externo e política de notificação são etapa
operacional autorizada separadamente.

Rollback desliga rotinas e usa leitores anteriores; tabelas aditivas permanecem.
