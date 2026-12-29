> Atualização local 0.1.1052: consulte [resumo diário e operação](MUSE-DAILY-OPERATIONS.md). Este documento preserva a entrega 0.1.1051.

> Estado histórico anterior à versão 0.1.1053. Limites, retenção e rotas atualizados em [MUSE-STRUCTURED-MEDIA.md](MUSE-STRUCTURED-MEDIA.md).

# Lectum → Muse — bloqueadores de publicação e acesso preparado

Revisão local de 28/12/2026. **Não publicado e não ativado.** Este relatório substitui, para o estado atual do código, os relatórios anteriores de acesso. As regras de aceite/recusa, colaboração e Instagram permaneceram intactas.

## Estado da entrega

| Área | Implementado localmente | Pendência real |
|---|---|---|
| Feed | GET por vídeo e psicólogo; métricas, dimensões, cobertura, paginação, dia parcial | Ativação aprovada e observação real; grupos acima do teto requerem redução de consulta ou futura agregação SQL/materializada |
| Campanhas | Meta e Instagram/bio confirmados; validação por campo, revisão de campanha nova, configuração recarregável, únicos por campanha | Google manual ainda não aprovado; não inferir origem de gclid |
| Histórico | Schema aditivo, captura desligada, perfil/conta/verificação/publicação/checkout/assinatura/plano e estados canônicos Stripe | Não há histórico anterior reconstruído; gateways fora da cobertura descrita não ganham evidência fictícia |
| Monitoring | Dia atual parcial, filtros operacionais, paginação de candidatos | Continua leitura atual por página, não snapshot imutável de toda a varredura |
| Segurança | Testes de domínio, rotação, cursores, limites, falha de auditoria, privacidade, conteúdo e medição | Infraestrutura/proxy e provedor de mídia produtivos não foram acessados |
| Aceite histórico | Consulta agregada e modelo de export de 18/12 mantidos | Export não recebido; reconciliação não realizada |

## Rotas finais deste código

Prefixo: `/api/private/ai-read/v1`. Somente GET, JSON, `schema_version: "1.0"`, sem cache. Uma credencial por domínio; cookie/admin não substitui token Muse.

| Rota | Domínio | O que entrega |
|---|---|---|
| `/meta` | Qualquer credencial válida | Definições, limites, cobertura observada, estado do histórico e saúde do gravador nesta instância |
| `/content/videos` | `content:read` | Catálogo paginado, elegibilidade, tombstones, códigos, nome/CRP públicos, contexto permitido, escolha social existente |
| `/content/videos/{id}` | `content:read` | Detalhe, legendas existentes e download original quando houver readiness válida |
| `/analytics/whatsapp-clicks` | `analytics:read` | Cliques, atribuição permitida, séries separadas e únicos por campanha |
| `/psychologists/monitoring` | `monitoring:read` | Acompanhamento individual com filtros, atividade observada, perfil, plano, conteúdo e cliques |
| `/psychologists/{psychologist_code}/summary` | `monitoring:read` | Ficha individual no mesmo contrato |
| `/feed/videos` | `feed:read` | Resumo de medição por vídeo |
| `/feed/psychologists` | `feed:read` | Resumo de medição por psicólogo |

Não há rota de sequência de sessão, jornada completa de leads ou sessões diárias nesta entrega. O token `leads` não recebe acesso aos demais domínios.

## Medição disponível ao Muse

Consultar `from=2026-12-18&to=2026-12-19`: início inclusivo, fim exclusivo, dia civil de America/Sao_Paulo. O código aceita até 31 dias; evidências individuais vencem após o prazo configurado no desenho atual (30 dias, ainda sujeito à decisão de retenção). O dia corrente pode entrar com `to` no dia seguinte e sai com `period_complete=false` e `includes_current_partial_day=true`.

Filtros: `surface`, `community`, `limit` (1–10, padrão 5) e `cursor`. Comunidade usa o slug persistido na entrega. Tema independente não é registrado autoritativamente: retorna null e não há filtro que invente essa associação.

Cada grupo entrega:

- entregas persistidas e recebimento observado no player;
- exposição efetiva, reprodução mensurável e visualização qualificada;
- soma de tempo efetivo assistido, duração única assistida por episódio e retenção média;
- marcos de 25%, 50%, 75% e 100%, finalização, pulo rápido, falha técnica e fechamento confiável;
- sair do mudo, pausar e repetir;
- abrir perfil, salvar, marcar útil e clicar no WhatsApp com vínculo registrado à entrega/exposição;
- distribuição de superfície, comunidade, posição, dobra, motivo, versão do algoritmo e versão da política;
- numerador, denominador nomeado, amostra, cobertura e motivo de indisponibilidade em cada métrica.

**Definições v1:** exposição = pelo menos 80% visível por 1 segundo contínuo; reprodução mensurável = 250 ms efetivos; visualização qualificada = 5 segundos efetivos; pulo rápido = saída por rolagem, fechamento confiável, exposição/reprodução observadas, duração conhecida, menos de 2 segundos efetivos e conteúdo não concluído. Ocultação, desmontagem ou falha não comprovam pulo. Pausas, buffering e tempo com documento oculto não contam como tempo efetivo. Os marcos usam cobertura única do conteúdo, não apenas posição final do playhead.

Duração única é a união dos trechos dentro de um episódio. A soma entre episódios não representa pessoas únicas. O período seleciona **a coorte de entregas**; observações e resultados ligados a ela refletem o estado atual na leitura de cada página. Um dia encerrado não torna imutáveis os sinais que chegaram atrasados.

Sem recibo do player, não se presume exposição, reprodução ou pulo. Sem denominador observado, `value` e `numerator` são null. Zero observado não comprova zero na população não instrumentada. Exposição lógica registrada pelo servidor e exposição efetiva na tela são diferentes; o vínculo de um resultado não prova causalidade nem mensagem enviada no WhatsApp.

Limites protetivos: até 5.000 entregas e 10.000 observações por página. Excesso devolve `422 muse_reduce_period_or_page`, sem totais truncados. Uma única pessoa com mais de 5.000 entregas no menor intervalo disponível pode exigir filtro por superfície/comunidade; se isso não bastar, será necessária uma evolução de agregação antes desse volume. Não declarar esse cenário coberto pelo ensaio atual.

## Origem e campanhas

Catálogo confirmado:

- `instagram / organic_social / bio_profile`;
- `meta / paid_social / teste_psicologos_video_sp`;
- conteúdos Meta conhecidos: `modelo1_conheca_video`, `modelo2_sinta_empatia`, `modelo3_comunidades`.

Google manual continua **proposta**: `google / cpc / psicologos_br_pesquisa`. A captura de presença de `gclid`, `gbraid`, `wbraid` e `fbclid` continua separada, somente booleana, e não cria UTMs por inferência.

Origem/meio precisam pertencer aos pares aprovados. Campanha/conteúdo aceitam letras minúsculas, números e `_`, 3–80 caracteres, com normalização de caixa/espaços. Campanha nova válida não exige deploy, mas recebe `campaign_review=pending_review`. Campo inválido retorna null e `field_status` explica o descarte; os demais campos válidos são preservados. `utm_term` só passa se estiver explicitamente aprovado; o catálogo inicial não aprova nenhum termo e não guarda hash de busca.

O catálogo padrão já contém Meta e Instagram. Para controle operacional, `MUSE_CAMPAIGN_CATALOG_FILE` aponta para JSON montado, limitado a 64 KiB, recarregado a cada clique canônico. Validar e substituir o arquivo atomicamente em todas as instâncias. `MUSE_CAMPAIGN_CATALOG_JSON` aceita o mesmo formato como alternativa; alteração de ambiente pode exigir reinício do serviço, mas não build. O formato antigo de listas por campo deve ser convertido: configuração inválida gera `catalog_invalid`, sem fallback silencioso.

Arquivo preparado: `MUSE-CAMPAIGN-CATALOG.json`. Para aprovar uma nova campanha de um par existente, incluir em `reviewed_campaigns` e incrementar `version`. Para Google, aguardar aprovação explícita antes de adicionar o par. O helper antigo de allowlist permanece no repositório, mas não é usado pela captura canônica nova.

A atribuição continua baseada na primeira entrada da sessão já registrada no servidor. Falta de entrada observada não é preenchida por suposição. Contexto de vídeo/comunidade/superfície só acompanha o clique se existir entrega persistida ligada à exposição do mesmo psicólogo. Sem vínculo, null. Tema separado permanece null.

`summary.canonical_by_campaign` entrega total e únicos por sessão + psicólogo + dia civil, agrupados por origem/meio/campanha/revisão. Não expõe sessão nem visitante. Fontes legadas não entram nesse total. Há teto de 1.000 grupos: excedê-lo falha explicitamente, em vez de truncar. Ainda não há únicos de visitante em 30 dias.

## Histórico que começa após ativação

`muse_history_events` guarda apenas códigos internos do psicólogo/entidade, tipo de evento, instante observado, instante de origem quando comprovado, base temporal e fatos mínimos. Não recebe documentos, contato, nome de paciente, texto de pergunta ou identificadores de pagamento.

`muse_history_coverage` começa com `enabled=false`. `enabled_since` e `activation_count` distinguem as janelas ativadas; reinícios da captura não autorizam reconstruir o intervalo desligado. Não é um registro completo de todas as janelas passadas: a continuidade histórica deve continuar declarada como limitada.

| Evento | Evidência e limite |
|---|---|
| Conta criada | INSERT de usuário já psicólogo; data da fonte. Promoção posterior de papel não inventa criação antiga |
| Perfil completo | Avaliação ao final da transação de perfil/relações, regra `free-profile-publishing-v1`; estado inicial completo de conta antiga não fabrica data de conclusão |
| Verificação | Alteração de `cfp_verified_at`, usando a data registrada |
| Vídeo publicado | Transição de elegibilidade pública observada. `ready_at` não é publicação |
| Primeiro vídeo | Só declarado para conta criada dentro da cobertura observada; passado desconhecido permanece desconhecido |
| Checkout | Operação de checkout Stripe reservada; não comprova pagamento |
| Assinatura ativada/troca | Alteração registrada em assinatura/plano; fatos de estado, sem valor financeiro pessoal |
| Cancelamento agendado/efetivo | Estado canônico confirmado pelo Stripe; primeira observação não tem data retrospectiva inventada |
| Renovação | Ciclo `subscription_cycle` com pagamento verificado e data dentro da cobertura; avanço do período sozinho não basta |

Mudança do catálogo de especialidades/serviços/abordagens, sem escrita no perfil ou relações, não é apresentada como evento de conclusão de perfil. Outros gateways não ganham eventos de cancelamento/renovação por inferência. Exposição completa da jornada fica para a próxima fase.

No conteúdo, `published_at` passa a devolver a primeira transição pública **registrada**, com definição explícita de que não é necessariamente a primeira publicação histórica. Sem evento autoritativo: null.

## Monitoring para a rotina individual

`period_days=7|30|90`, `include_today=true|false` (padrão false). Com dia atual, o corte `cutoff` fica explícito. Filtros novos: `plan`, `status`, `incomplete_profile`, `without_public_video`, `activity_since` e `canonical_clicks_min`.

Plano/status seguem a assinatura selecionada pelo critério já existente. Atividade significa atividade autenticada observada, não prova de login ou inatividade. O mínimo de cliques usa únicos canônicos; null não satisfaz nem mesmo mínimo zero. Fontes legadas seguem separadas.

O limite controla candidatos examinados (máximo 25). Uma página filtrada pode ficar vazia e ainda ter `next_cursor`: o Muse deve continuar até null. Filtros estão vinculados ao cursor; trocar filtro invalida a consulta. Com filtros, um código ausente não significa exclusão da conta. Há consistência transacional por página e estado atual entre páginas; não há `updated_since` fictício.

## Segurança, testes e evidência

Evidência direcionada final desta revisão: 22 testes de backend aprovados, zero falhas e zero ignorados, incluindo PostgreSQL/HTTP reais; 5 testes do cliente aprovados. Logs de validação ficam nos arquivos `muse-blockers-*.log`. A seção de fechamento registra os checks finais.

Cobertura exercitada: escopo cruzado, token inválido/revogado, rotação mantendo ID, cursor inexistente/adulterado, vencimento e filtro trocado; 30/minuto, duas operações concorrentes e falha de auditoria sem liberar dados; ausência de identidade/contato privado nas projeções e de token/IP/user-agent na auditoria; consentimento e flags desligadas; duplicação e reenvio; relógio divergente, rolagem, pausa, silêncio, repetição, perda de rede e recusa; conteúdo inelegível/recusado e readiness antiga; validade assinada de 30 minutos.

Download: a validação local verifica emissão/claims e ausência de emissão sem readiness, não acessa o MP4 produtivo nem comprova a resposta do provedor depois da expiração. A validação real da infraestrutura de download permanece no aceite operacional autorizado, sem usar `ensureVideoDownload` para medir prontidão.

Ensaio de volume: 10.000 entregas sintéticas no PostgreSQL dedicado, duas páginas de 5.000 completas, caminho de excesso validado. Última execução direcionada: 656 ms para as consultas exercitadas; EXPLAIN mostrou índice `muse_delivery_surface_community_time_idx`, execução do recorte em 1,658 ms. Isso não mede latência de produção, ingestão sustentada, milhares de observações por entrega nem bloat/WAL sob carga contínua.

## Migrations e ordem operacional

Coordenação confirmada com o chat do checkout `lectum-release`, HEAD `4a7d938d5`, limpo e sem schema pendente. Nosso ponto de partida: homolog `9228da24b`, clone `lectum-muse-feed`, banco exclusivo `127.0.0.1:55472/lectum_muse_test`.

Preservadas as migrations existentes de fundação, captura, medição e social. Novas, na ordem:

1. `20261229010000_muse_observability_history`: tabelas mínimas, triggers e índices.
2. `20261229011000_muse_history_trigger_guards`: correção aditiva de guard de trigger, reservada separadamente; nenhuma migration aplicada foi reescrita.

Ambas aplicadas só no banco dedicado. `db:migrate` confirmou schema sincronizado. Nenhum reset, banco alheio ou produção. Em publicação futura aprovada: conferir cadeia consolidada entre chats, executar migrations antes do backend novo, manter flags off, validar leitura, provisionar credenciais pelo responsável e somente depois decidir captura. Colisões de documentação/versão entre branches ainda exigem reconciliação antes de merge.

Flags desligadas por padrão: `MUSE_READ_ENABLED`, `MUSE_CONTACT_CAPTURE_ENABLED`, `NEXT_PUBLIC_MUSE_CONTACT_CAPTURE_ENABLED`, `MUSE_VIDEO_MEASUREMENT_ENABLED`, `NEXT_PUBLIC_MUSE_VIDEO_MEASUREMENT_ENABLED`, `MUSE_HISTORY_CAPTURE_ENABLED`, `MUSE_DOWNLOAD_PREPARE_ENABLED`, `MUSE_RETENTION_ENABLED`, `MUSE_VIDEO_MEASUREMENT_RETENTION_ENABLED`. O controle SQL `muse_history_coverage.enabled` também permanece false. Captura Stripe exige flag de aplicação e controle SQL; triggers SQL dependem do controle SQL. Não habilitar um deles isoladamente e anunciar cobertura completa.

**Reversão:** desligar primeiro captura SQL e flags; interromper novos lotes de preparo; revogar tokens por domínio/fechar leitura se necessário; voltar ao build anterior mantendo tabelas/índices aditivos. Não apagar dados nem reverter migrations destrutivamente. URLs já assinadas podem continuar válidas por até 30 minutos. Não foi criado agendamento de rotina.

## Retenção, alertas, custo e operação

Retenção proposta ainda sujeita à decisão do usuário: medição individual 30 dias; auditoria 90 dias; cursor 24 horas. O vencimento da medição impede leitura, mas exclusão física depende de rotina habilitada. Existe lote de exclusão de até 500 entregas expiradas com cascade de observações; dry-run por padrão. Auditoria/cursor usam até 1.000 por execução, desligados sem flag. Histórico profissional precisa de prazo próprio aprovado: não foi inventado prazo nem ativada exclusão.

Métricas de operação a acompanhar: taxa de entregas com recibo; cobertura de duração e fechamento; proporção de observações parciais/falhas; ausência inesperada de eventos; falhas/drop do gravador em `/meta`; erros 422/429/503; backlog de retenção e readiness. Limiares iniciais de alerta devem ser calibrados no piloto, por exemplo queda de cobertura maior que 10 pontos percentuais com amostra >=100, qualquer aumento de falha/drop e auditoria 503. Isso é proposta operacional, não alertas já ligados. Contadores do gravador são locais ao processo e se perdem no reinício; perda total de eventos continua desconhecida. A coleta não ganhou garantia de entrega durável nessa revisão.

Leitura Muse: menos de 100 consultas/dia esperado pelo usuário; limites 30/minuto, 1.000/dia, concorrência 2 e 10 detalhes de download/minuto. Telemetria tem volume diferente: para D entregas, fração R com medição, O episódios por entrega e H envios por episódio, ingestão aproximada = D×R×O×H; persistência mantém última revisão de cada episódio, mas WAL cresce com os reenvios. Planejar armazenamento medindo `pg_total_relation_size` e tamanho médio real após piloto; exemplo de capacidade não é previsão de demanda.

Preparo de download: fora do GET, lista explícita de 1–10 códigos, execução sequencial, lease de 5 minutos e até 3 tentativas por item. Cada tentativa pode chamar preparo do provedor e, se pronto, uma requisição HEAD para evidência do original. HEAD tem timeout de 15 segundos. Readiness vence em 24 horas; sem evidência, download null com motivo. Desligar `MUSE_DOWNLOAD_PREPARE_ENABLED` impede iniciar próximos itens; chamada em andamento depende do timeout do adaptador, não é cancelamento instantâneo. Nenhuma chamada real foi feita nesta revisão.

Custo do provedor: não confirmado; depende do contrato/planos de armazenamento, processamento, entrega e tamanho dos MP4s. Usar número de tentativas, minutos de mídia e bytes baixados para orçamento. Não há estimativa monetária apresentada como tarifa real nem rotina habilitada no provedor.

## Decisões e aceites ainda necessários

- Aprovar finalidade, base de privacidade, aviso, retenção e recusa/revogação antes de qualquer coleta nova.
- Aprovar ou rejeitar o padrão manual do Google; Meta/Instagram já informados estão configurados.
- Responsável criar/guardar tokens e hashes por domínio; nenhum token real foi gerado.
- Receber export agregado sanitizado de **18/12/2026**, executar reconciliação por fonte/definição/cobertura. O dia não será trocado por conveniência.
- Validar download expirado no provedor e configuração de logs do proxy em ambiente autorizado; não foram acessados nesta etapa.
- Aprovar ativação separadamente após piloto controlado e avaliação de limites/volume/perdas.

Fora do escopo: alterar escolhas sociais, enviar mensagens pelo Muse, automação de contato, algoritmo de seleção/ordem/dobra, sequências pseudonimizadas, jornada completa de leitura, dados de paciente, telefone/e-mail/documento/pagamento, transcrição nova, webhooks, publicação e produção.

## Exemplos de consulta e resposta

Exemplos sintéticos, sem dados reais. O arquivo `muse-feed-response-example.json`
foi gerado pelo mesmo projetor de métricas do endpoint, com 10 entregas de teste,
8 episódios recebidos, 3 pulos rápidos e 5 episódios de 6 segundos. Não comprova
cobertura real nem reconciliação de 18/12.

```http
GET /api/private/ai-read/v1/feed/videos?from=2026-12-28&to=2026-12-29&surface=directory&limit=5
GET /api/private/ai-read/v1/psychologists/monitoring?period_days=7&include_today=true&incomplete_profile=true&without_public_video=true
GET /api/private/ai-read/v1/analytics/whatsapp-clicks?from=2026-12-18&to=2026-12-19&series=canonical
```

Trecho da resposta de medição:

```json
{
  "schema_version": "1.0",
  "data": {
    "period_complete": false,
    "includes_current_partial_day": true,
    "items": [{
      "id": "demo-video",
      "metrics": {
        "effective_exposure": {
          "value": 1,
          "numerator": 8,
          "denominator": 8,
          "denominator_definition": "deliveries_with_player_receipt",
          "sample_size": 8,
          "unit": "fraction",
          "coverage": { "observed": 8, "eligible": 10, "rate": 0.8 },
          "unavailable_reason": null
        }
      },
      "coverage": { "delivered_without_receipt": 2 }
    }]
  }
}
```

A taxa 1 significa 8 de 8 entregas **com recibo** expostas; as outras duas continuam
sem exposição conhecida. Não escrever "100% de todas as entregas foram vistas".

Exemplo de atribuição por campo:

```json
{
  "utm_source": "meta",
  "utm_medium": "paid_social",
  "utm_campaign": "teste_psicologos_video_sp",
  "utm_content": null,
  "utm_term": null,
  "field_status": {
    "utm_source": "accepted",
    "utm_medium": "accepted",
    "utm_campaign": "accepted",
    "utm_content": "invalid_format",
    "utm_term": "term_not_approved"
  },
  "campaign_review": "reviewed",
  "source_medium_status": "approved",
  "catalog_version": "muse_campaigns_v1"
}
```

A campanha permanece válida mesmo quando conteúdo/termo são descartados.
Erros usam envelope versionado e código estável, sem SQL, stack ou detalhe interno.

## Fechamento da validação local — 28/12/2026

Versão local 0.1.1051, branch homolog. Build estrutural do backend concluído com
exit code 0, incluindo geração Prisma, TypeScript e resolução de aliases.

- Backend completo: 1.952 testes, 1.840 aprovados, 112 condicionais ignorados,
  zero falhas; lint, dependências e tipos aprovados.
- Suíte direcionada Muse: 22 aprovados, zero falhas e zero ignorados, com
  PostgreSQL exclusivo e HTTP reais.
- Cliente Muse: 5 testes aprovados; navegador Chrome local em 390×844:
  1 cenário aprovado, sem rede externa.
- Frontend e admin: checks aprovados. Serviço de vídeo: 100 testes aprovados,
  16 condicionais ignorados, zero falhas.
- Guards da raiz aprovados: versão, documentação, ambiente, encoding, segurança
  de fontes, tamanho, ciclos, segredos e logging. A execução inicial de
  pnpm check parou em formatação do backend; após a correção, os componentes
  restantes e os guards foram executados separadamente com sucesso. Não se
  registra um comando único final pnpm check como aprovado.
- Prisma db:migrate: schema sincronizado, ambas as migrations desta rodada
  aplicadas somente no banco dedicado.
- git diff --check: aprovado.

Janela mensurável desta rodada: 18:43–19:24, aproximadamente 41 minutos,
America/Sao_Paulo, desde a criação da task até o fechamento. Inclui implementação,
testes e documentação; não representa apontamento separado por fatia nem inclui
inspeções anteriores. Não há nova rotina ativada, token real, push, merge ou deploy.

Continuam pendentes: export agregado de 18/12/2026 e reconciliação real; aprovação
Google; decisões de privacidade, retenção, credenciais e ativação; validação
operacional do provedor e dos alertas. Cobertura canônica de cancelamento/renovação
fora do Stripe e agregações acima do limite de leitura permanecem limitações
técnicas explícitas, sem dados inventados ou truncamento silencioso.
