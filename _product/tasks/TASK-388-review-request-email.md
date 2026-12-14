# TASK-388 - Email de solicitacao de avaliacao

## Escopo

Implementar a previa aprovada em 13/12/2026, sem publicar ou ativar envios.
Um email por publicacao de paciente, 24 horas apos a primeira resposta em video.
Respostas tardias continuam no fluxo interno existente, sem novo email.
Referencia visual: previa local aprovada, mobile-first 320/390px e desktop 640px.
Builder indisponivel; usar o template transacional real e a modal existente.

## Aceite

- [x] Janela persistente por publicacao, concorrencia e ausencia de reenvio validadas.
- [x] Apenas videos, sem profissionais ja avaliados, apagados ou inelegiveis.
- [x] Preferencias, conta ativa e email confirmado respeitados no envio.
- [x] Singular/plural, selo real, titulo, linhas finas e tipografia aprovados.
- [x] Link individual abre modal; destino preservado no login/cadastro.
- [x] Checks/builds e validacao visual local registrados.

## Operacao

ADR-0751. Sem migration nova ou dependencias novas. REVIEW_EMAIL_ENABLED=false
por padrao; requer NOTIFICATION_DIGESTS_ENABLED e SMTP transacional configurado.
Ativar apenas apos backend e frontend publicados, aprovacao e inspecao de pendentes.
Sem backfill/campanha retroativa. Sem push/deploy nesta task.

## Validacao

Checks completos e builds de backend e frontend aprovados. Testes de email
(incluindo MIME/CID), roteamento e integracao PostgreSQL aprovados.
Integracao usa apenas PostgreSQL 127.0.0.1:55432, banco lectum_review_email_dev,
fixtures temporarias e transporte substituido, sem banco externo ou email real.
Playwright: emails singular/plural em 320/390/640px sem overflow; login real
local preserva destino e abre modal em 390px, com nome correto. Fechamento
retorna a Minhas avaliacoes e libera rolagem. Evidencias em out/review-email-implemented.
