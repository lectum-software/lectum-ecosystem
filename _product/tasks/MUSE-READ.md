# Lectum → Muse: implementação local

> Estado histórico anterior à versão 0.1.1053. Limites, retenção e rotas atualizados em [MUSE-STRUCTURED-MEDIA.md](MUSE-STRUCTURED-MEDIA.md).

## Estado

Base local homolog 48d4d473f412a06c6ce43b7f500749ce336d4c97 (v0.1.1023).
Clone independente, sem remote. Nada publicado ou ativado.
Banco próprio em loopback 55472; nunca usar o banco do outro chat.
TASK-490 e ADR-0776.

## API

Prefixo /api/private/ai-read/v1. Todas as respostas têm schema_version=1.0,
envelope padrão success/status/data ou code/message sanitizado. Cache no-store.
Somente GET; token inválido 401, domínio incorreto 403, método 405, limite 429,
cursor expirado/invalidação 410, dependência/auditoria 503; feature desligada 404.

| GET | Escopo | Limites e semântica |
| --- | --- | --- |
| /meta | domínio autenticado | definições, limites, cobertura observada, campos indisponíveis |
| /content/videos | content:read | limit 1–100 (50); cursor; updated_since ISO até 90 dias; theme slug |
| /content/videos/{id} | content:read | detalhe, todas as cues, download_url temporária; máximo 10/min |
| /analytics/whatsapp-clicks | analytics:read | from/to YYYY-MM-DD [from,to), máximo 31 dias, limit 1–500 (100), cursor, series |

series: canonical (padrão), legacy_contacts, legacy_analytics. O resumo nomeia
as fontes sem somá-las. total_clicks e unique_session_professional_day na fonte
canônica. Pareamento/unmatched desconhecidos=null. Data corrente é parcial.
Não mede conversa enviada, custo de mídia ou lead qualificado. Custos são externos.

Cursor opaco, TTL 24h, preso à credencial/filtros/revisão, ordem estável.
Analytics ordena por tempo e ID, conteúdo por ID. Alteração em qualquer origem
relevante invalida a página; recomeçar sem cursor. Não há snapshot histórico de
conteúdo excluído. No incremental, usar data_as_of anterior com sobreposição
inclusiva e deduplicar por video_code, aplicando tombstones.

Conteúdo: profissional público, CRP público, título público sem autor da pergunta,
duração/dimensões quando existentes. published_at=null porque não há timestamp
autoritativo. Escolhas sociais e @ declarados integrados pela TASK-503; novas métricas de feed fora.
reuse_authorization vem da escolha confirmada no perfil, respeitando recusa por vídeo.
Sem confirmação=null, sem permissão de publicação; false/ineligível retorna tombstone.

Legendas: somente registros existentes ready habilitados pela política de captions.
Completude, revisão e número de cues declarados. GET não gera transcrição.
Download somente no detalhe: download_url/expires_at/original/reason.
Sem evidência persistida recente: download_url=null, com motivo.

## Configuração futura (não ativada)

Backend: MUSE_READ_ENABLED, MUSE_{CONTENT,ANALYTICS,LEADS,FEED}_TOKEN_HASH e
MUSE_{CONTENT,ANALYTICS,LEADS,FEED}_KEY_ID.
Captura: MUSE_CONTACT_CAPTURE_ENABLED e MUSE_CAPTURE_PSEUDONYM_KEY.
Frontend: NEXT_PUBLIC_MUSE_CONTACT_CAPTURE_ENABLED (build-time).
Operações: MUSE_DOWNLOAD_PREPARE_ENABLED e MUSE_RETENTION_ENABLED.
Testes: MUSE_DB_TEST somente para o banco dedicado protegido por assertions.

O responsável gera no cofre seguro um token independente de 32 bytes aleatórios
em base64url para cada domínio autorizado. Token claro fica apenas no cofre Muse;
o backend recebe SHA-256 hexadecimal minúsculo e um KEY_ID público operacional.
Não colar token no chat, terminal gravado ou Git. Nenhum token real foi criado.
Rotação: trocar token/hash e KEY_ID, recarregar backend; cursores antigos deixam
de servir. Revogar domínio removendo seu hash. Desligar leitura remove todos.
URLs já emitidas podem funcionar por até 30 minutos.

Limites: 30/min, 1000/dia civil, 2 simultâneas, detalhe 10/min.
Auditoria: credencial operacional/domínio/rota/status/contagem/latência/motivo,
sem token, IP, UA, parâmetros ou visitante. Admissão e conclusão duráveis antes
do payload. Limpeza em lotes de até 1000 registros com 90 dias e cursores expirados.

## Operações manuais futuras

Após aprovação explícita de preparo e configuração do provider, invocar o CLI
backend/src/operations/muse/prepare-downloads.ts com 1–10 IDs elegíveis explícitos.
O comando só age com MUSE_DOWNLOAD_PREPARE_ENABLED=true; não há scheduler no startup.
Usa lease, até três tentativas por falha, observa readiness e verifica HEAD do
original. Falhas persistem código sanitizado; nunca URL/segredo. Revisar causa antes
de rearmar tentativas. Não chamar este comando para obter números do export.

Retenção: backend/src/operations/muse/retention.ts, flag específica, lote limitado.
Planejar execução regular antes de liberar leitura; rotina não foi ativada.
Retenção e eliminação da captura permanecem pendentes da decisão de privacidade.

## Testes e limites do aceite

MUSE_DB_TEST=true habilita testes transitórios no banco dedicado. Esses testes
não acessam o provider nem demonstram dados reais do produto. O export autorizado
e um download real preparado depois são critérios externos ainda pendentes.
Nenhuma rota simulada foi criada; as leituras consultam PostgreSQL/legendas reais
e a assinatura usa a integração existente.

Validação final e tempos por fatia: relatório entregue em outputs do chat.


### Catálogo de campanhas

MUSE_CAMPAIGN_CATALOG_JSON pode configurar valores de UTM explicitamente aprovados
por chave (até 100 valores por chave, caracteres A–Z/a–z/0–9/_/-).
Sem essa configuração, reutiliza o catálogo existente de marketing; no ponto de
partida local ele está vazio. Nesse estado UTMs permanecem null, com cobertura
limitada; não declarar análise de campanhas funcional. A configuração inválida
falha fechada. Não libera texto arbitrário, não retropreenche e não amplia coleta.
Escolher valores reais seguros exige o responsável; nenhuma campanha foi inventada.

Contrato portável: MUSE-READ-OPENAPI.json. SQL exato: backend/src/operations/muse/export-2026-12-18.sql.


Para visitante sem conta, o gate legado é a afirmação measurement_allowed do cliente.
A cobertura é client_asserted_guest_permission e consent_version=null; não equivale
a comprovante de consentimento armazenado. Para conta, a versão vem do registro
existente consultado, sem inventar uma nova manifestação.

## Resultado da validação local — 22/12/2026

- Backend: build e typecheck aprovados; suíte final 1.806 aprovados, 96 ignorados, zero falhas; Biome sem erros/avisos (cinco infos preexistentes).
- Muse com PostgreSQL dedicado: nove testes aprovados, incluindo fencing de readiness e bloqueio de rede externa no teste de conteúdo.
- Frontend: check completo aprovado e teste específico de privacidade/entrada aprovado após o ajuste final.
- Admin: check aprovado. Video: check aprovado, 100 testes aprovados e 16 ignorados.
- Guards globais de versão, logging, segredos, encoding, ADRs, tasks, segurança, env, tamanho e ciclos aprovados.
- Migration: banco dedicado sincronizado, sem migration pendente. Smoke do build: health/ready 200, Muse desligado 404, sem credencial 401.
- A primeira execução conjunta falhou em quatro casos: dois timeouts sob carga, cobertura do exemplo de env e compatibilidade do fluxo de contato desligado. Corrigidos os dois problemas de implementação; 16 testes dos arquivos afetados e a suíte final do backend passaram. Não houve mudança em testes alheios ou em seus timeouts.
- Há apenas whitespace final nas duas novas migrations já aplicadas; conteúdo/checksum foi preservado. Nenhuma migration aplicada foi editada para corrigir formatação.

## Acompanhamento individual (28/12/2026)

Domínio independente monitoring:read: MUSE_MONITORING_TOKEN_HASH e MUSE_MONITORING_KEY_ID.
Sem valores configurados, nenhuma credencial do domínio é aceita. Não altera coleta.

- `GET /api/private/ai-read/v1/psychologists/monitoring?period_days=30&limit=10&cursor=`
- `GET /api/private/ai-read/v1/psychologists/{psychologist_code}/summary?period_days=30`

period_days aceita 7, 30 ou 90; dia corrente excluído, período anterior equivalente.
Lista: limite 1–25, padrão 10. Somente fatos, sem scores/recomendações automáticos.
Nome e CRP apenas com perfil publicado; códigos de psicólogos preservados, pacientes
não enumerados. Contas indisponíveis retornam somente código/unavailable/reason.
Pendências privadas nunca são enumeradas; profile_complete reutiliza a regra de
publicação, não significa perfil publicado nem aprovação de registro.

Última atividade observada usa páginas/sessões autenticadas; nunca atualização de token.
Data de verificação vem de cfp_verified_at, sem inferir aprovação manual ou selo.
Assinatura prioriza entitlement pago, depois gratuito, depois último registro sem
entitlement. Renovação e cancelamento agendado não são inferidos do fim do período.
Intervalo vem da assinatura quando registrado, senão do catálogo com fonte declarada.
Sem valor contratado, dado de pagamento, telefone, e-mail, CPF, endereço ou texto de post.

Publicações são inventário atualmente público, com contagens por data de criação;
ready_at é processamento, não publicação. Comunidades vêm do conteúdo público atual,
não representam demanda, especialidade clínica ou disponibilidade de atendimento.
Cliques canonical, legacy_contacts e legacy_analytics separados, não somados. Zero é
zero registros observados; cobertura não prova ausência de atividade real. Sem qualquer
snapshot canônico, totais/únicos canônicos são null. Feed e conversão continuam fora.

Consistência RepeatableRead por página, leitura sem mutações nas fontes. O cursor fixa
limites temporais, ordenação de IDs e corte de criação de contas, mas não congela estado
entre páginas. Não usar revisão de conteúdo para fingir cobertura de todas as tabelas.
updated_since é rejeitado nesta versão. Fazer refresh completo, aplicar unavailable e
reconciliar códigos ausentes apenas ao completar a varredura. Mudanças concorrentes em
uma ficha já lida aparecem no próximo refresh. TTL/limites/auditoria da fundação mantidos.
Não há garantia de change log para exclusão física nem histórico de publicação apagada.

CRM/planilha é externo: um objetivo, evidência com cobertura, último contato, preferência,
ação combinada, responsável, prazo e revisão do resultado. Sem envio ou agendamento.
Piloto depende de fonte autorizada real; testes não substituem acompanhamento real.

Contagens public_text_posts/public_text_replies e last_public_text_created_at consideram
conteúdo atualmente público sem vídeo associado (imagens podem acompanhar o texto).
Não inferem retenção, leitura ou data da transição para publicado.

Validação da extensão monitoring: backend check com 1.808 aprovados, 97 ignorados e
zero falhas; 12 testes Muse com PostgreSQL exclusivo aprovados e três de monitoring
reexecutados após o último ajuste. Guards do repositório aprovados, incluindo encoding
após marcar URLs de exemplo como código. Aceite externo continua pendente.

Build do backend aprovado. Smoke do artefato compilado: /health e /ready 200;
monitoring desligado 404, sem credencial 401 e schema_version preservado.
Sem push, merge, deploy, token real ou ativação. Piloto real segue pendente.


## Escolhas sociais e Instagram — 28/12/2026

social_sharing integra catálogo/detalhe de conteúdo elegível e lista/ficha monitoring.
state: not_answered, authorized ou refused; authorized e
instagram_collaboration_requested são null antes de confirmação.
confirmed_at é a última confirmação armazenada (São Paulo), sem histórico.
instagram_username só aparece com autorização e colaboração confirmadas; no
conteúdo, instagram é um alias desse valor. Não há verificação de titularidade,
versão de documento de consentimento nem inferência de revogação histórica.

Recusa confirmada no perfil bloqueia conteúdo, legendas e novo download. O catálogo
entrega tombstone com reason=social_sharing_refused; a atualização do perfil já
invalida cursores pela fundação existente. Aceite do perfil não supera recusa
específica do vídeo. Não respondido preserva seleção interna, nunca autoriza postagem.
Nenhum novo endpoint; somente campos aditivos no esquema 1.0. Reconsultar o detalhe
antes de uso editorial. Links já assinados podem funcionar até expirar (30 min).
Retirada vale para novas publicações, sem remover automaticamente posts externos.
A escolha social não autoriza analytics, não verifica o @ e não envia convite.

Dependência: migration original 20261228210000_profile_social_sharing, copiada
intacta de c22cefa4d/4a7d938d5 e aplicada apenas ao PostgreSQL Muse exclusivo.
Não duplica coleta de preferência; UI e escrita continuam pertencendo à outra frente.
