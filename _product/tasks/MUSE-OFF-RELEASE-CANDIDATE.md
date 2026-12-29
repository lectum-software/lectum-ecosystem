# Candidato Muse desligado — 0.1.1055

Data: 29/12/2026. TASK-508, ADR-0779. Publicação e ativação não executadas.

## Consolidação local

Clone: lectum-muse-release-candidate, branch homolog.
Base Muse: d86521ce03faeb090783d2c5c162b08e6e3bfcdb (0.1.1054).
Frente paralela: 4a7d938d50cf7209e8d173278b840aab3d7c8994 (0.1.1050).
Ancestral comum: 95c02e51460e92f5fe823281b3594059a34883dd.

Foram incorporados 19 arquivos exatamente como na frente paralela.
Índices TASK/ADR unidos, sem remover os registros Muse. Manifests mantêm os
testes Muse e receberam um único bump para 0.1.1055.
A validação do perfil preserva a seleção explícita dos campos de publicação
e incorpora social_sharing, conforme o fluxo social aprovado.
Schema, migrations e módulo de distribuição preservados em relação à base Muse.
As pastas originais continuam limpas e nos HEADs acima.
Não houve merge de publicação, push, novo algoritmo ou nova migration.

## Decisão sobre triggers

Manutenção interna de catálogo/revisão com OFF foi aceita pelo usuário.
A migration de fundação cria o índice de conteúdo existente e triggers de
invalidação; a de snapshot atualiza a revisão de analytics também sobre fontes
legadas. Não são captura Muse de sessão, exposição ou clique.
O controle persistido muse_history_coverage deve permanecer enabled=false,
independentemente de MUSE_HISTORY_CAPTURE_ENABLED. Conferir activation_count
e enabled_since; não apagar histórico nem zerar contadores para mascarar estado.

## Flags e credenciais

Backend, todas false ou ausentes com default OFF:
- MUSE_READ_ENABLED
- MUSE_CONTACT_CAPTURE_ENABLED
- MUSE_DOWNLOAD_PREPARE_ENABLED
- MUSE_RETENTION_ENABLED
- MUSE_VIDEO_MEASUREMENT_ENABLED
- MUSE_VIDEO_MEASUREMENT_RETENTION_ENABLED
- MUSE_HISTORY_CAPTURE_ENABLED
- MUSE_DAILY_ROLLUP_ENABLED
- MUSE_DAILY_RETENTION_ENABLED
- MUSE_OPERATIONAL_ALERTS_ENABLED
- MUSE_SEARCH_TERMS_IMPORT_ENABLED
- MUSE_SEARCH_TERMS_READ_ENABLED
- MUSE_SEARCH_TERMS_RETENTION_ENABLED
- MUSE_DAILY_REFRESH_ENABLED
- MUSE_DB_TEST (somente testes isolados usam true)

Frontend, no ambiente de build:
- NEXT_PUBLIC_MUSE_CONTACT_CAPTURE_ENABLED=false
- NEXT_PUBLIC_MUSE_VIDEO_MEASUREMENT_ENABLED=false

Runtime futuro: RUN_DB_MIGRATIONS=false explicitamente. O entrypoint atual
executa migrations quando a variável está ausente; ausência não satisfaz o gate.
Nenhum scheduler, cron, worker ou destino de alertas Muse deve ser provisionado.

Credenciais vazias: MUSE_{CONTENT,ANALYTICS,LEADS,FEED,MONITORING,SEARCH_TERMS}_{TOKEN_HASH,KEY_ID},
MUSE_CAPTURE_PSEUDONYM_KEY e MUSE_VIDEO_MEASUREMENT_KEY: 14 campos.
Conferir presença/vazio, jamais imprimir valores. Credenciais não Muse permanecem
fora desta conferência. Flags de distribuição e regras sociais não são ativadas
ou modificadas por este lote. Valores NEXT_PUBLIC são incorporados ao build;
env remoto alterado sem rebuild não prova o estado do bundle.

## Ensaio de migrations

Banco novo exclusivo local lectum_muse_candidate_rehearsal, PostgreSQL da tarefa
Muse em 127.0.0.1:55472. Não usa o banco 55461 da outra frente.
164 migrations da baseline paralela aplicadas; expansão com as sete Muse abaixo
aprovada no ensaio, total 171 concluídas. Ensaio em banco vazio não prova tempo
de execução ou capacidade com o volume remoto.

1. 20261222021000_muse_read_foundation
2. 20261222022000_muse_contact_snapshot
3. 20261228180000_muse_video_measurement_v1
4. 20261229010000_muse_observability_history
5. 20261229011000_muse_history_trigger_guards
6. 20261229020000_muse_daily_rollups
7. 20261229030000_muse_search_terms_aggregates

A lista final depende da diferença contra migrations remotas e seus checksums.
Não usar migrate deploy genericamente sem conferir igualdade exata entre o
conjunto pendente e a lista aprovada. Migration social
20261228210000_profile_social_sharing é idêntica nas duas frentes; se ainda
pendente no remoto, deve constar explicitamente da aprovação.
Nenhuma migration aplicada foi editada.

## Execução futura e reversão

Antes do go/no-go: guardar baseline de cada app (commit, versão, digest/deployment
ID, configuração sanitizada), migrations e checksums, saúde, capacidade de disco,
backups completos e WAL/PITR quando disponível, último restore comprovado e RTO/RPO.
Não copiar dados de produção para esta tarefa como parte da inspeção.

Um executor separado executa somente a lista aprovada. Desabilitar migrations em
todos os runtimes backend. Coordenar exclusão operacional entre frentes, manter
o advisory lock Prisma e não disparar dois executores ou retries simultâneos.
Definir lock_timeout curto e statement_timeout coerente com ensaio volumétrico.
DDL/triggers adquirem locks nas tabelas de negócio; criação do catálogo lê conteúdo
existente. Falha por lock/timeout exige investigação: não resetar, não marcar
migration aplicada sem evidência e não repetir cegamente após execução parcial.

Ordem futura: baseline/backup/reversão confirmados; configuração OFF verificada;
executor de migrations; controle de histórico OFF reconferido; backend sem
migrations no startup; health/ready/ping; frontend com flags de build OFF.
Admin/video somente conforme diff e gatilhos revisados. Bump nos quatro manifests
pode disparar builds adicionais: não presumir que isolamento por path já existe.

Se build novo falhar, voltar ao artefato anterior por digest/deployment ID, com
RUN_DB_MIGRATIONS=false e Muse OFF. Preservar tabelas aditivas, escolhas sociais e
dados existentes; nenhum down/reset/drop. Verificar compatibilidade do artefato
anterior com o schema expandido. Restore integral de banco é operação separada
e pode perder escritas recentes; não confundir com rollback de aplicação.

URLs Muse já emitidas poderiam durar até 30 minutos desde a última assinatura;
OFF impede emissão nova, mas não revoga URL no provedor nem arquivo já baixado.
Transferência iniciada pode durar além da validade. Outras rotas têm contratos
próprios. Não rotacionar chaves compartilhadas de mídia para simular reversão.

## Smoke futuro com OFF

GET /health e /ready devem retornar 200; /ready verifica banco e configuração,
não prova disponibilidade do provedor nem integridade de todo o schema.
GET /ping e /version registram versões por app.
GET /api/private/ai-read/v1/meta, /content/videos, /feed/videos e /ads/search-terms
devem retornar 404 com code=muse_unavailable, schema_version=1.0 e sem data.
404 genérico do proxy, 401, 403 ou 503 não comprovam o modo OFF.
Não habilitar tokens ou leitura para testar a publicação desligada.

## Evidências

Arquivos em outputs deste chat: muse-candidate-consolidation.json,
muse-candidate-preservation.json, muse-candidate-root-check.log,
muse-candidate-backend-build.log, muse-candidate-frontend-build.log,
muse-candidate-integration.log, muse-candidate-measurement.log,
muse-candidate-browser.log, muse-candidate-off-smoke.log,
muse-candidate-history-off.log e muse-candidate-migrations-{baseline,upgrade}.log.

O smoke local comprovou 171 migrations, controle de histórico OFF com zero
ativações, health/ready 200 e quatro rotas Muse recusando acesso sem linha de
auditoria. Ensaio transacional de perfil avançou revisão do catálogo e manteve
histórico, entregas e cliques em zero; fixture integralmente revertida.
Dez integrações dedicadas e teste Chrome passaram. Resultados finais de check,
build e conferência remota devem ser anexados antes da decisão.

## Pendências de ativação, distintas da publicação OFF

Ativação exige autorização posterior explícita por capacidade; permanece proibida.
Export agregado de 18/12/2026 não recebido; reconciliação histórica pendente.
Conversão Google precisa de diagnóstico e aceite; não confundir conversões Google
com cliques qualificados internos. Catálogo humano, guarda/expurgo, retenção,
privacidade/recusa e credenciais operacionais dependem de execução/aceite próprios.
Não usar decisão sobre aviso ou retenção como autorização de ativação.

## Resultado final dos gates e leitura remota — 29/12/2026

- pnpm check: exit 0, quatro aplicações. Backend: 1.969 testes,
  1.854 passaram, 115 opcionais pulados, zero falhas; 258,95s nessa suíte.
- Builds backend e frontend: exit 0; frontend gerou 97 páginas.
- Integrações Muse no PostgreSQL dedicado: dez passaram, zero skips.
- Chrome real: um teste passou, sem requests a provedores.
- Escala: 10.000 entregas sintéticas; 1.502 grupos/4.506 cliques sem truncar,
  duas consultas, 350ms na prova de analytics. Não extrapolar para produção.
- Primeira tentativa de integração falhou por client Prisma ainda não gerado;
  após geração, bateria completa passou. Nenhuma falha de produto mascarada.
- Validação visual social de 390/1280px continua sendo a evidência da TASK-502
  na frente paralela; os arquivos de interface foram preservados byte a byte.
  Não foi repetido login social manual no browser do candidato nesta etapa.

GitHub consultado somente leitura:
main ca183c8ad78275bfda251d868b58052a990e5ced (merge PR#249),
homolog 95c02e51460e92f5fe823281b3594059a34883dd.
Ambas sem proteção; zero rulesets; proteção de main retorna 404.
Nenhum check-run no HEAD; statuses Vercel frontend/admin estão success.
Não há checks obrigatórios configurados que possam ser considerados aprovados.
Não alteramos proteções. Ausência delas deve ser avaliada no go/no-go e não
substitui revisão do PR nem autoriza push direto em main.

Webhook GitHub id 661412681 está ativo para push, destino infra.lectum.com.br,
última resposta registrada 400. Isso não demonstra autodeploy por aplicação OFF
nem disponibilidade atual do webhook. Workflow Cloudflare ativo, filtrado por
paths; nenhum path desse workflow/router foi alterado neste lote.

Baseline pública: frontend 0.1.1048, admin 0.1.1047, /version com HTTP 200.
GitHub registra deployments success:
- Frontend: 8910127486, commit ca183c8ad78275bfda251d868b58052a990e5ced,
  https://frontend-8swlsf6jp-lectums-projects.vercel.app
- Admin: 8905171701, commit 08902a530dbf74b3449cc772e270ee0373fbb589,
  https://admin-4se643xlk-lectums-projects.vercel.app

Esses registros não provam permissão atual de rollback na Vercel nem retenção
dos artefatos. Versões/digests backend e video ainda não confirmados.

## Bloqueadores de publicação OFF ainda abertos

O host SSH previamente conhecido não respondeu na porta22. O painel infra
responde HTTP200, mas a ferramenta de browser falhou na inicialização.
Não há credenciais Vercel CLI nos caminhos convencionais inspecionados.
Solicitado ao usuário o acesso existente, sem pedir senha/token no chat.

Faltam evidências autenticadas de:
1. flags efetivas e de build, 14 credenciais vazias, RUN_DB_MIGRATIONS=false;
2. controle de histórico do banco, migrations/checksums e triggers efetivos;
3. autodeploy/preview por aplicação, hooks e ausência de rotinas Muse;
4. baseline backend/video e disponibilidade dos artefatos anteriores;
5. backup recente, restore comprovado, RPO/RTO, capacidade e locks remotos.

Não executar backup/restore remoto nesta etapa somente leitura: consultar
evidências existentes. Se faltarem, um novo ensaio exige plano e autorização
separada. Não declarar completo a partir do ensaio em banco local vazio.

**Decisão técnica atual: NO-GO para publicação.** O candidato local está validado;
a conferência remota e a reversão operacional permanecem incompletas. Voltar ao
usuário antes de push, merge de publicação, migration compartilhada ou deploy.
Ativação continua proibida. Nenhum token real, chamada de mídia/importação,
scheduler ou coleta foi criado/ativado.
