# Lectum → Muse — lote estruturado e inventário de limites

29/12/2026. Versão local 0.1.1054; fechamento sobre f7e01170d (0.1.1053); base original 80496b057, homolog, clone lectum-muse-feed.
Nada publicado/ativado. Social e algoritmo intactos. Mais de 40 psicólogos é
informação do usuário; volume real de tráfego não foi consultado. Pontos de quebra
abaixo são do código, não afirmações sobre produção.

## Alterações locais

- Diário: removidos 100 vídeos/1.000 grupos. Keyset de 250 entregas, observações
paginadas e INSERT de 100 grupos; substituição atômica do dia.
- Live: removidos 5.000 entregas/10.000 observações por página HTTP. Agregação em
blocos com estatísticas suficientes; taxas recalculadas, sem média de médias.
- Monitoring: fotografia consistente da varredura inteira em RepeatableRead,
blocos de 100 candidatos; filtro antes da paginação. Snapshot no cursor por até
24h; remoção/indisponibilidade da conta revalidada. Não há updated_since.
- Google aprovado: google/cpc/psicologos_br_pesquisa. Arquivo recarregável sem deploy.
- utm_term bloqueado na captura individual, browser, snapshot Muse e timeline
administrativa, mesmo aprovado em catálogo antigo. Cache antigo regravado sem
a chave. Coluna legada permanece; nenhum expurgo de produção foi executado.
- Importação manual local de export Google agregado e leitura em escopo separado.
Sem chamada ao provedor, coleta, scheduler ou token real.
- Runner refresh prepara os três últimos dias fechados e avalia saúde, somente
com flags; nenhum agendamento registrado. Alerta ainda precisa de destino.

## Termos do Google

Retenção aprovada: 730 dias. Semana fixa segunda–domingo: 5 cliques mínimos;
padrão operacional de 28 dias fixos: 10 cliques. Blocos ancorados em 05/01/2026.
Uma resolução por bloco, travada na primeira importação: quatro semanas OU
28 dias. Não publicar as duas e não reagrupar semanas já divulgadas.
Cada período é imutável, inclusive totais; reenvio igual é idempotente.
Resolução omitida no importador assume 28_days. Semana exige escolha explícita; não muda blocos já travados.

Contrato estrito: campanha ID, termo revisado, impressões, cliques, custo em
micros/string, conversões da ação Google declarada. Não aceita sessão, visitante,
vídeo, psicólogo, horário individual, IP ou user-agent.
Termos abaixo do limiar são descartados antes de persistir; suppressed mostra
totais separados sem texto, sem filtro por campanha que permita subtrações.
excluded contém somente totais de termos não revisados ou com sinais pessoais.
Catálogo humano de strings exatas é obrigatório. Regex não reconhece todo nome
próprio; cinco cliques não significam cinco pessoas nem anonimização garantida.

conversion_verified=false produz conversões nulas com motivo. true é atestado
operacional do export, não validação automática da conta pelo importador.
Custo por resultado só quando verificado e denominador positivo:
cost_micros / 1.000.000 / conversions. Zero resultados não significa custo zero.
Conversão Google não comprova conversa, consulta ou lead qualificado interno.
Nenhum join com sessões Lectum ou soma entre fontes.

GET exclui períodos expirados. Purge remove payload/digest, mantendo só trava de
período/resolução sem texto/contagens. Arquivos originais e catálogo exigem guarda
restrita e expurgo operacional separado; arquivos do usuário não são apagados.

## Rotas finais relativas a /api/private/ai-read/v1

| Rota | Escopo |
|---|---|
| /meta | Qualquer domínio autenticado |
| /content/videos e /content/videos/{id} | content:read |
| /analytics/whatsapp-clicks | analytics:read |
| /feed/videos, /feed/psychologists, /feed/daily | feed:read |
| /psychologists/monitoring, /psychologists/{psychologist_code}/summary | monitoring:read |
| /ads/search-terms (period_start, limit, cursor) | search-terms:read |

Termos retornam schema_version, período fixo, resolução, items, suppressed,
excluded, cobertura, estado da conversão e cursor. Lista não contém download.
GET nunca importa/prepara/captura nem chama provedor.

Exemplo ilustrativo de célula, não dado real:
    {"campaign_id":"123","term":"psicologo online","impressions":100,"clicks":10,"cost_micros":"10000000","conversions":null}

## Inventário: limite, consequência e decisão

Tamanho de bloco não é teto total. “Mantido” significa limite explícito deste
lote, não aprovação automática de risco para ativação. Capacidade máxima por
tempo/memória requer teste representativo do ambiente real.

| Área | Ponto de quebra ou tamanho | Consequência / tratamento |
|---|---|---|
| Diário vídeos/grupos | Antigos 101 vídeos/1.001 grupos | Removidos agora; teste 600 vídeos de escala, 2.403 grupos |
| Diário blocos | 250 entregas, 1.000 observações/busca, 100 grupos/INSERT | Repete até terminar; não trunca |
| Diário tempo | SQL30s, tx180s, espera1s | Rollback preserva dia anterior; sinal após30s, 10.000 entregas ou1.000 grupos |
| Diário idade | Dia fechado com menos28 dias desde fim | Rejeita passado sem evidência; mantido |
| Diário consulta | 366 dias, 100 grupos/página | 400 fora do contrato; cursor; dois intervalos para730 dias |
| Live evidência | Antigos5.001 entregas/10.001 observações | Tetos removidos da rota; processamento em blocos |
| Live resposta | 10 vídeos/psicólogos por página, padrão5 | Mais páginas; mantido, não limita inventário |
| Live período | 31 dias | 400 acima disso; usar diário para longo prazo |
| Live tempo | SQL5s, tx60s | Falha fechada; sinal de pressão10s; capacidade depende do banco |
| Helper legado FeedRepository.readInTransaction sem modo batch | 5.000 entregas/10.000 observações | Nenhuma rota atual usa esse modo; preservar atenção em reutilização futura |
| Leitor interno de aceite | 7 dias, 1.000 entregas, tx10s | Rejeita excesso; ferramenta de diagnóstico, não rota Muse |
| Monitoring candidatos | Antes25 candidatos/página | Corrigido: scan consistente em blocos100, filtros antes de paginação |
| Monitoring resposta | 25 correspondências/página, padrão10 | Cursor guarda fotografia; não há página vazia só por rejeitar candidatos |
| Monitoring tempo | Snapshot60s, SQL10s; detalhe30s/espera5s | Falha inteira; memória/JSON proporcional ao número de profissionais |
| Monitoring períodos | 7/30/90 dias; filtro mínimo cliques até1.000.000 | 400 fora do contrato; não limita contagem retornada |
| Conteúdo | 100/página, padrão50; updated_since até90 dias | Paginar; fora do intervalo400; full scan possível |
| Analytics eventos | 500/página, padrão100; até31 dias | Paginar/dividir períodos; mantido |
| Analytics campanhas | Cursor SQL de 250 grupos por FETCH, sem teto total de grupos | Snapshot RepeatableRead somente leitura; DISTINCT completo no banco antes do FETCH; sem truncamento |
| Analytics recursos | SQL 10s, transação 60s, espera 1s; sinal em 5s ou 10.000 grupos | Falha retorna 503 sem resultado parcial; alerta depende de ativação/destino; resposta ocupa memória proporcional aos grupos |
| Cursor | 24h, vínculo a credencial/filtros/revisão | 400 filtro trocado;410 vencido/mudança; reiniciar scan |
| Limiter global existente | Padrão1.000 requisições/10min/IP, configurável; body1MiB padrão | 429/413 antes da rota; verificar proxy real, não alterado |
| Pool Muse | 4 conexões; statement10s/lock3s padrão, overrides por operação | Espera/falha explícita; limites de concorrência da API não reservam pool exclusivo |
| Fundação | 30/min,1.000/dia,2 simultâneas por credencial | 429 auditado; mantido |
| Auditoria | Lease2min, SQL5s | Falha fecha resposta503; alerta do processo quando banco indisponível |
| Download preparo | 10 IDs/lote, sequencial | 11 rejeitados; novos lotes explícitos; guarda de custo |
| Download tentativas | 3 sem sucesso por ativo/UID, lease5min | Bloqueia nova tentativa até revisão ou UID diferente; alertas failed/stuck |
| Download validade | Readiness24h, URL30min, HEAD15s | null/motivo sem evidência; URL vence; autorização reavaliada |
| Escritor medição | 32 gravações pendentes/processo; SQL1,5s/tx2s/espera1s | 33ª descartada com contador/sinal; não bloqueia reprodução |
| Rate limit de captura | 120 requisições/minuto/IP por processo; limiter compartilhado em memória até50.000 chaves (configurável) | 429 acima; evacua chave antiga ao lotar memória; não é quota global entre réplicas. IP não entra na projeção Muse |
| Recebimento medição | 500 observações/entrega; SQL3s/tx5s/espera1s | 501ª nova inválida; revisão existente permitida |
| Snapshot medição | 1.000 intervalos,128 ações,6h,100.000 revisões | Parcial declarado no browser; excesso de payload inválido |
| Amostragem | 250ms; lacuna>1s não inferida; rate até16 | Não interpola tempo perdido; limite de definição |
| Transporte | Timeout5s,3 falhas; keepalive só até48KB | Interrompe reenvio; fechamento pode faltar; cobertura explícita |
| Clique snapshot | JSON2.048 caracteres,path512,session128; entrada browser24h | Descarta inválido; sem inventar origem |
| Catálogo UTM | 64KiB,30 pares,500 campanhas revisadas,slug3–80 | Config inválida declarada; campanha segura nova pode ficar pending_review |
| Termos importação | 100.000 células,arquivo16MiB,catálogo1MiB,termo150 caracteres | Rejeita lote inteiro; não trunca; exit code operacional |
| Termos números | Inteiro seguro JS; custo até20 dígitos por célula | Rejeita overflow; soma dinheiro em BigInt/string |
| Termos período | Semana/28dias fechados; uma resolução por bloco | Rejeita aberto/sobreposição/mutação; esperar estabilizar conversões antes de importar |
| Termos proteção | 5 cliques/semana ou10/28dias; catálogo humano | Suprime/exclui texto; total separado; decisão aprovada |
| Termos leitura/tempo | 100 células/página; import SQL10s/tx30s | Paginar/rollback; JSON do período lido por página, otimização futura se volume justificar |
| Retenção vídeo individual | 30 dias; exclusão500/execução | Backlog se cadência insuficiente; vencidos fora da leitura |
| Retenção auditoria/cursor | 90dias/24h; exclusão1.000/execução | Backlog; cursor vencido não funciona |
| Retenção diário | 730 dias; exclusão31 dias/execução | Repetir para backlog; alerta |
| Retenção termos | 730 dias; limpa100 períodos/execução | GET já exclui expirados; trava sem conteúdo preservada |
| Alertas cobertura | Amostra20; recibo<80%,fechamento<80%;24h menos10min | Pequena amostra não permite conclusão; HTTP janela15min |
| Alertas backlog | Contagem limitada a1.001 | Significa pelo menos1.001, não valor exato |
| Alertas logs | Um aviso/código/minuto/processo; contadores voláteis | Reinício perde contador; destino externo ainda pendente |
| Refresh | Reprocessa3 dias recentes, sem agendamento | Atraso>3 exige backfill explícito antes28dias; sem operador haverá buracos |

Persistem limites de tempo, memória e I/O. Remover tetos de contagem não promete
qualquer volume. Os limites de coleta têm efeito de perda e precisam de piloto
com alerta efetivo; não confundir limitação da leitura com perda na captura.

## Diagnóstico Google e fonte interna

Código local envia whatsapp_click ao GA4 após permissão, deduplicado e sanitizado;
não configura a importação na conta Ads. 27 GA4 /0 Ads (19–25/12) é relato,
não observação verificada nesta sessão. Sem chamadas ao provedor.

Conferir conta/propriedade vinculadas, ação importada, data da importação, evento,
contagem/categoria, primária/secundária, Conversions versus All conversions,
modelo/janela, fuso e data da interação, atraso. A documentação confirma possíveis
diferenças de importação/coluna, não a causa neste caso. Não mudar lances ou
consentimento para fazer totais coincidirem.
Fonte: https://support.google.com/google-ads/answer/2375435?hl=en-EN

Correção externa ainda pendente: obter configuração/export autorizados, reproduzir
cortes equivalentes, propor alteração concreta, aplicar só com autorização
separada e validar clique controlado após processamento. Até lá,
conversion_verified=false. Não declarar conversão corrigida.

Consulta base de export futuro, não executada:
    SELECT campaign.id, search_term_view.search_term,
           metrics.impressions, metrics.clicks, metrics.cost_micros
    FROM search_term_view
    WHERE segments.date BETWEEN '2026-12-14' AND '2026-12-20'

A visão é por grupo de anúncio: somar mesma campanha/termo antes da importação.
Conversões exigem extração separada da ação exata, não todas as conversões da
campanha. Validar campos/segmentos na versão de API autorizada.
Fonte: https://developers.google.com/google-ads/api/fields/v23/search_term_view

Contrato do arquivo: schema_version1.0,source google_ads_aggregate,period_start,
resolution week|28_days,currency BRL,timezone America/Sao_Paulo,
conversion_action_id,conversion_verified,rows. CLI backend:
    node --import tsx src/operations/muse/search-terms.ts import CAMINHO_JSON
Dry-run por padrão; --apply exige flag. MUSE_SEARCH_TERMS_REVIEWED_FILE aponta
array JSON de termos exatos revisados. Nenhum segredo para export local.
IDs comprados de grupo/palavra-chave ainda não têm catálogo autoritativo;
não foram inventados. Fonte interna disponível segue agregada por campanha.

## Operação, reversão e pendências

Migration20261229030000_muse_search_terms_aggregates após20261229020000.
Reserva confirmada pelo outro chat HEAD4a7d938d5 limpo; tabela
muse_search_terms_periods sob responsabilidade deste clone. Aplicada só em
127.0.0.1:55472/lectum_muse_test.

Flags novas false: MUSE_SEARCH_TERMS_IMPORT_ENABLED,
MUSE_SEARCH_TERMS_READ_ENABLED,MUSE_SEARCH_TERMS_RETENTION_ENABLED,
MUSE_DAILY_REFRESH_ENABLED. Flags anteriores e leitura global desligadas.
Só nomes de credenciais: MUSE_SEARCH_TERMS_KEY_ID,MUSE_SEARCH_TERMS_TOKEN_HASH.
Nenhum token real. Rollback: desligar flags/reverter app; tabela aditiva permanece,
sem destruir dados nem editar migration aplicada.

Scheduler/destino de alerta ainda não configurados. Runner e logs não equivalem
a notificação entregue. Preparo de download não chamado; custo real e limite do
provedor dependem de ambiente autorizado.

Pendentes: export18/12, conversão Google, catálogo revisado de termos, proxy/logs,
guarda dos arquivos originais, scheduler/destino, teste operacional de volume/custo,
publicação e ativação separadas. Google aprovado no código, não aplicado aos anúncios.
Histórico pré-ativação e pagamentos sem fonte não reconstruídos. Jornada completa
exposta, sequência de sessão e data histórica sem evidência permanecem fora.
Métricas de conteúdo continuam nas rotas feed; campos sem fonte não viraram zero.
Aviso de privacidade mantido por decisão; isso não é ativação nem atestado jurídico.

## Evidências locais

- Migration aplicada com db:migrate no PostgreSQL dedicado; schema sincronizado.
- 11 testes direcionados: 11 passaram, zero falhas/skips. Logs:
  outputs/muse-structured-targeted.log.
- Diário: 7.403 entregas, 600 vídeos de escala, 2.403 grupos; inclui vídeo com
  5.001 entregas. Totais completos e proteção contra fonte encolhida.
- Live ampliado: 10.000 entregas, 20.000 observações. Três consultas completas
  em 11.265ms no último ensaio local, com plano usando índice da superfície/data.
  outputs/muse-expanded-observations.log. Validados também120.000.000ms efetivos,120.000.000ms de duração única somada e retenção média0,6. Não é benchmark de produção.
- Monitoring: 120 profissionais em múltiplos blocos, 2.822ms, sem e-mail na
  projeção. outputs/muse-expanded-monitoring.log. Warning preexistente do driver
  sobre consultas concorrentes registrado; teste passou.
- Segurança PostgreSQL/HTTP e captura: mais2 testes passaram, zero falhas/skips; outputs/muse-structured-security.log.
- Estado local final: flags falsas, zero evidências/diários/termos de teste remanescentes, histórico0 ativações; outputs/muse-structured-final-state.json.
- Build backend: aprovado após corrigir dois erros de tipagem encontrados.
- Backend no check geral:1.962 testes,1.848 passaram,114 skips condicionais, zero falhas. Integrações Muse foram exercitadas separadamente com PostgreSQL.
- pnpm check único final: aprovado (exit0), frontend/backend/admin/video. Log outputs/muse-structured-root-check.log. Tentativas anteriores interrompidas por índices documentais, encoding e formatação foram corrigidas; o log final cobre o lote completo.

Não houve teste real de clique Ads/GA4, notificação externa, custo do provedor
ou reconciliação histórica. Flags reais não ativadas; credenciais de testes são
constantes fictícias restritas a processos de teste, não tokens operacionais.



Revisão de logs: importador usa erro fixo, sem eco do arquivo/termo; auditoria
Muse não guarda headers/body/IP. Políticas Sentry existentes usam allowlists.
URLs recebidas no navegador, arquivos de export e logs do proxy/provedor não
foram inspecionados remotamente; não certificar ausência de termo nesses locais.
Não usar utm_term nos anúncios futuros. GA4/consentimento legado não alterados.
Limites do provider de mídia: timeout de API configurável de1–60s; probe HEAD15s
separado. Quota/custo real ainda dependem de validação autorizada.

## Fechamento local

Tempo corrido: aproximadamente35 minutos desde a criação da TASK-507, incluindo
implementação, coordenação, testes e reexecuções de checks; auditoria inicial
anterior não está nesse intervalo. Não houve cronômetro separado confiável de
implementação por fatia; não atribuir estimativas como se fossem tempo medido.

| Fatia | Resultado local | Evidência de teste | Falta |
|---|---|---|---|
| Termos/privacidade | Importador, rota separada, bloqueio individual, Google aprovado | Política e PostgreSQL/HTTP passaram | Catálogo real, export, diagnóstico/correção Ads e ativação |
| Diário/live | Tetos removidos da rota, totais completos em blocos | 7.403 entregas/2.403 grupos;10.000 entregas/20.000 observações | Capacidade real e alertas externos |
| Monitoring | Snapshot consistente, filtros antes da página | 120 profissionais em2.822ms e HTTP com remoção revalidada | updated_since e jornada completa permanecem fora |
| Operação | Runner manual, flags, retenção e inventário | Migração, build e check geral aprovados | Scheduler/destino e revisão final do operador |

Status: trabalho local validado; não equivale a aceite de produção nem pacote
externo concluído. Antes de publicar desligado: revisão deste diff, coordenação do
lote com a outra frente, conferir flags/configuração/proxy e autorização separada.
Sem push, merge, deploy, rotina agendada, provedor ou token real nesta entrega.


## Fechamento dos três pontos — 29/12/2026

Base real: /api/private/ai-read/v1, montada em backend/src/main/server/imports/write.ts.
A base sem /private era erro de texto neste relatório e na entrada ads/search-terms
do OpenAPI. Corrigidas ambas e as cópias entregues. Nenhuma mudança em montagem,
auth, escopos ou auditoria: endpoint autentica, abre auditoria, exige domínio,
revalida credencial e fecha auditoria antes de liberar resposta.

Analytics: removido 422 por 1.001 grupos. Cursor SQL transmite 250 grupos por vez;
PostgreSQL calcula os únicos completos por grupo. Total global é calculado
separadamente; não soma únicos entre campanhas nem médias entre blocos.
O resumo de campanhas permanece completo em cada página de cliques, portanto
tempo/bytes/memória ainda crescem com o total de grupos. Não há promessa de
capacidade ilimitada. Sinal analytics_resource_pressure após 5 s ou 10.000 grupos;
flags/destino desligados. SQL10 s/tx 60 s limitam trabalho, com erro 503 sem parcial.

### Procedimento operacional aprovado

- Responsável: Túlio.
- Revisar fila e catálogo ativo a cada 28 dias, antes de importar o período fechado.
- Termos novos fora do catálogo permanecem em excluded (totais/células) e na fila
  operacional. O dry-run e o resultado do importador incluem review_pending,
  review_queue com row_index zero-based e motivo, e source_ref (SHA-256 do arquivo
  original). A fila não contém texto do termo e não é devolvida ao Muse.
- Resolver cada referência no export original. Aprovar somente termos não pessoais
  no catálogo de strings exatas; rejeitar contato/identificador/informação pessoal.
  Regex não substitui essa revisão. Confirmar source_ref antes de usar os índices.
- Local operacional definido: C:/Users/tulio/Documents/Lectum-privado/Muse-termos,
  fora do Git e dos artefatos públicos. Subpastas exports, review e catalog.
  Pasta não criada nem permissões provisionadas nesta rodada. Antes de uso, Túlio
  restringe acesso ao responsável e exclui sincronização/compartilhamento público.
- Guardar export original e saída JSON da fila com data de criação/expiração em
  registro privado. Apagar ambos, incluindo cópias de trabalho/lixeira/backups
  acessíveis, até 30 dias após criação; não renovar prazo ao copiar ou revisar.
  Túlio executa o expurgo manual no vencimento e registra somente quantidade/data,
  sem termos. Revisão a cada 28 dias não adia vencimentos. Nenhuma rotina agendada.
- Catálogo ativo: catalog/approved.json, apontado por MUSE_SEARCH_TERMS_REVIEWED_FILE.
  Manter apenas versão ativa; não copiar termos removidos para histórico de catálogo.
  Os 30 dias aprovados são do export/fila, não uma expiração automática do catálogo.
- Remover termo sensível do catálogo a qualquer momento. Isso bloqueia importações
  futuras, mas NÃO apaga um agregado já persistido. Se já importado, desligar leitura
  de termos e tratar remoção do período afetado antes de reabrir; não reeditar um
  período publicado para inferir células por diferença. Essa operação em ambiente
  publicado exige autorização separada; não foi executada.
- Fazer dry-run, revisar exclusões e fila, atualizar catálogo e repetir dry-run ANTES
  de --apply. O período aplicado é imutável; termo aprovado depois entra somente em
  período futuro, sem recompor silenciosamente a fotografia passada.
- Agregados aprovados continuam com 730 dias. Importação, leitura e retenção
  permanecem desligadas. Nenhum arquivo real do Google foi recebido/importado.

### Evidência desta rodada

Teste dedicado: 1.502 grupos,4.506 cliques,2 consultas em 179 ms neste PostgreSQL local.
Cada campanha:3 cliques/2 únicos; total global:2 únicos, apesar de sessões repetidas
entre campanhas. Incluídos grupo nulo, vazio e paginação HTTP de eventos.
Oito testes direcionados passaram sem skips: escala, captura canônica/fuso,
fundação de segurança/auditoria/limites, termos/escopo/cursor/revogação/retenção,
padrão 28 dias e fila sem texto. Fixtures removidas ao terminar.
Check raiz e build backend aprovados. Estado final: [MUSE-THREE-CLOSURES.md](MUSE-THREE-CLOSURES.md).
