**Fechamento publicado — 11/11/2026, 0.1.824:** PR **#179**, merge `2523e1a7e`, backend/Admin/frontend atualizados e HTTP200/health/ready aprovados. [TASK-328](TASK-328-admin-stripe-finance-closure.md), [TASK-329](TASK-329-admin-versioned-price-management.md), [TASK-330](TASK-330-admin-operating-expenses.md) e [TASK-331](TASK-331-admin-stripe-observed-fees.md) estao publicadas. Admin produtivo: historico/CSV, oferta versionada, OPEX e tarifas canonicas; dois recebimentos preservados, duas capturas e um estorno existentes observados sem escrita Stripe, taxas de captura R$3,16 (nao custo total/lucro). NFS-e3 autorizada/PDF real63.405bytes; NFS-e4 cancelada, sem download. Nenhuma nova cobranca, nota, operacao de catalogo ou despesa criada. Permanecem titular/PDF/email, renovacao natural, triagem conservadora do SetupIntent auxiliar sem prova de encerramento e continuidade comercial SendNF antes02/12; limites da evidencia explicitos. Nao confundir ciclo principal comprovado com inbox sem residuais. Detalhes no fechamento da TASK-331.

**Infraestrutura separada — auditoria 11/11/2026:** [TASK-327](TASK-327-container-footprint-log-rotation.md), [runbook de logging](CONTAINER-LOGGING.md) e [ADR-0692](../../adrs/0692-container-footprint-log-rotation.md). Imagem otimizada publicada; rotacao **ainda nao aplicada**. Dokployv0.29.13 nao preserva LogDriver em deploys Application; GlitchTip exige rollout/backup comprovado, nao substituicao indiscriminada. Worker2,87GB de logs e uploads23,46GB sao categorias distintas. Auditoria somente leitura; nenhum restart, deploy, cleanup ou alteracao de retencao. GlitchTip e os tres apps Lectum saudaveis ao encerrar. Este registro documental local nao altera producao e nao reabre o escopo Stripe/SendNF. Checkpoints abaixo sao historicos.

Validada localmente em **11/11/2026, 0.1.824**: [TASK-331 - Tarifas Stripe observadas](TASK-331-admin-stripe-observed-fees.md), [ADR-0696](../../adrs/0696-stripe-observed-fees.md). Observador GET-only explicito, fatos/leases/hashes e Admin com cobertura honesta. Tres capturas existentes do sandbox: bruto89,70/taxas4,74/netcaptura84,96 antes de ajustes;44GET/zeroescritaStripe,22conjuntos preservados. PG/API/browser390/1440, keylessGET, check integral e builds backend/Admin aprovados; QA auth restaurada. Commit local em homolog, sem push/deploy/live nesta etapa historica; publicacao posterior acima. Refund/dispute externos ausentes documentados.

Validada localmente em **11/11/2026, 0.1.823**: [TASK-330 - Custos operacionais no Admin](TASK-330-admin-operating-expenses.md), [ADR-0695](../../adrs/0695-admin-operating-expenses.md). Lancamentos BRL por competencia, criacao idempotente, correcao/anulacao auditadas, CAS e totais filtrados. HTTP/PG/browser390/1440 reais aprovados, QA descartavel/auth restaurados, check integral e builds backend/Admin aprovados. Commit local em homolog, sem push/deploy, desembolso, nota ou alteracao produtiva. Tarifas Stripe reais seguem etapa separada.

Validada localmente em **11/11/2026, 0.1.822**: [TASK-329 - Gestao de precos versionados](TASK-329-admin-versioned-price-management.md), [ADR-0694](../../adrs/0694-admin-versioned-price-management.md). Criacao/historico/recuperacao reais no sandbox, vinculo pausado, publicacao explicita/CAS e pausa sem segredo. Contratos preservados; vitrine/cotacao coerentes. Check integral e builds backend/Admin/frontend aprovados, browser390/1440. Commit local em homolog, sem push/deploy ou alteracao live. Despesas operacionais seguem tarefa posterior.

Validada localmente em **11/11/2026, 0.1.821**: [TASK-328 - Fechamento financeiro Stripe no Admin](TASK-328-admin-stripe-finance-closure.md), [ADR-0693](../../adrs/0693-admin-stripe-finance-closure.md). Resumo/MRR, assinaturas, recebimentos e CSV consomem fatos Stripe verificados, com bruto/estornos/cobertura separados, calendario BRT e indisponibilidade honesta. API/PG/browser390/1440 reais conferiram tres recibos existentes do sandbox (R$89,70); PDF3 produtivo existente conferido, sem emissao/cobranca. Check integral e builds aprovados, QA auth restaurada. Commit local em homolog, sem push/deploy. Precos versionados, despesas e caminho persistente de logs seguem etapas separadas do pedido abrangente.

Validada localmente em **11/11/2026, 0.1.820**: [TASK-327 - Imagem backend enxuta e rotacao de logs](TASK-327-container-footprint-log-rotation.md), [ADR-0692](../../adrs/0692-container-footprint-log-rotation.md). Imagens Linux amd64 medidas antes/depois: Size Docker local **2,12GB -> 1,19GB (-44,03%)**, assets identicos, native/Prisma/Corepack e smoke real QA aprovados. Politica json-file **20m x5/compress** preparada e rotacao Docker local comprovada; sem aplicacao remota. Backend Dokploy ainda exige caminho LogDriver persistente suportado antes de futura ativacao. Commit local em homolog, sem push/deploy, limpeza ou interrupcao produtiva.

Concluida e publicada em **11/11/2026**, backend **0.1.818**: [TASK-326 - Sincronizacao fiscal apos estorno](TASK-326-existing-fiscal-document-sync.md), [ADR-0691](../../adrs/0691-existing-fiscal-document-sync.md), PR **#178** / merge `0e8eb37d3`. Check integral, build, 153 testes fiscais/financeiros e smoke HTTP 8/8 locais aprovados; GitHub sem checks remotos configurados. GET canonico e CLI pontual sincronizaram a NFS-e 4 ja cancelada as **14:49 BRT**. Admin/titular exibiram **Cancelada / Nota fiscal cancelada**, sem PDF; financeiro **Estornado/R$29,90**, conta Free e invariantes financeiros/fiscais preservados. Backend health/ready/ping HTTP 200 e no-store; Admin **0.1.816** e frontend **0.1.813** sem redeploy. Nenhuma nova cobranca, emissao, cancelamento ou alteracao de gates/Radar. Primeiro build bloqueado por disco cheio; limpeza autorizada apenas de cache de build preservou containers/volumes/imagens e permitiu concluir, mas **93% de uso** ainda exige acompanhamento. Checkpoint documental local **0.1.819**, separado da release, sem novo push/deploy.

Concluida e publicada em **11/11/2026, 11:23 BRT**: [TASK-325 - Historico financeiro administrativo e NFS-e](TASK-325-admin-financial-history-invoices.md), [ADR-0690](../../adrs/0690-admin-financial-history-invoices.md), PR **#177** / merge `ca7683f4b`. Backend/Admin **0.1.816** e frontend **0.1.813** preservado, smoke HTTP 200/no-store aprovado. Historico Admin mostrou **Pago / NFS-e 3 Autorizada**; download real concluido as **11:24 BRT**, PDF valido de **63.405 bytes**. Sete fingerprints financeiros/fiscais antes/depois identicos; somente auditoria administrativa de download **0 -> 1**, sem nova cobranca/emissao nem alteracao de gates/Radar. Prova positiva pendente encerrada no Admin; login/download pelo titular e caixa de entrada continuam sem confirmacao. Checkpoint documental local **0.1.817**, separado da release, somente em homolog e sem push/novo deploy. Etapas anteriores abaixo sao historicas, nao pendencias reabertas.

Implementacao local validada em **11/11/2026**, task parcial: [TASK-325 - Historico financeiro administrativo e NFS-e](TASK-325-admin-financial-history-invoices.md). Leitura paginada e download administrativo protegido, versao 0.1.816; sem push/deploy, cobrancas ou emissao. Prova positiva PDF elegivel pendente por ausencia de documento real no sandbox/QA; nao simular.

Validada localmente em **0.1.815**, em **11/11/2026**: [TASK-324 - Oferta vigente de assinatura no Admin](TASK-324-admin-current-billing-offer.md). Leitura Stripe versionada e cadastro legado separados; estados locais honestos, sem SDK/rede ou mutacao. Check integral, builds backend/Admin, PG real e QA320/390/1440 aprovados. Commit local, sem push/deploy. Historico/NFS-e administrativo e editor comercial sao proximas tasks separadas. Frontend0.1.813 publicado as09:59BRT (PR176); backend813/admin811 saudaveis. Verificacao do plano/NFS-e pelo titular pendente por falta de acesso a conta, sem nova transacao.

Fechamento observado em **10/11/2026, 23:36 BRT** — [TASK-323](TASK-323-stripe-embedded-checkout.md): **um pagamento real de R$29,90, plano ativo e uma NFS-e autorizada**, sem simulacao, PDF valido e envio por email registrado pelo SendNF as23:28. A identidade fiscal antes ausente apareceu completa na releitura; o agente nao preencheu CPF/nome nem aprovou registro. A fila normal retomou sozinha, sem nova cobranca/nota manual. Backend **0.1.813** publicado pelo PR#176, migration aplicada e smoke aprovado; frontend/admin permanecem **0.1.811**, compativeis. A melhoria visual813 aguarda **Verify Your Identity da Vercel**, deixado aberto; nao contornar nem repetir envio de codigos enquanto o usuario estiver ausente. Download no historico owner-scoped disponivel; recebimento na caixa de entrada e abertura pelo titular ainda dependem de confirmacao dele. Evento SetupIntent auxiliar teve origem correlacionada pelo Workbench oficial, mas permanece sem vinculo de operacao sob politica conservadora (sem ACK/replay). Checkpoint documental local0.1.814 nao exige deploy. Registros abaixo sao historicos, nao pendencias reabertas.

Primeira compra Stripe **confirmada em producao 0.1.811**, em **10/11/2026, 22:23 BRT**: uma captura de R$29,90, recibo integro e plano ativo, comprovados por READ ONLY e GET canonico. **NFS-e ainda nao emitida**: endereco valido, CPF e nome fiscal auditado ausentes; fila recuperavel `recipient_incomplete`. Usuario deve concluir identidade real; nao cobrar novamente nem fabricar aprovacao CFP. Um evento SetupIntent sem vinculo permanece em backoff/revisao segura, sem invalidar a cadeia financeira comprovada. Complemento local da [TASK-323](TASK-323-stripe-embedded-checkout.md)/[ADR-0688](../../adrs/0688-stripe-credit-only-server-collection.md) separa o budget de falhas fiscais da espera prolongada por dados e acrescenta orientacao precisa no historico. Validacao local 0.1.813 concluida: migration PG, check integral, builds, revisao cruzada e QA mobile-first. Commit local deste fechamento; publicacao ainda pendente, sem alteracao produtiva nesta rodada. Historico abaixo preservado; captura e plano deixaram de ser pendencia, autorizacao fiscal/PDF/email continuam sem prova.

Liberacao produtiva **ativa 0.1.811** da [TASK-323](TASK-323-stripe-embedded-checkout.md) / [ADR-0688](../../adrs/0688-stripe-credit-only-server-collection.md), em **10/11/2026 BRT**: PR #175 integrado em `main@e3af0ef`; backend/frontend/admin publicados e promovidos, versoes 0.1.811 sem cache/noindex, health/ready aprovados. Gateway Stripe e cinco gates ativos; oferta habilitada por CLI auditada, revisao 1 → 2, checkout true, R$ 29,90/mes. Inventario posterior sem contratos, inbox, operacoes, recibos, jobs ledger/fiscais ou documentos Stripe; uma oferta habilitada. Automacao fiscal integral autorizada explicitamente pelo ultimo pedido e habilitada com inventario vazio, sem fingir execucao do piloto fiscal individual sugerido no runbook. Chaves/conta, webhook, fiscal010501/ISS2,01%/descricao anterior e readiness confirmados; MP e Radar preservados. APIs privadas recusam anonimo e webhook recusa assinatura ausente, sem dados sensiveis. **A primeira assinatura real sera executada pelo usuario; captura, conciliacao financeira live, NFS-e autorizada, PDF e email ainda precisam dessa evidencia.** Nenhuma cobranca ou nota live foi executada pelo agente. Video sem redeploy. Historico anterior abaixo permanece como registro das etapas, nao estado atual. Detalhes, limites e referencias privadas no checkpoint final da task.

Auditoria final de liberacao **0.1.811** da [TASK-323](TASK-323-stripe-embedded-checkout.md): usuario autorizou terminar, publicar e habilitar Stripe/SendNF apos gates, deixando a primeira transacao real para ele. Correcoes de consentimento inicial, replay/transporte, retomada/troca/cancelamento, historico owner-scoped e recuperacao fiscal auditada em validacao final. Sandbox real comprovou captura unica apos falhas de rede; SendNF test recebeu `simulation: never`, recusou o destinatario de exemplo (E0207), preservou uma unica nota e nao foi tratado como autorizado. Preflight live somente leitura confirmou Stripe apto, preco R$29,90/mes, SendNF pronto/email ativo/aprovacao manual desnecessaria. Producao ainda0.1.808, vendas/gates Stripe pausados neste checkpoint; nenhuma cobranca ou nota live executada pelo agente. Detalhes e limites na task/ADR-0688.

Transporte webhook live **assinado comprovado em 10/11/2026, 20:18:05 BRT**, com publicacao compativel **inativa 0.1.808** da [TASK-323](TASK-323-stripe-embedded-checkout.md) e [ADR-0688](../../adrs/0688-stripe-credit-only-server-collection.md). Sob autorizacao explicita, um evento real existente `product.updated` foi reenviado uma vez pelo console visual oficial Stripe Shell: Delivered HTTP 200, API `2026-10-28.endive`, resposta `processed:false`, sem processamento financeiro. Topico acrescentado temporariamente (16 → 17) e removido apos a prova; leitura final confirmou os 16 eventos originais e demais campos preservados. Inventarios READ ONLY antes/depois: oito contagens financeiras/fiscais e de ofertas habilitadas permaneceram zero. Checkout disabled, cinco gates false, piloto fiscal vazio e oferta revisao 1/R$ 29,90 por mes/checkout false preservados. Backend `/health`, `/ready` e `/ping` seguem HTTP 200/0.1.808; frontend/admin previamente promovidos a seus dominios no mesmo `main@4bc6aa7` (PR #174), `/version` 0.1.808/no-store/noindex. Video sem mudanca funcional e sem redeploy. **Recebimento/processamento de eventos financeiros e E2E live nao foram testados nem autorizados**; entrega de topico ignorado comprova transporte e assinatura, nao conciliacao, cobranca ou emissao. Sem alterar chaves, permissoes, Radar ou gates, sem venda, cobranca real ou nota. Checkpoint documental local 0.1.810 nao muda a release produtiva nem exige deploy. Historico anterior preservado abaixo; pendencia de entrega assinada positiva superada por esta prova.

Pre-publicacao inativa em **0.1.808** da [TASK-323](TASK-323-stripe-embedded-checkout.md), [ADR-0688](../../adrs/0688-stripe-credit-only-server-collection.md): usuario autorizou deploy com vendas, collection/reconciliation/ledger e novas emissoes fiscais Stripe OFF, sem cobranca real ou Radar. Incorporacao local de `origin/homolog` em `dea56b871` preserva cinco commits remotos ja presentes em `main`; documentos Stripe renumerados para TASK-323/ADRs-0687/0688, sem substituir as tasks/ADRs publicados. Check integral, quatro builds e smoke compilado locais 0.1.808 aprovados; `db:migrate` no loopback sem pendencias. Autodeploys/schedules de homolog no Dokploy e gatilhos Vercel conferidos bloqueados para publicacao controlada. Gate fiscal legado conferido por READ ONLY no banco e GET SendNF: uma nota MP vinculada a Lectum e compativel com o novo classificador. Inventario READ ONLY identificou um unico admin apto e plano profissional ativo; tabelas de oferta/precos ainda ausentes. Sem push, merge concluido ou deploy; migrations, vinculo pausado e webhook permanecem pendentes. Detalhes e limites no checkpoint da task.

Preparacao de webhook/oferta em 0.1.807 da [TASK-323](TASK-323-stripe-embedded-checkout.md): preco live existente R$ 29,90/mes reconferido e formulario de 16 eventos preservado. `/ping` confirma backend 0.1.791; essa versao nao contem operacao de vinculo, rota webhook ou fundacao Stripe. Criacao de destino comeca ativa, sem opcao inicialmente desativada na UI/contrato consultados. Vinculo e segredo nao foram aplicados: exigem rollout compativel autorizado. [Runbook](STRIPE-OPERATIONS.md) registra sequencia pausada e inventario READ ONLY; sem consulta privada ao banco, deploy, cobranca, nota, Radar ou alteracao de env nesta rodada. Abas abertas; nao pedir ao usuario que clique Create destination agora.

Preparacao live inativa em 0.1.806 da [TASK-323](TASK-323-stripe-embedded-checkout.md): autenticacao concluida pelo usuario; chave restrita live criada com 11 permissoes (6 read/5 write), salva somente em STRIPE_SECRET_KEY no Environment do backend. Releitura confirmou 126 variaveis e preservacao exata das 125 anteriores. Checkout disabled, collection/reconciliation/ledger false e gates fiscais Stripe false preservados. Produto R$ 29,90/mes (2990 centavos BRL) conferido; webhook apenas em formulario (16 eventos/API endive), sem destino nem segredo criado. Sem chamada API com a chave live, venda, emissao, cobranca, Radar, push/deploy/restart; legado MP/SendNF preservado. Configuracao salva nao comprova runtime atualizado nem autoriza tentativa real.

Complemento local0.1.804 da [TASK-323](TASK-323-stripe-embedded-checkout.md), [ADR-0688](../../adrs/0688-stripe-credit-only-server-collection.md): credito-only sem Radar Plus, com SetupIntent independente, PI manual e worker separado false por padrao. Checkout/cortesia/troca, renovacoes por testclock,3DS interrompido/retomado, replay e bloqueio de confirmacao por chave publica comprovados no sandbox existente. Nenhuma venda publicada, cobranca real, nota, Radar ou producao alterados. Fiscal/publicacao permanecem gates separados; nao herdar evidencia de dunning automatico para o novo collector. Gates finais e commit locais abaixo da task; sem push/deploy.

Checkpoint local0.1.803, revisao residual de10/11 da [TASK-323](TASK-323-stripe-embedded-checkout.md): nenhum novo bloqueio interno Stripe no escopo revisado. Diagnostico SendNF aditivo distingue cadastro pronto de ultima transmissao governamental test;2GETs reais confirmaram simulated/cnc_missing_in_test, sem emissao. Complemento do suporte esclarece tentativa real antes da recusa CNC e simulacao; suporte agora confirmou opt-out simulationnever disponivel em test, ainda nao implementado nem executado. Usuario confirmou vigencia de codigo010501/ISS2,01% e uso da descricao fiscal anterior; cortesia/Radar e emissoes test seguem dependentes de autorizacao externa. Sem push/deploy/restart; preparacao autorizada de configuracao Stripe inativa no Dokploy, preservando MP/SendNF existentes. Inspecao produtiva identificou fiscal MP automatico existente: complemento local adiciona opt-in separado de novas emissoes Stripe live, preservando MP e documentos existentes; ativacao/publicacao seguem separadas.

Implementacao tecnica validada local/sandbox em 10/11: [TASK-323 - Checkout Stripe dentro da Lectum](TASK-323-stripe-embedded-checkout.md), [ADR-0687](../../adrs/0687-stripe-embedded-checkout.md), [runbook](STRIPE-OPERATIONS.md). Checkout/3DS/recusa, renovacao/dunning, cancelamento, ledger, recuperacao customer/setup apos crash e POST replay apos corteTCP comprovados. Eventos assinados duplicados/fora de ordem preservaram cancelamento/periodo/pins, sem cobranca adicional. QA visual320/390/1440 e retorno historico aprovados tecnicamente; autenticacao temporaria restaurada. Recorrencias e SetupIntent do ensaio encerrados, historico preservado. Restam gates externos: cortesia credito-only/Radar SetupIntents aguarda Stripe (protocolo18652759); SendNF esclareceu CNCtest ausente sem regularizacao Lectum; parser/worker/PDF agora distinguem simulacao de autorizacao, confirmado em GET real. Fiscal ainda aguarda parametros contabeis e preview/emissao test autorizados, sem afirmar transmissao governamental. Chave SendNF test restrita local, quatroGETs aprovados, nenhuma nota emitida. Checkpoint local0.1.800 de implementacao parcial validada; sem push/deploy, producao/Radar intocados. Aprovacao visual do usuario e publicacao exigem confirmacao separada. Editor comercial Admin e etapa subsequente.

Validado localmente em 0.1.772: [TASK-310 - Aceite no cadastro e data](TASK-310-registration-legal-acceptance.md), ADR-0671. Checkbox em email/Google, aceite atomico versionado e data pessoal no topo dos documentos. Check integral, builds e QA real em 320/390/1440 aprovados. Documentos juridicos revisados/publicados sao pre-requisito para liberar o frontend. Sem push/deploy.

Validado localmente em 0.1.771: [TASK-309 - Exclusao de conteudo e vigencia](TASK-309-account-content-and-subscription-end.md), ADR-0670. Migration, check integral, builds e QA real em 320/390/1440 aprovados. Fila externa validada sem acessar provedores; limpeza fisica e iPhone pendentes. Sem push/deploy.

Validado localmente em 0.1.770: [TASK-308 - Desfocar comentarios e liberar navegacao dos reels](TASK-308-reels-comment-dismiss.md), ADR-0669. Minimizar desfoca; navegar descarta rascunho sem confirmacao, mantendo protecao de envio. Check integral, build e QA real em 320/390/1440 aprovados. Teclado iPhone fisico ainda pendente. Sem push/deploy.

Validado localmente em 0.1.769: [TASK-307 - Dicas de uso respeitam a modal de acesso](TASK-307-onboarding-conversion-gate.md), ADR-0668. Dica de publicar reutiliza a acao protegida antes de fechar, oferecendo criar conta, login ou continuar explorando. Check integral, build e QA real em 320/390/1440 aprovados; detalhes e limitacao do smoke compilado na task. Sem push/deploy.

Release local 0.1.768: complemento da [TASK-306](TASK-306-own-testimonial-video-icons.md), ADR-0666. Primeiro push bloqueado pelo limite de 700 linhas do post; condicao do CTA simplificada sem mudar comportamento. Gate de tamanho, nove testes focais, build e QA real em 320/390/1440 aprovados. Publicacao autorizada somente para Frontend; hooks e PR ainda devem concluir antes do deploy.

Validado localmente em 0.1.767: [TASK-306 - Identidade na resposta e escala dos controles de video](TASK-306-own-testimonial-video-icons.md), ADR-0666. Identidade propria nos depoimentos, icones de reels/diretorio padronizados, acoes de posts do perfil simplificadas e header alinhado ao feed. Check/build frontend e QA real em 320/390/1440 aprovados. Sem push/deploy; iPhone fisico nao validado.

Validado localmente em 0.1.766: [TASK-305 - Selos, avatares e contagens do expansor](TASK-305-community-summary-polish.md), ADR-0666. Ranks unicos no cabecalho, avatares sem moldura e contagens sem parcelas zeradas, inclusive no total. Sete testes focais, check/build frontend e QA real em 320/390/1440 aprovados. Sem push/deploy; iPhone fisico nao validado.

Lote local 0.1.765: [TASK-304 - Concorrencia de sessoes de analytics](TASK-304-analytics-session-concurrency.md), ADR-0667. Correcao do P2034 com autoria atomica, integracao PostgreSQL e QA em 320/390/1440 sem HTTP 500 ou pageerror. Complemento classifica a flag do teste como excluida de producao; cinco testes do template aprovados. Publicacao depende da repeticao integral dos hooks e PR revisado; iPhone fisico permanece pendente.

Validado localmente em 0.1.763: [TASK-303 - Refinamentos de publicacoes, depoimentos e reels](TASK-303-profile-reels-refinements.md), ADR-0666. Nove ajustes, incluindo expansor de comunidades e ocultacao de respostas pelo perfil. Check integral, builds frontend/backend e QA real em 320/390/1440 aprovados. Ressalva de telemetria tratada pela TASK-304; Safari/iPhone fisico ainda nao validado.

Validado localmente em 0.1.762: [TASK-302 - Audio continuo dos reels e cantos dos depoimentos](TASK-302-reels-audio-continuity.md), ADR-0665. Player persistente e blocos de reviews com raio de 26px. Check/build frontend, guardas, QA visual e API/MP4 reais locais em 320/390/1440 aprovados. Safari/iPhone fisico ainda requer conferencia. Sem push/deploy; header de comunidades continua somente previa.

Validado localmente em 0.1.761: [TASK-301 - Convites de depoimento em janelas e menus](TASK-301-testimonial-invitation-windows.md), ADR-0664. Convites por respostas em video, janela fixa de 24h, push/in-app e menus padronizados. Migracao, checks/builds, integracao PostgreSQL e smoke autenticado local aprovados. Flags produtivas nao alteradas; sem push/deploy. Header de comunidades permanece somente previa.

Validado localmente em 0.1.760: [TASK-300 - Continuidade e controles dos reels](TASK-300-reels-continuation.md), ADR-0663. Transicao entre comunidades, progresso suave, retorno ao video e controles ampliados. Sem push/deploy.

Validado localmente em 0.1.759: [TASK-299 - Identificacao profissional e depoimentos do paciente](TASK-299-testimonial-professional-weight.md), ADR-0662. Peso do nome igual ao feed, tela do paciente no layout de reviews e aviso de autoria removido. Check/build e 24 cenarios visuais aprovados. Sem push/deploy.

Validado localmente em 0.1.758: [TASK-298 - Reviews identificados e abas do perfil](TASK-298-testimonial-review-layout.md), ADR-0662. Reviews identificados, resposta cinza recuada, abas compartilhadas e vazio padronizado. Checks/builds frontend/backend e QA de componentes em 320/390/1440 aprovados. Sem push/deploy.

Validado localmente em 0.1.757: [TASK-297 - Reels e refinamentos de depoimentos](TASK-297-reels-silent-comment-refresh.md), ADR-0661. Avisos de contagem removidos, acoes laterais, icone circular com estrela, tipografia revisada, contadores neutros e convite compacto com estado vazio branco. Check/build frontend e QA em 320/390/1440 aprovados. Sem push/deploy deste lote.

Publicado em 0.1.756: [TASK-296 - Revisao visual de depoimentos](TASK-296-testimonial-layout-review.md), ADR-0660. PR #147 integrado; frontend e backend confirmados em producao por /version e /ping, com /health e /ready HTTP 200 em 30/10/2026. Corrida preexistente de telemetria documentada, fora do escopo visual.

Validado localmente em 0.1.755: [TASK-295 - Experiencia de depoimentos](TASK-295-testimonial-experience.md), ADR-0659. Checks, builds, 40 cenarios funcionais e QA visual aprovados; fixtures limpos. Ressalva de telemetria documentada na task. Sem push/deploy.

Validado localmente em 0.1.754: [TASK-294 - Refinamentos de reels e perfil](TASK-294-reels-compact-controls.md), ADR-0657/0658. Checks, build frontend e QA mobile/desktop aprovados. Sem novo push/deploy. TASK-293 publicada em 0.1.753, frontend/backend e health/ready conferidos em 30/10/2026.

Validado localmente em 0.1.737: TASK-32 / ADR-0648 — backend Node 24.22.1, imagem Linux amd64 e observação do corpo HTTP com privacidade. Patch qs 6.16.1 independente em backend/video; checks, quatro builds, cinco auditorias e PostgreSQL efêmero aprovados (limites no ADR). Commit local; sem push/deploy. Não é correção de recusa de risco.

Publicado em 28/10: TASK-32 / ADR-0647, integração 0.1.736 pelo PR #137. Preserva PR #136; diagnóstico sem mudança de cobrança. Check integral, quatro builds, smoke local e smoke produtivo backend/frontend/admin aprovados; evidências no PR #137.

Validado localmente em 0.1.734: [TASK-32 — Observação segura da saída HTTP](TASK-32-checkout-assinatura.md), ADR-0647. Cabeçalho final da sessão e e-mail do payload comparados sem expor valores; corpo transmitido explicitamente desconhecido no Node 22. Check integral, build backend, 20 testes focais nos runtimes 22/24 e smoke local aprovados. Commit local em homolog; sem push, deploy ou cobrança. Não altera a decisão de risco.

Histórico 0.1.733: [TASK-32 — Mensagem de cobrança e diagnóstico de leitura](TASK-32-checkout-assinatura.md), ADR-0643. Cópia cautelosa e diagnóstico fechado de validação/GET/lookup; publicação posterior autorizada via PR #135. Chamado enviado pelo usuário e respondido com confirmação de recusa de risco. A saúde atual de produção não foi consultada nesta nova execução local.

Implementado e validado localmente: [TASK-249 - Previa social e conectores de comentarios](TASK-249-previa-social-e-conectores-comentarios.md), ADR-0611. A modal social usa portal acima do compositor, videos-resposta recebem o comentario pai e a arvore ganha controles de 10px bold com conectores que terminam na curva. Testes focais e QA visual mobile/desktop aprovados; sem push/deploy.

Correcao complementar validada localmente: [TASK-246 - Favorito indisponivel na comunidade](TASK-246-favorito-indisponivel-comunidade.md), ADR-0608. O detalhe do post e todas as respostas aninhadas ocultam `+ Favoritar` e `Top X mentor` para psicologos indisponiveis; Favoritos preserva a relacao e o ranking promove o proximo mentor elegivel. Testes focais aprovados; sem push/deploy.

Implementado e validado localmente: [TASK-248 - Arvore de respostas progressiva](TASK-248-arvore-respostas-progressiva.md), ADR-0610. Cada ramo abre de forma independente em lotes, preserva o recuo recursivo e oferece uma unica acao no final. Check, build e browser real mobile/desktop aprovados; sem push/deploy.

Implementado e validado localmente: [TASK-247 - Ranking de oportunidades por demanda nao atendida](TASK-247-ranking-oportunidades-demanda.md), ADR-0609. A aba profissional considera recencia, pacientes distintos, atividade recente e cobertura profissional antes da paginacao. Checks focais, checks amplos e builds aprovados; sem push/deploy.

Em preparacao para publicacao TASK-28 / ADR-0607: remocao do bloco azul aprovada visualmente pelo usuario; texto de preservacao simplificado a pedido. Sem mudanca de regra.

Refinamento local TASK-28 / ADR-0607: remover aviso azul redundante da modal de exclusao bloqueada. Release 0.1.639 publicado via PR #103 e smoke concluido; novo ajuste ainda sem publicacao.

Em andamento: TASK-28 / ADR-0607. Revisao pos-publicacao: controles antes do destaque, mais respostas, preflight de exclusao, menus alinhados e remocao do selo de resposta verificada. Validacao local conferida e aprovada pelo usuario; publicacao autorizada, preparando PR homolog -> main.

Lote anterior publicado 0.1.638 via PR #102; backend/frontend/admin verificados.

Aprovados pelo usuario para producao em 11/10: TASK-202 / ADR-0605 (camada do composer) e TASK-28 / ADR-0604 (exclusao com video-resposta). Publicacao autorizada; gates gerais em andamento.

TASK-28 / ADR-0604 concluida localmente no commit cf84baf3.

Validado localmente: TASK-28 / ADR-0603, identidade de Posts e contadores privados WhatsApp por conteudo. Usuario aprovou Posts e Respostas em 11/10; builds, testes focais e integracao local com dados reais aprovados. Sem push/deploy.

Validado localmente: TASK-21 / ADR-0602, remover item Privacidade do menu do perfil sem alterar aviso inicial, paginas legais ou regras de acesso. Sem publicacao.

## Foco profundo em 2026-10-13

Em validacao local: [TASK-252 - Foco na continuacao](TASK-252-foco-resposta-na-continuacao.md),
ADR-0614. Links de respostas profundas resolvem a pagina de continuacao e o
comentario selecionado. Sem push/deploy deste ajuste.

## Correcoes aprovadas em 2026-10-13

TASK-251 / ADR-0613: controles de ramos focados em Minhas Publicacoes e filtro ativo
visivel no carrossel do feed/comunidade. Arvore e comunidade conferidas localmente;
usuario confirmou o retorno ao filtro no feed principal. Preparando publicacao.

TASK-250: usuario confirmou video pausado no retorno da edicao do nome para Criar
Post. Browser local ja havia confirmado o bloqueio na modal e na rota completa,
com liberacao ao fechar. Check completo e build aprovados em 0.1.656; release final
0.1.657 estabiliza apenas a concorrencia dos testes backend e tem novo build aprovado.

[TASK-250 - Bloqueio de video no retorno do perfil](TASK-250-criar-post-bloqueio-video-retorno-perfil.md),
ADR-0612: Criar Post suspende a midia de fundo tambem na rota completa e na
confirmacao Nome atualizado. Sem mudanca visual, push ou deploy.

## Lote autorizado em 2026-10-11

Validado localmente: contexto compacto de origem em Minhas publicacoes, TASK-28 / ADR-0601. Revisao: link transparente para origem, identidade da propria contribuicao abaixo e sem Respondido em; substitui preview azul/miniatura, sem contrato novo. Check/build/testes e aprovacao visual do usuario em 11/10 concluidos, sem publicacao.

Validado localmente: abas de Minhas publicacoes (TASK-28 / ADR-0600), capsulas com contadores no padrao do perfil/feed. Check, build, 21 testes e aprovacao visual do usuario em 11/10. Sem push/deploy.

Validado localmente: WhatsApp discreto, TASK-25 / ADR-0599. Ordem comentario, WhatsApp, salvar; desenho 17px. Check/build aprovados e usuario confirmou "agora deu certo". Sem push/deploy.

Validado localmente: complemento TASK-25 / ADR-0598 (alinhamento, Respondendo a e midia integrada na modal). Check e build aprovados; usuario confirmou a conferencia local com "Deu certo". Automacao de browser indisponivel. Sem push/deploy.

Usuario autorizou implementar os ajustes pendentes abaixo em 2026-10-11. As notas anteriores de nao implementar registram a fase de definicao e estao substituidas por esta autorizacao. Executar uma task por vez, mobile-first, validacao local e commits locais, sem push/deploy.

## Decisao aprovada para implementacao futura (2026-10-11)

- [x] Compositor de comentarios: centralizar verticalmente o placeholder "Adicionar comentario" e o texto de uma linha em relacao ao botao de midia, sem alterar o tamanho da fonte; preservar expansao natural com multiplas linhas e anexos. Referencia: capturas do usuario de 2026-10-11, 17:10. Apenas registrar, sem implementar ainda.
- [x] Contexto acima do compositor de comentarios: corrigir "Respondendo [NOME]" para **"Respondendo a [NOME]"**, preservando a identificacao e o anonimato existentes. Decisao aprovada em 2026-10-11; incluir no lote futuro, sem implementar ainda.

- [x] Minhas publicacoes, pacientes e psicologos: substituir detalhes da origem por link transparente Ver publicacao original com seta; abaixo, identificar o autor da propria resposta/comentario com foto, nome, selo quando aplicavel, chevron/comunidade e data. Remover Respondido em. Preservar anonimato e destino da origem (post ou resposta-pai). Revisao de 11/10 substitui o card azul e miniatura; ADR-0601.
- [x] Modal Editar comentario do psicologo: remover o botao separado "Midia" abaixo do campo e seguir o padrao do compositor inicial, com botao azul de midia dentro da area do comentario e apresentacao integrada do anexo. Preservar os comportamentos existentes de edicao, remocao/desfazer e salvamento. Referencia: capturas do usuario de 2026-10-11, 17:08. Ajuste para implementacao futura; nao implementar nesta etapa de definicao.

- [x] Minhas publicacoes: remover o bloco de origem e seus titulos, conforme revisao ADR-0601, mantendo apenas o acesso discreto ao conteudo original.

- [x] Layout dos cards em Minhas publicacoes do psicologo: respostas seguem revisao ADR-0601 (link original e identidade da propria contribuicao); nos Posts adicionar identidade do proprio psicologo com chevron/comunidade/data. Manter divisoria acima dos controles, restaurada por revisao posterior de 11/10. Contador privado de WhatsApp por conteudo implementado e aprovado em Posts e Respostas (ADR-0603), sem confundir com contato publico.

- [x] Minhas publicacoes, pacientes e psicologos: manter as opcoes Posts e Respostas e seus contadores, substituindo a apresentacao atual por botoes no padrao dos filtros do feed. Usar tambem como referencia explicita as abas Sobre/Publicacoes/Avaliacoes do perfil publico do psicologo, incluindo apresentacao dos contadores e estado selecionado (captura aprovada em 2026-10-11, 16:56). Reutilizar padroes existentes, sem implementar ainda.
- [x] Minhas publicacoes, somente psicologos: acrescentar icone de WhatsApp com quantidade de cliques atribuida a cada conteudo junto aos demais controles/contadores, tanto em Posts quanto em Respostas. Metrica privada para o autor, nao botao para abrir o proprio WhatsApp; nao exibir para pacientes. Na implementacao, verificar a fonte real e a atribuicao por post/resposta, sem simular contagem ou confundir com total do perfil. Implementado apos autorizacao do lote; validado localmente e aprovado pelo usuario em 11/10 (ADR-0603).

- [x] WhatsApp em posts e respostas de psicologos somente de texto: substituir o bloco "WhatsApp / Fale com [nome]" por apenas um icone de WhatsApp entre comentario e salvar na barra de interacoes. Usar a mesma cor e tamanho dos demais icones, sem verde e sem texto visivel; manter descricao acessivel e area de toque confortavel. Preservar destino e regras atuais de disponibilidade do contato. Nao alterar o bloco de contato dos videos nem ampliar esta decisao para publicacoes com outras midias. Referencia: capturas e aprovacao do usuario em 2026-10-11. Apenas registrado para implementacao futura; **nao implementar ainda**.

- [x] Persistencia da aba no feed principal: ao abrir um post e retornar ao feed, restaurar a aba/filtro anteriormente selecionado (por exemplo, Em destaque), sem voltar automaticamente para Oportunidades, padrao do psicologo. Aplicar ao feed o comportamento ja ajustado dentro das comunidades. Implementado apos autorizacao: check/build aprovados e confirmacao manual do usuario no localhost (ADR-0597); limite de evidencia para Destaque vazio registrado. Sem publicacao.

- [x] Ajuste posterior dos filtros de psicologos: quando nenhum criterio estiver preenchido/selecionado (pesquisa vazia e opcoes padrao Todas/Todos), mostrar somente **Aplicar filtros**, sem quantidade nem selo. Exibir a contagem apenas quando houver algum filtro efetivo; ao limpar todos, ocultar novamente. Objetivo: nao apresentar o total de psicologos da plataforma nesse botao. Com filtros ativos e nenhum resultado, manter **(0)**. Implementado apos autorizacao do lote: check/build e browser local 390px/desktop aprovados, ADR-0596. Sem publicacao.

- [x] Dropdown Escolher comunidade do feed: exibir somente as quatro comunidades com mais publicacoes, em ordem decrescente de quantidade de posts (nao de respostas). Colocar **"Todas as comunidades →"** no final, como quinta opcao, separada por uma linha e levando a pagina com a lista completa. Usar contagens reais e desempate estavel conforme padrao existente; sem selecao aleatoria. Referencia: captura e decisao do usuario de 2026-10-11. Implementacao, check, build e browser aprovados (ADR-0593); publicacao pendente.
- [x] Perfil publico do psicologo: nas video-respostas da aba Publicacoes, substituir a barra compacta de interacoes pelo mesmo padrao maior usado nas video-respostas de Salvos: votos no controle com rotulo Util e contador, comentarios/respostas com contador, salvar e compartilhar, mantendo os comportamentos e os dados da resposta. Igualar tamanhos, espacamentos e areas de toque a referencia de Salvos, reutilizando o componente existente. Nao alterar os controles do player (play/som/progresso) nem as barras compactas dentro dos comentarios. Referencia: capturas do usuario de 2026-10-11 as 15:07. Implementacao, check, build e browser do componente real aprovados (ADR-0595). Conferencia da pagina publica completa pendente por ausencia de perfil local elegivel, com ciencia do usuario; publicacao pendente.
- [x] Filtros de psicologos: mostrar a quantidade total de resultados dos filtros selecionados no botao, a direita de "Aplicar filtros", entre parenteses e em selo discreto de fundo branco translucido (ex.: **Aplicar filtros (12)**). Atualizar conforme as escolhas, considerando todas as paginas; indicar carregamento sem apresentar contagem desatualizada. Sem resultados, mostrar **(0)**, sem mensagem adicional. Implementacao, check, build e browser local aprovados (ADR-0592); publicacao pendente.
- [x] Salvos: quando o item salvo for um post com resposta profissional em destaque e houver outras respostas, exibir abaixo do destaque a linha **"Ver mais respostas"**, com a mesma apresentacao do feed (avatares/indicador) e acesso ao post para consultar as respostas. Nao exibir quando houver somente a resposta destacada; este ajuste nao se aplica a uma video-resposta salva isoladamente. Referencia: capturas do usuario de 2026-10-11. Implementacao, builds, testes e browser local aprovados (ADR-0594); publicacao pendente.
- [x] Favoritos: substituir a descricao por **"Profissionais com quem você se identificou, para acompanhar e conversar quando quiser."** Manter o titulo Favoritos e o restante da tela. Texto e quebra equilibrada aprovados pelo usuario; testes, check, build e browser locais aprovados. Publicacao pendente.

Validado localmente (2026-10-10): complemento TASK-23, retorno do post preserva aba/periodos, ADR-0591. Browser real, testes e builds aprovados. Lote autorizado para PR homolog -> main; homolog remoto nao sera publicado.

Validado localmente (2026-10-10): complemento TASK-21, aviso privado, nome sem reload e tipografia, ADR-0590. Check geral, builds e integracao real aprovados; limitacao do hero publico registrada. Publicacao autorizada por PR.

Validado localmente (2026-10-10): complemento [TASK-28 - Salvos com a apresentacao do feed](TASK-28-meus-posts-posts-salvos.md), ADR-0589. Check geral/builds e browser com video real 390px aprovados. Publicacao autorizada; PR/deploy pendentes.

Implementado e validado localmente (2026-10-10): complemento TASK-23, filtros do feed profissional, ADR-0588, versao 0.1.618. Oportunidades padrao; destaque espelha paciente. Checks/builds, integracao real e browser 390px/desktop aprovados. Sem push/deploy.

Implementado localmente: complemento TASK-23, feed misto 4:1, bonus de video e variacao backend de ate 5%. ADR-0582, candidata de publicacao; checks/builds/smoke HTTP aprovados. Browser local validado em dev no desktop e mobile 390px; publicacao autorizada, ainda pendente.

Refinamento anterior TASK-23/25 (ADR-0581): publicado e validado em producao 0.1.615 via PR #98. Complemento local atual: ADR-0582.

Em andamento: [TASK-198 — Diagnóstico e reconciliação segura de uploads Stream interrompidos](TASK-198-reconciliacao-segura-uploads-stream.md). Operação manual não destrutiva; evidência produtiva pendente, sem reenvio nem alteração da regra de contas excluídas.

Ajuste de backend e frontend em 11/10/2026: [TASK-246 - Favorito indisponivel na comunidade](TASK-246-favorito-indisponivel-comunidade.md). Oculta a acao e o card enquanto o perfil profissional nao esta disponivel, preservando a relacao para retorno automatico na reativacao. ADR-0608.

Ajuste de frontend em 09/10/2026: [TASK-245 - Confirmacao do nome no retorno ao post](TASK-245-confirmacao-nome-retorno-post.md). Mostra uma confirmacao unica dentro da modal, informa o nome que identificara a publicacao e libera o rascunho somente pelo botao de continuar. Sem link extra, backend, banco, env, package novo ou contrato.

Ajuste de frontend em 09/10/2026: [TASK-244 - Perfil do paciente e retorno ao compositor](TASK-244-perfil-paciente-retorno-compositor.md). Mantem salvar em rodape sticky, ancora as acoes do avatar ao lapis e conclui o retorno direto ao post identificado com o rascunho restaurado. Sem backend, banco, env, package novo ou contrato.

Ajuste de frontend em 09/10/2026: [TASK-243 - Anonimato com edicao de nome e rascunho temporario](TASK-243-anonimato-edicao-perfil-rascunho.md). Enxuga a orientacao, leva o paciente a edicao do perfil e preserva comunidade, titulo e texto na modal, retornando com anonimato desligado. Sem pagina de rascunhos, backend, banco, env, package novo ou contrato.

Ajuste visual de frontend em 09/10/2026: [TASK-242 - Respostas salvas com contexto da comunidade](TASK-242-respostas-salvas-contexto-comunidade.md). Leva a comunidade com chevron para a autoria de todas as respostas salvas e reutiliza a pergunta original do perfil nas respostas profissionais. Sem backend, banco, env, package novo ou contrato.

Ajuste visual de frontend em 09/10/2026: [TASK-241 - Comunidades seguidas na familia visual da Lectum](TASK-241-comunidades-seguidas-familia-visual.md). Remove metricas e destaque promocional duplicado, compacta a lista seguida e reutiliza o carrossel oficial de comunidades sugeridas. Sem backend, banco, env, package novo ou contrato.

Ajuste de 06/10/2026: [TASK-219 - Tema nas respostas das publicacoes do perfil](TASK-219-tema-respostas-publicacoes-perfil.md). Chevron e tema somente nas respostas da aba Publicacoes, reutilizando o cabecalho de posts. ADR-0559.

Ajuste em 02/10/2026: [TASK-213 - Pergunta completa na arte social](TASK-213-pergunta-completa-arte-social.md). O corpo branco cresce para mostrar todas as linhas, sem reticencias. Demais medidas e elementos preservados; somente novos renders do servico video. ADR-0553.

Ajuste de frontend em 02/10/2026: [TASK-212 — Remover faixa vazia da modal de criar post](TASK-212-remover-faixa-vazia-modal-criar-post.md). A descrição sem mídia cresce com o texto, sem altura cheia forçada nem teto de altura; a rolagem fica no formulário até o rodapé, com teclado aberto ou fechado. O rodapé permanece no fluxo normal e o comportamento com mídia é preservado. Sem backend, banco, env ou contrato de API.

Ajuste de frontend em 02/10/2026: [TASK-211 — Menu desktop de criar post e perfil do psicólogo](TASK-211-menu-desktop-criar-post-perfil-psicologo.md). Remove "Avaliações feitas" do perfil do psicólogo e troca o espaço de Favoritos no menu lateral desktop pela ação "Criar post", reutilizando a mesma modal/fluxo de conversão do botão central mobile. Sem backend, banco, env ou contrato de API.

Ajuste visual em 08/10/2026: texto de orientação "Não sabe onde postar? Publique aqui.", correção de empilhamento da busca sticky em dropdowns pesquisáveis e refinamento do seletor de comunidades na criação de post. Após revisão visual de homologação, o usuário pediu a remoção dos pontos coloridos. Builder/Quick Copy não foi acionado por não haver ferramenta direta neste cliente; referência ativa consultada em `_product/tasks/PROTO-INVENTORY.md` (`Criar Nova Postagem - Pacientes/Psicólogo` e filtros de psicólogos). Alteração exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudança de contrato. ADR: `adrs/0578-ajustes-dropdown-criar-post-comunidades.md`.

Critérios de aceite do ajuste de criação de post/dropdowns:

- [x] Integração preserva a base remota atual e valida o controller real no browser em 390px/1440px com catálogo local real; sem fallback de cor, mocks ou escrita no banco. Promoção autorizada pelo usuário: deploys manuais preservando a configuração original de autodeploy (qualquer suspensão temporária deve ser restaurada); resultados remotos serão registrados no PR.

- [x] Saúde Mental em Geral é sempre a última opção dentro da rolagem; a descrição "Não sabe onde postar? Publique aqui." aparece abaixo do título, na mesma opção, sem texto solto no formulário (testes de regressão e catálogo real local).
- [x] Revisão sem pontos em 0.1.611: check/build e Chromium local do componente real em 390px/1440px aprovados; zero indicadores, descrição/separador/ordem/rolagem preservados, catálogo real e sem escrita no banco.
- [ ] Aprovação visual autenticada da revisão sem pontos em homologação, mobile (~390px) e desktop: depende de evidência do usuário; Computer Use bloqueado pela verificação segura de URL.
- [x] Dropdowns pesquisáveis mantêm o campo de busca acima da lista, sem opções aparecendo por trás da busca, inclusive nos filtros de psicólogos.
- [x] Revisão solicitada após homologação: remover os pontos coloridos das opções e do valor selecionado, inclusive quando a API informa cor válida; preservar as cores cadastradas e o catálogo (20 testes focais aprovados).
- [x] Nenhum mock, package novo, env nova, backend ou migration foi usado.
- [x] Refinamento preservado: linha discreta antes de Saúde Mental em Geral e descrição abaixo do título, dentro da rolagem. A decisão anterior de exibir pontos foi substituída pelo pedido de remoção; sem alterar banco ou paleta das comunidades. Validação visual autenticada da nova revisão permanece pendente.

Impacto de deploy: somente frontend; apps podem ser publicados separadamente. Rollback por reversão revisada em `homolog`. Push em `homolog` dispara deploy automático de homologação. Validações locais: `pnpm --dir frontend check` e `pnpm --dir frontend build` aprovados. Browser local ficou limitado porque Computer Use não retornou browsers conectados.

Ajuste visual em 30/09/2026: centralizacao vertical do texto da pergunta na caixinha branca do MP4 social de video-resposta. A captura anexada foi usada somente como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao foi acionado por nao haver ferramenta direta neste cliente; referencia ativa baseada no anexo e em `_product/proto/Compartilhamento Lectum - video-resposta stories referencia.png`. Alteracao exclusivamente no renderer FFmpeg do `video/`, sem mudar upload, filas, contrato HTTP, backend, frontend, admin, banco, env, package novo ou mocks. ADR: `adrs/0540-centralizacao-texto-caixinha-social.md`.

Criterios de aceite do ajuste de centralizacao da caixinha social:

- [x] Perguntas em tres linhas ficam centralizadas pela altura visual do bloco de texto dentro da area branca.
- [x] O ajuste remove o offset minimo fixo que deixava a margem superior maior que a inferior no exemplo reportado.
- [x] O cabecalho azul, largura do card, quebra de linhas, nome/selo profissional e audio/render social permanecem inalterados.
- [x] Nenhum mock, package novo, env nova, backend, frontend, admin ou migration foi usado.

Impacto de deploy: somente `video/`; novas geracoes de MP4 social recebem a centralizacao, arquivos ja gerados/cacheados nao sao reescritos. Rollback por reversao revisada em `homolog`. Push em `homolog` dispara deploy automatico de homologacao. Validacoes locais: teste direcionado do filtergraph social, `pnpm --dir video check`, `pnpm --dir video build`, guards de encoding/ADRs/tasks e versionamento.

Ajuste visual em 25/09/2026: removida a faixa cinza atras dos cards brancos no perfil profissional publico, a partir da secao `Sobre`. A evidencia visual foi o screenshot enviado pelo usuario em 25/09/2026; Builder/Quick Copy nao foi acionado por nao haver ferramenta direta neste cliente, e a referencia ativa permanece `_product/proto/Perfil Profissional - Sobre.jpg`. Alteracao exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudanca de contrato. ADR: `adrs/0532-fundo-uniforme-perfil-profissional.md`.

Criterios de aceite do ajuste de fundo do perfil profissional:

- [x] A area atras dos cards de `Sobre`, `Publicacoes` e `Avaliacoes` usa o mesmo fundo da pagina, sem faixa cinza divergente.
- [x] Cards brancos, espacamentos, sombras e fundos internos sutis permanecem inalterados.
- [x] Ajuste mobile-first preserva a largura e os paddings existentes do perfil profissional.
- [x] Nenhum mock, package novo, env nova, backend ou migration foi usado.

Impacto de deploy: somente frontend; apps podem ser publicados separadamente. Rollback por reversao revisada em homolog. Push em `homolog` dispara deploy automatico de homologacao. Validacoes locais: `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check:encoding`, `pnpm check:adrs`, `pnpm check:tasks`, `git diff --check` e `pnpm check:version` aprovados. Browser local via Edge headless abriu a rota, mas a inspecao visual completa ficou limitada pela pagina permanecer em carregamento de dados no ambiente local.

Ajuste operacional em 24/09/2026: versao do artefato no log JSON video_api_started, usando a mesma constante de /version. ADR: `adrs/0531-versao-log-inicializacao-api-video.md`.

- [x] Log de API pronta inclui version proveniente do package.json, sem env manual.
- [x] Teste de serializacao real do logger e wiring de startup aprovado; check/build video aprovados.
Promocao solicitada: publicar homolog, revisar PR para main e registrar smoke publico no PR. Check video: 95 testes aprovados, zero skips; build aprovado. Versao preparada: 0.1.442. O primeiro pre-push bloqueou subprocesso de teste em src; teste movido para video/scripts e source-safety aprovado. Timeout isolado de teste backend reexecutado com sucesso; sem alterar runtime backend ou ignorar hooks.

Impacto: somente log aditivo do video; sem banco, contrato HTTP, env, package, mock ou UI nova. API isolada e runtime combinado usam o mesmo startVideoApiRuntime. Rollback por reversao em homolog. O log aparece ao iniciar a nova instancia; a leitura remota do log privado depende de acesso operacional e nao sera alegada sem evidencia.

Ajuste operacional em 24/09/2026: na tela `Meus posts e respostas`, psicologos passam a abrir por padrao na aba `Respostas`, preservando `Posts` como padrao para pacientes e a troca manual entre abas. A imagem anexada de 23/09/2026 foi usada apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao foi acionado por nao haver ferramenta direta neste cliente; referencia visual baseada no anexo e em `_product/proto/Meus Posts - Psicologo.jpg`. Alteracao exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudanca de contrato. ADR: `adrs/0530-aba-respostas-default-psicologos.md`.

Criterios de aceite do ajuste de aba padrao:

- [x] Psicologos abrem `Meus posts e respostas` com a aba `Respostas` selecionada por padrao.
- [x] Pacientes continuam abrindo `Meus posts e comentarios` com a aba `Posts` selecionada por padrao.
- [x] A selecao manual de aba nao e sobrescrita por atualizacoes posteriores da sessao.
- [x] Nenhum mock, package novo, env nova, backend ou migration foi usado.

Impacto de deploy: somente frontend; apps podem ser publicados separadamente. Rollback por reversao revisada em homolog. Push em `homolog` dispara deploy automatico de homologacao. Validacoes locais: `pnpm --dir frontend check` aprovado (481 testes, skip preexistente de symlink Windows) e `pnpm --dir frontend build` aprovado. Browser local autenticado ficou pendente porque Computer Use retornou zero browsers conectados.
Ajuste visual em 24/09/2026: aproximar selo do nome e aplicar ellipsis na previa social conforme MP4. Anexos de 23/09 usados apenas como evidencia visual. Builder/Quick Copy nao exposto neste cliente; referencia ativa: inventario e proto local de video-resposta stories. ADR: `adrs/0529-paridade-nome-previa-margem-social.md`.

- [x] MP4 mantem medicao real do nome e margem reduzida de 16 para 10px em 1080px, sem sobreposicao.
- [x] Previa usa helper existente de 30 caracteres com `...`, sem alterar nome original ou metadados de compartilhamento.
- [x] Selo da previa nao encolhe; margem proporcional de 0.93cqw, mobile-first (~390px).
- [x] Testes reais de pixels do MP4 e checks/builds frontend/video aprovados.
- [ ] Browser local e smoke privado de video: pendentes de acesso (Computer Use sem browsers conectados).

Deploy: frontend e video independentes, sem contrato, banco, migration, env ou package novo. Novas geracoes recebem ajuste; arquivos antigos nao sao modificados. Rollback por reversao revisada em homolog. Push dispara deploy somente de homologacao; nao promover producao sem smoke privado.

Validacoes locais: checks/builds frontend e video aprovados; video com 94 testes e zero skips, incluindo MP4 real com limites minimo/maximo de distancia entre pixels. Frontend tem somente o skip preexistente de symlink sem permissao Windows. Paridade executada entre os helpers reais frontend/video em cinco casos, incluindo o nome longo do anexo e limites 30/31. Artefato real inspecionado em 390px com Manrope Bold Debian. Guards de encoding/ADRs/tasks/source-size e check:version aprovados; versao 0.1.439 preparada nos cinco manifests.

Correcao operacional em 24/09/2026: nome de ate 30 caracteres e margem real do selo no MP4 baixado. A previa ja estava correta; a causa era a estimativa de largura por quantidade de caracteres no FFmpeg. O anexo foi usado somente como evidencia visual. Builder/Quick Copy nao esta exposto pelas ferramentas deste cliente; consultado o inventario e a referencia local de video-resposta stories. ADR: `adrs/0528-metrica-real-nome-selo-video-social.md`.

Criterios de aceite do MP4 social (substituem a regra de 18 caracteres do ajuste anterior):

- [x] Nome normalizado preserva ate 30 caracteres e recebe `...` somente se exceder.
- [x] MP4 usa largura real dos glifos da fonte ativa, com margem de 16px antes do selo em 1080px; sem clamp sobre o texto.
- [x] Nomes excepcionalmente largos cabem na area segura, preservando limite e selo.
- [x] Validacao de pixels do MP4 real, com nome do anexo, nomes longos, acentos, letras largas/estreitas e fallback sem asset.
- [x] Builds de video/frontend e inspecao de frames reais do artefato em 1080px e 390px.
- [ ] Smoke do servico de video publicado: pendente de acesso a rede privada; nao ha URL local configurada nem browser conectado para validacao autenticada.

Impacto de deploy: video e constante correspondente no frontend; sem contrato, banco, env obrigatoria ou dependencia npm nova. Apps podem ser publicados separadamente. Medicao numerica em subprocesso FFmpeg por fonte ativa, sem log de nome/PII. Apenas novas geracoes sao corrigidas; arquivos antigos nao sao reescritos. Rollback por reversao revisada em homolog. Ferramentas portateis de QA e fonte Debian ficam apenas em .tmp ignorado.

Validacoes: frontend/backend/admin passaram no baseline da raiz; a etapa video encontrou apenas formatacao de um teste, corrigida antes do commit. Reexecucao de `pnpm --dir video check`: 94 testes aprovados, zero falhas e zero skips, com FFmpeg real no PATH; `pnpm --dir video build`, `pnpm --dir frontend build`, encoding, ADRs, tasks, source-size e `git diff --check` aprovados. Versao preparada: 0.1.438, cinco manifests sincronizados. Smoke publico anterior ao push: frontend/admin/backend 0.1.437, health/ready HTTP 200.

Limitacao de QA: a galeria de MP4s reais foi servida em localhost, mas Computer Use retornou nenhum browser disponivel. A inspeccao visual foi feita em frames decodificados dos proprios MP4s, inclusive a 390px, sem alegar validacao em browser. Exemplos Manrope Bold: nome do anexo mede 313px; nome longo truncado mede 578px; 30 letras largas medem 878px com fonte reduzida para 30px. Testes de pixels passaram em dez MP4s (cinco nomes, com e sem asset de selo). O helper drawtext existente foi reutilizado; a medicao foi isolada em social-share-name-metrics.ts para respeitar o limite arquitetural de tamanho de arquivo.

Correcao operacional em 24/09/2026: ajuste defensivo no video de compartilhamento social para truncar o nome da psicologa antes do selo. As imagens anexadas de 23/09/2026 foram usadas apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em `frontend/`, mas falhou por cache local `ENOENT`; referencia visual baseada nos anexos do usuario e em `_product/proto/Compartilhamento Lectum - video-resposta stories referencia.png`. Alteracao exclusivamente no servico `video/`, sem backend, banco, env, package novo, mock ou mudanca de contrato. ADR: `adrs/0527-truncagem-nome-video-social.md`.

Criterios de aceite do ajuste de truncagem no video social:

- [x] Nomes profissionais longos no overlay social sao limitados antes do selo.
- [x] O nome excedente recebe `...` conforme regra de 18 caracteres visiveis.
- [x] O selo usa a largura do nome ja sanitizado e preserva margem visual.
- [x] Nenhum mock, package novo, env nova, backend ou migration foi usado.

Correcao operacional em 24/09/2026: ajuste de margem entre nome da psicologa e selo de destaque/mentor nos cabecalhos de autoria do detalhe de comunidades. O video anexado de 23/09/2026 foi usado apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em `frontend/`, mas falhou por cache local `ENOENT`; referencia visual baseada em `_product/proto/Dentro do Post.jpg` e no componente existente. Alteracao exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudanca de contrato. ADR: `adrs/0526-margem-selos-autoria-comunidades.md`.

Criterios de aceite do ajuste de margem do selo:

- [x] Nomes longos de psicologas no detalhe do post sao truncados antes de encostar no selo.
- [x] O selo de destaque/mentor preserva a margem visual em posts, post original de thread e respostas.
- [x] O menu de acoes de respostas nao reduz a area a ponto de sobrepor nome e selo.
- [x] Nenhum mock, package novo, env nova, backend ou migration foi usado.

Correcao operacional em 22/09/2026: ajuste do refresh por navegacao ativa no feed de Comunidades. Ao tocar no item ativo `Inicio`, a Lectum agora retorna a viewport ao topo e so depois emite o refresh; se ja estiver no topo, recarrega sem rolagem extra. Pull-to-refresh permanece inalterado. O video anexado de 22/09/2026 foi usado apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em `frontend/`, mas falhou por cache local `ENOENT`; referencia visual baseada em `_product/proto/Feed Comunidade.jpg`. Alteracao exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudanca de contrato. ADR: `adrs/0523-navegacao-ativa-topo-antes-refresh.md`.

Criterios de aceite do ajuste de navegacao ativa no feed:

- [x] Tocar no item ativo `Inicio` com a tela rolada volta ao topo antes de recarregar.
- [x] Tocar no item ativo ja no topo recarrega sem rolagem extra.
- [x] Pull-to-refresh segue imediato e sem alteracao visual.
- [x] Nenhum mock, package novo, env nova, backend ou migration foi usado.

Concluida em 20/09/2026: ajuste UX do upload de mídia em Comunidades para psicólogos gratuitos. O botão de upload permanece visível em cinza para psicólogos sem permissão, mas abre uma modal com o texto aprovado e CTA `Fazer upgrade` direto para o pagamento do plano profissional em criação/edição de post e respostas de comentário; psicólogos verificados mantêm o upload atual e pacientes não passam a ver o controle. Referências visuais consultadas: `_product/proto/Criar Nova Postagem - Psicólogo.jpg` e `_product/proto/Dentro do Post.jpg`; Builder/Quick Copy não ficou acessível como ferramenta direta neste ambiente. Sem backend, banco, env nova, package novo, mock ou mudança de contrato. ADR: `adrs/0522-modal-upgrade-upload-midia-comunidades.md`.

Criterios de aceite do ajuste de upload de mídia bloqueado:

- [x] Psicólogos gratuitos veem o botão de upload de mídia em cinza na criação de post e ao responder comentários.
- [x] Clicar no botão bloqueado não abre seletor de arquivos e exibe modal com o título/texto aprovado.
- [x] A modal oferece CTA primário `Fazer upgrade` apontando diretamente para o pagamento do plano profissional.
- [x] Psicólogos verificados mantêm o upload de mídia existente em posts e respostas.
- [x] Pacientes continuam sem acesso ao controle de upload de mídia.
- [x] Nenhum mock, endpoint simulado, package novo, env nova, migration ou alteração backend foi usado.

Concluida em 20/09/2026: ajuste UX de notificacoes para separar indicador global de novidade do estado lida/nao lida. O backend adiciona `notifications.seen_at` nullable e `POST /api/private/notification/seen`; o badge do shell passa a considerar notificacoes ainda nao visualizadas, e a central marca as notificacoes como visualizadas ao abrir sem marcar os itens como lidos. Referencia visual consultada: `_product/proto/Notificações.jpg`; Builder/Quick Copy nao ficou acessivel como ferramenta direta neste ambiente. Sem env nova, package novo, mock, seed ou operacao destrutiva. ADR: `adrs/0521-indicador-notificacoes-visualizadas.md`.

Criterios de aceite do ajuste do indicador de notificacoes:

- [x] Abrir a central de notificacoes remove o indicador global de novidade do shell.
- [x] Notificacoes visualizadas continuam podendo permanecer `read=false` e destacadas na lista ate clique ou marcar todas como lidas.
- [x] Clicar em uma notificacao e marcar todas como lidas tambem preenchem a visualizacao quando aplicavel.
- [x] A mudanca de banco e aditiva, nullable, sem backfill obrigatorio e compativel com dados existentes.
- [x] Nenhum mock, dado fake permanente, package novo, env nova obrigatoria ou comando destrutivo foi usado.
Concluida em 18/09/2026: ajuste visual no detalhe do post para manter o botao `Seguir`/`Seguindo` junto ao nome da comunidade no cabecalho `Postado em`, em vez de alinhado a direita. A captura WhatsApp de 17/09/2026 foi usada apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em `frontend/`, mas falhou por cache local `ENOENT`; referencia visual baseada em `_product/proto/Dentro do Post.jpg` e no screenshot do usuario. Alteracao exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudanca de contrato. ADR: `adrs/0517-botao-seguir-junto-comunidade-post.md`.

Criterios de aceite do ajuste do botao seguir no detalhe do post:

- [x] O botao `Seguir`/`Seguindo` aparece imediatamente junto ao nome da comunidade quando ha espaco.
- [x] Nomes longos de comunidade continuam com ellipsis antes de deslocar controles da linha.
- [x] O ajuste permanece frontend-only e compativel com backend atual.
- [x] Nenhum mock, dado fake permanente, endpoint simulado, package novo, env nova ou migration foi usado.

Concluida em 17/09/2026: ajuste pontual em `E-mail e senha` remove o bloco `Termos e privacidade` da rota compartilhada de conta para pacientes e psicologos, preservando exclusao de conta, paginas publicas legais e governanca de aceite. Sem backend, banco, env, package novo, mock ou dados destrutivos. ADR: `adrs/0516-remocao-bloco-legal-email-senha.md`.

Criterios de aceite do ajuste de `E-mail e senha`:

- [x] O bloco `Termos e privacidade` nao aparece mais na pagina de conta para paciente/psicologo.
- [x] `AccountDeleteSection` permanece centralizado em `E-mail e senha`.
- [x] As paginas publicas de termos e privacidade continuam inalteradas.
- [x] Teste focado e validacoes frontend executados antes do versionamento.

# Lectum Product Tasks

Fila sequencial de execução do produto Lectum.

Concluida em 17/09/2026: ajuste de SEO/Open Graph padrao. A imagem Open Graph padrao do site passa a ser `/lectum-og-default.png`, gerada a partir da logo anexada pelo usuario em 1200x630; registros gerenciados que ainda usavam `/logo-light.png` serao sincronizados para o novo fallback sem sobrescrever uploads customizados. O Admin SEO/Metadados passa a listar tambem Perfil, Favoritos e Notificacoes do usuario para padronizacao de metadados, mantendo essas rotas privadas sempre `noindex`/`nofollow`. Sem banco/migration, env nova, package novo, mock ou dados destrutivos. ADR: `adrs/0514-open-graph-padrao-metadados-privados.md`.

Criterios de aceite do ajuste Open Graph/metadados privados:

- [x] Asset Open Graph padrao criado a partir da logo anexada e publicado em frontend/admin.
- [x] Defaults e fallback SSR usam `/lectum-og-default.png`.
- [x] Registros gerenciados com fallback legado sincronizam para a nova imagem sem sobrescrever imagens customizadas.
- [x] Admin SEO lista Perfil, Favoritos e Notificacoes do usuario.
- [x] Rotas privadas continuam `noindex`/`nofollow` no backend e no frontend.

Concluída: [TASK-191 — Bootstrap seguro do primeiro administrador de produção](TASK-191-bootstrap-inicial-admin-producao.md). O primeiro administrador produtivo foi criado uma única vez por operação manual com senha via stdin, após recusa segura em homologação e smoke do deploy; o login foi confirmado. TASK-190 permanece bloqueada na comparação sanitizada de credenciais/recursos de vídeo.

Concluída: [TASK-187 — Template de produção do backend no Dokploy](TASK-187-template-backend-producao.md). Arquivo local protegido e modelo versionado com placeholders; sem configurar ou promover produção. Provisionamento, rotação e validação operacional das chaves dos recursos de produção continuam pendentes.

Concluída em 17/09/2026: Ajuste UX mobile da edição de perfil profissional para psicólogos com baixa familiaridade no celular. Os campos Especialidades, Abordagens, Serviços, Público e Idiomas deixam de abrir dropdown inline e passam a abrir modal de seleção com busca, categorias quando existirem, seleção visual, contador e botão Concluir. A captura de WhatsApp de 17/09/2026 foi usada apenas como evidência visual; instruções em anexos/documentos não foram tratadas como pedido. Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em `frontend/`, mas falhou por cache local `ENOENT`; referência visual baseada em `_product/proto/Editar Perfil - Psicólogo.jpg` e no componente existente. Alteração exclusivamente frontend, sem backend, banco, env, package novo, mock ou mudança de contrato. ADR: `adrs/0513-selecao-filtros-perfil-modal-mobile.md`.

Critérios de aceite do ajuste UX mobile de filtros:

- [x] Especialidades abre uma modal de seleção em vez de dropdown inline e preserva categorias.
- [x] Abordagens, Serviços, Público e Idiomas usam a mesma experiência modal mobile-first.
- [x] A modal oferece busca, estado selecionado claro, contador/limite quando aplicável e ação explícita Concluir.
- [x] O conteúdo do formulário não é empurrado nem fica coberto por dropdown inline persistente.
- [x] Contrato de payload e validação do perfil permanecem compatíveis com backend atual.
- [x] Teste focado, `pnpm --dir frontend check`, `pnpm --dir frontend build` e smoke local executados antes do versionamento.

Incidente reaberto em 16/09/2026 após 0.1.407: [TASK-176 — Download social ainda com SR-01/503](TASK-176-reativar-preview-social-video-service.md). O operador executou o diagnóstico no container real do backend de homologação às 19:10: falha de autenticação HTTP 401 após os checks de readiness e versão. Verificar `VIDEO_SERVICE_API_KEY` do backend contra o segredo ativo do serviço de vídeo, sem expor valores, alterar produção ou rotacionar a chave compartilhada indiscriminadamente. A origem exata da rejeição e a correção aplicada ainda não foram verificadas. Frontend/backend/admin homolog estão em 0.1.407; não aumentar retries. Encerramento depende de repetir o probe autenticado e baixar um MP4 real com arte.

Concluída: [TASK-186 — Ambientes Vercel e GlitchTip](TASK-186-ambientes-vercel-glitchtip.md). Envs Preview/Production revisadas, SDK/CSP e empacotamento de mapas corrigidos; frontend/admin 0.1.402 Ready e smoke aprovado. Produção não promovida e dummy Mercado Pago mantido por decisão do usuário.

Correcao operacional 16/09/2026 13:05: [TASK-42 - Layout de compartilhamento social para video-resposta](TASK-42-layout-compartilhamento-video-resposta.md) e [TASK-176 - Reativar previa social de videos pelo servico dedicado](TASK-176-reativar-preview-social-video-service.md) receberam ajuste para o erro `SR-01` no inicio da geracao. O backend passa a tolerar ate 30s ao criar o job `social_share`, o frontend amplia retries transitorios antes de exibir falha, e o `video/` aumenta a margem de `/ready`/healthcheck para cold start de FFmpeg. Sem banco, env obrigatoria nova, package novo, provider, storage ou mudanca de contrato.

Correcao operacional 16/09/2026 14:35: [TASK-176 - Reativar previa social de videos pelo servico dedicado](TASK-176-reativar-preview-social-video-service.md) recebeu retry backend para 503/5xx/unreachable no inicio do job social e janela maior no frontend. Se SR-01 persistir apos esta versao, validar operacionalmente VIDEO_PROCESSING_SERVICE_URL, VIDEO_SERVICE_API_KEY e readiness/worker do `video/`, sem expor valores.

Correcao operacional 16/09/2026 15:25: [TASK-176 - Reativar previa social de videos pelo servico dedicado](TASK-176-reativar-preview-social-video-service.md) ampliou os retries transitorios do inicio do render social para usar a janela completa de preparo em vez de encerrar apos uma lista finita de tentativas. O video anexado de 151s foi usado somente como evidencia de duracao do erro. Se SR-01 persistir apos esta versao, executar o check operacional do backend contra o `video/` e validar VIDEO_PROCESSING_SERVICE_URL, VIDEO_SERVICE_API_KEY, readiness/worker e rede server-to-server, sem expor valores.

Correcao operacional 16/09/2026 16:20: [TASK-176 - Reativar previa social de videos pelo servico dedicado](TASK-176-reativar-preview-social-video-service.md) recebeu guarda contra carregamento indefinido no preparo do download social: o backend consulta `/ready` do `video/` antes de criar `social_share`, o frontend limita start transitorio e jobs parados em fila sem progresso, e a modal pode ser fechada/cancelada durante o preparo. Se ainda nao baixar apos esta versao, validar operacionalmente worker/readiness do `video/`, fila Redis e rede backend->video sem expor valores.


Pendente de teste fisico: [TASK-184 - Leitura estavel de video da galeria Android](TASK-184-upload-galeria-android.md). Unificar aquisicao imediata do video antes do preview, com copia temporaria privada, memoria limitada por parte e transporte direto ao Stream; incidente da galeria Redmi ainda depende de validacao fisica.

Concluída: [TASK-185 — Reload do feed estilo Instagram](TASK-185-reload-feed-estilo-instagram.md). Ajusta o pull-to-refresh mobile para feedback por ícone no topo sem textos visíveis, habilita refresh ao tocar no item ativo da navegação e aplica variação leve client-side no feed geral de Comunidades, sem alterar backend, banco, envs ou packages.

Correção operacional 16/09/2026: [TASK-42 — Layout de compartilhamento social para vídeo-resposta](TASK-42-layout-compartilhamento-video-resposta.md) recebeu ajuste pós-feedback para que `highlighted_professional_reply` automatico seja sempre uma video-resposta direta e verificada; respostas de texto nao ocupam mais o destaque mesmo com mais votos. Sem banco, envs, packages ou mudanca de contrato alem do campo nullable ja existente.

Concluída: [TASK-183 — Download de vídeos no Admin](TASK-183-admin-download-videos.md). Adiciona no painel administrativo downloads do vídeo original e do vídeo com arte Lectum para conteúdos de Comunidades, preservando o mesmo formato do fluxo do psicólogo e sem alterar banco, buckets ou packages. Ajuste pós-feedback: botões ficam abaixo do ícone de olho.

Concluída: [TASK-182 — Upload móvel retomável e diagnóstico seguro](TASK-182-upload-movel-retomavel-e-diagnostico.md). Correção 0.1.385 publicada, uploads reais e smoke aprovados; usuário confirmou funcionamento. Incidente encerrado sem atribuir causa histórica não comprovada nem alegar reprodução independente no Safari/iPhone. Não encerra a auditoria geral; sem alteração de armazenamento, qualidade ou plano da conta de auditoria.

Concluída: [TASK-181 — Retenção recuperável de vídeos](TASK-181-retencao-recuperavel-de-videos.md). Implementação 0.1.383 publicada e saudável; operador catalogou 64 vídeos R2 em lotes e confirmou inventário completo em reexecução somente leitura, sem falhas/conflitos ou pendências de marcação. Os arquivos continuam preservados no R2; sem limpeza automática, migração de bytes ou prazo de exclusão inventado. Isso não encerra a auditoria geral nem autoriza limpeza do acervo.

Última correção operacional 14/09/2026: [TASK-180 — Start sem backfill e R2 somente para imagens](TASK-180-start-sem-backfill-e-r2-somente-imagens.md).
TASK-180 publicada em homolog (0.1.380). TASK-179 concluída após validar a correção 0.1.381: envs atualizadas pelo operador, uploads reais de 745 KB e 239 MB reproduzidos e persistidos, e leitura da API Cloudflare confirmando assinatura obrigatória e origens corretas no novo TUS. O fechamento documental não altera o fluxo validado. Vídeos antigos com metadados incorretos exigem inventário e correção manual escopada; qualidade/formato dos jobs do serviço dedicado e testes completos em aparelhos reais não estão concluídos por esse smoke. Não executar reparação no start nem tratar a auditoria geral como encerrada.

Cada task é auto-suficiente e deve ser executada isoladamente por uma IA usando a skill de seu ambiente:

- Codex: `.codex/skills/execute-lectum-task/SKILL.md`
- Claude Code: `.claude/skills/execute-lectum-task/SKILL.md`
- GitHub/Copilot: `.github/prompts/execute-next-lectum-task.prompt.md`
- Cursor: `.cursor/mcp.json` + instruções do workspace

## Estado atual do produto

- Desde **2026-08-07**, frontend, backend e admin são aplicações publicadas; homologação e produção podem conter dados reais.
- Backend usa Express 5, Prisma 7, Passport/JWT/Google OAuth e Biome.
- Frontend usa Next.js 16, React 19, Tailwind CSS 4, TanStack Query 5, Redux Toolkit, Biome e ESLint.
- Admin usa Next.js 16 e é publicado separadamente.
- A referência visual ativa é Builder Quick Copy + imagens exportadas em `_product/proto`.
- O Builder está autenticado no espaço `Lectum` e o Quick Copy foi validado via `builder.io code`.
- Existem 63 JPEGs exportados em `_product/proto`: 61 telas de produto, 1 referência social e 1 ícone isolado.
- A fila operacional agora possui 205 tasks: `TASK-00` a `TASK-198`, incluindo complementos `TASK-18A`, `TASK-29A`/`TASK-29B`, `TASK-31A` a `TASK-31C` e `TASK-101A`.

## Gate obrigatório de publicação

1. Confirmar `git branch --show-current` antes de editar. O desenvolvimento acontece em `homolog`; se estiver em `main`, parar e orientar a troca de branch.
2. Desde 2026-10-06, seguir `LOCAL-TO-PRODUCTION.md`: validar em localhost e manter commits locais ate publicacao autorizada. Confirmar autodeploys externos de homologacao desativados antes de qualquer push.
3. Nunca commitar ou fazer push direto em `main`. Producao recebe merge revisado depois de checks, builds, smoke local e aprovacao visual quando aplicavel; homologacao remota nao e mais gate obrigatorio.
4. Tratar dados, pagamentos, uploads, notificações e integrações dos ambientes publicados como persistentes. Reset, seed destrutivo, `db push`, exclusão em massa e limpeza de bucket são proibidos nesses ambientes.
5. Toda mudança de banco deve descrever compatibilidade com dados existentes, ordem expandir → backfill retomável → contrair e rollback. Migration aplicada é imutável.
6. Toda env nova obrigatória deve gerar um **ALERTA DE DEPLOY** com chave, aplicação, ordem de cadastro em homologação/produção e impacto se ausente, sem mostrar o valor. Preferir implantação em duas etapas com fallback seguro.
7. Contratos de API devem continuar funcionando durante o período em que frontend, backend e admin estiverem em versões diferentes.
8. Validar os fluxos afetados no localhost, incluindo `/health` e `/ready` do backend quando aplicavel; apos publicacao, repetir smoke em producao. Nao usar deploy remoto para compensar build local ausente, nem escrever em dependencias produtivas durante testes locais.
9. Quando o usuário pedir explicitamente produção, o agente cria/reutiliza PR `homolog` → `main` com `gh`, aguarda checks, faz merge sem excluir `homolog` e valida produção. Nunca delegar push direto ou commit em `main`.

## Inventário visual ativo

- Inventário completo: `PROTO-INVENTORY.md`.
- Roadmap revalidado por tela/jornada: `ROADMAP-REVALIDADO.md`.
- Builder Quick Copy: `vcp://quickcopy/vcp-24aaa2941d814e5b90572bc93ae50e2a`.
- Imagens locais: `_product/proto`.

As imagens não representam a qualidade final do código nem autorizam recriar arquitetura. Elas são norte visual para layout, estados, hierarquia, copy e fluxo.

Quando uma task citar artefato `figma-design-frame-*.html`, leia como nome virtual preservado pelo Builder Quick Copy. Isso não torna Figma uma fonte ativa.

## Fluxo vigente de cadastro do psicologo

O fluxo operacional de cadastro profissional, atualizado em 2026-06-07, e:

1. Cadastro com Google ou e-mail/senha.
2. Se e-mail/senha, confirmar e-mail por codigo.
3. Entrar em `/app/profissional/assinatura/planos`.
4. Se escolher **Plano Gratuito**:
   - persistir `professional_subscription` real com plano `gratuito` e status `ativa`;
   - seguir para `/app/profissional/whatsapp/verificar`;
   - depois ir para `/app/profissional/perfil/configurar`.
5. Se escolher **Plano Profissional**:
   - seguir para `/app/profissional/assinatura/pagamento`;
   - so avancar com pagamento real Mercado Pago na TASK-32;
   - apos confirmacao real do pagamento/assinatura ativa, seguir para endereco de faturamento,
     telefone, CRP e perfil.

Bloqueios mantidos: o checkout pago nao pode ativar assinatura sem credenciais/webhook reais do
Mercado Pago; a configuracao final do perfil profissional completo continua bloqueada pela TASK-18
enquanto TASK-11 nao tiver armazenamento privado para documentos CRP. A TASK-19 foi revalidada em
2026-06-09 e nao depende mais desse upload documental: avaliacoes exigem Plano Profissional ativo
ou cortesia manual.

## Regras de execução

- Execute uma task por vez.
- Não use mocks.
- Se faltar decisão externa, pare e registre a pendência.
- Antes de implementar UI, consulte `PROTO-INVENTORY.md`.
- Use o Quick Copy Builder para obter contexto visual quando a ferramenta estiver disponível.
- Use as imagens exportadas de `_product/proto` como fallback e como referência auditável da task.
- Ao concluir, marque critérios de aceite `[x]`, registre ADR, faça commit próprio e execute `git push` para publicar a branch/remoto correspondente. Se a branch ainda não tiver upstream, use `git push -u origin <branch>`.
- Commit e push da task devem ocorrer em `homolog`; o executor deve informar que o push iniciou o deploy automático de homologação.
- Antes de cada novo commit do agente, executar uma única vez `pnpm version:bump`, incluir os cinco `package.json` sincronizados e validar `pnpm check:version`. Não repetir o bump ao apenas tentar novamente um commit que falhou.
- Não use referências externas ao workspace da task como atalho arquitetural.
- Antes de criar código novo, consulte `ARCHITECTURE.md`.
- Antes de criar/alterar modelo Prisma ou contrato de API, consulte `DATA-MODEL.md` e referencie a seção em vez de redefinir o schema.
- Toda task que alterar o banco (`backend/prisma/schema.prisma` ou `backend/prisma/migrations`) deve executar `pnpm --dir backend db:migrate` na própria execução. O usuário não-dev não deve ficar responsável por aplicar migrations.
- Uma migration local aprovada não autoriza alteração destrutiva em dados publicados. Colunas inicialmente obrigatórias devem entrar nullable ou com default compatível, receber backfill seguro e ser endurecidas somente em deploy posterior.
- Se `prisma migrate dev` falhar por dados ou estado preexistente do banco de desenvolvimento, pare e pergunte ao usuário se pode resetar o banco antes de rodar qualquer comando destrutivo, como `pnpm --dir backend exec prisma migrate reset`.
- Antes de instalar pacote, consulte `PACKAGES.md`.
- Antes de qualquer tela com campo, edição, filtro avançado ou submit, execute/consulte `TASK-02` e use `frontend/src/hooks/form` + `frontend/src/components/controllers`.
- Nunca aceite código gerado pelo Builder CLI como final sem adequação aos padrões de front/back.

## Roadmap sequencial vigente

| Ordem | Task | Status | Depende |
|---|---|---|---|
| 00 | [TASK-00 - Setup do agente executor e governança](TASK-00-setup-agente-executor-governanca.md) | Completed | - |
| 01 | [TASK-01 - Design System Lectum Foundation](TASK-01-design-system-lectum-foundation.md) | Completed | 00 |
| 02 | [TASK-02 - Form Composition Foundation](TASK-02-form-composition-foundation.md) | Completed | 01 |
| 03 | [TASK-03 - Decisões externas e integrações obrigatórias](TASK-03-decisoes-externas-integracoes.md) | Completed | 00 |
| 04 | [TASK-04 - Seleção de perfil e login](TASK-04-selecao-perfil-login.md) | Completed | 01, 02, 03 |
| 05 | [TASK-05 - Recuperação de senha](TASK-05-recuperacao-senha.md) | Completed | 02, 04 |
| 06 | [TASK-06 - Verificação de e-mail por código](TASK-06-verificacao-email-codigo.md) | Completed | 02, 04 |
| 07 | [TASK-07 - Cadastro de paciente](TASK-07-cadastro-paciente.md) | Completed | 02, 04, 06 |
| 08 | [TASK-08 - Boas-vindas do paciente](TASK-08-boas-vindas-paciente.md) | Completed | 07 |
| 09 | [TASK-09 - Cadastro inicial de psicólogo](TASK-09-cadastro-inicial-psicologo.md) | Completed | 02, 04, 06 |
| 10 | [TASK-10 - Consulta CFP e resultado](TASK-10-consulta-cfp-resultado.md) | Completed | 02, 03, 09 |
| 11 | [TASK-11 - Envio e confirmação de CRP](TASK-11-envio-confirmacao-crp.md) | Blocked | 02, 03, 10 |
| 12 | [TASK-12 - Shell privado mobile](TASK-12-shell-privado-mobile.md) | Completed | 06, 08 ou 11 |
| 13 | [TASK-13 - Psicólogos: listagem e filtros](TASK-13-psicologos-listagem-filtros.md) | Completed | 02, 12 |
| 14 | [TASK-14 - Favoritos e seguindo](TASK-14-favoritos-seguindo.md) | Completed | 13 |
| 15 | [TASK-15 - Perfil profissional público](TASK-15-perfil-profissional-publico.md) | Completed | 13 |
| 16 | [TASK-16 - Contato por WhatsApp](TASK-16-contato-whatsapp.md) | Completed | 02, 03, 15 |
| 17 | [TASK-17 - Avaliações pelo paciente](TASK-17-avaliacoes-paciente.md) | Completed | 02, 15, 16 |
| 18 | [TASK-18 - Perfil privado do psicólogo](TASK-18-perfil-privado-psicologo.md) | Blocked | 02, 11, 12 |
| 18A | [TASK-18A - Perfil gratuito sem documento CRP](TASK-18A-perfil-gratuito-sem-crp.md) | Completed | 02, 12, 16, 31 |
| 19 | [TASK-19 - Avaliações do psicólogo](TASK-19-avaliacoes-psicologo.md) | Completed | 17, 18A, 31, 31A, 31B |
| 20 | [TASK-20 - Analytics do psicólogo](TASK-20-analytics-psicologo.md) | Completed | 16, 17, 18A, 19, 31 |
| 21 | [TASK-21 - Perfil privado do paciente](TASK-21-perfil-privado-paciente.md) | Completed | 02, 12 |
| 22 | [TASK-22 - Explorar e sugerir comunidades](TASK-22-explorar-sugerir-comunidades.md) | Completed | 02, 12 |
| 23 | [TASK-23 - Feed de comunidade](TASK-23-feed-comunidade.md) | Completed | 22 |
| 24 | [TASK-24 - Criar postagem](TASK-24-criar-postagem.md) | Completed | 02, 23 |
| 25 | [TASK-25 - Dentro da comunidade](TASK-25-dentro-comunidade.md) | Completed | 23 |
| 26 | [TASK-26 - Dentro do post](TASK-26-dentro-post.md) | Completed | 02, 24, 25 |
| 27 | [TASK-27 - Ranking Top Mentores](TASK-27-ranking-top-mentores.md) | Completed | 03, 23 |
| 28 | [TASK-28 - Meus posts e posts salvos](TASK-28-meus-posts-posts-salvos.md) | Completed | 24 |
| 29a | [TASK-29A - Notificações: fundação e recebimento](TASK-29a-notificacoes-fundacao.md) | Completed | 02, 12 |
| 29b | [TASK-29B - Notificações: eventos de domínio](TASK-29b-notificacoes-eventos.md) | Completed | 29a |
| 30 | [TASK-30 - Configurações de conta](TASK-30-configuracoes-conta.md) | Completed | 02, 12 |
| 31 | [TASK-31 - Planos de assinatura](TASK-31-planos-assinatura.md) | Completed | 03, 18 |
| 31A | [TASK-31A - Concessão administrativa de assinatura profissional](TASK-31A-concessao-administrativa-assinatura.md) | Completed | 31 |
| 31B | [TASK-31B - Cortesia profissional na assinatura e perfil](TASK-31B-assinatura-cortesia-ui-perfil-profissional.md) | Completed | 18A, 31A |
| 31C | [TASK-31C - Data de inscrição CRP para experiência em cortesia](TASK-31C-data-inscricao-crp-cortesia-experiencia.md) | Completed | 10, 13, 31A, 31B |
| 32 | [TASK-32 - Checkout de assinatura](TASK-32-checkout-assinatura.md) | Completed | 02, 03, 31 |
| 33 | [TASK-33 - Gestão de assinatura e cartão](TASK-33-gestao-assinatura-cartao.md) | Completed | 02, 32 |
| 34 | [TASK-34 - Qualidade, segurança, LGPD e operação](TASK-34-qualidade-seguranca-lgpd-operacao.md) | Completed | 13 a 33 |
| 35 | [TASK-35 - Ajustes mobile de regressão em login, perfil e descoberta](TASK-35-ajustes-mobile-regressao-login-perfil.md) | Completed | 12, 13, 14, 15, 18A, 20 |
| 36 | [TASK-36 - Refinos mobile de perfil público, analytics e edição profissional](TASK-36-refinos-mobile-perfil-analytics-edicao.md) | Completed | 14, 15, 18A, 20, 35 |
| 37 | [TASK-37 - Instalação da Lectum como app/atalho no celular](TASK-37-instalacao-lectum-app-atalho.md) | Completed | 01, 12 |
| 38 | [TASK-38 - Permissão contextual de notificações no navegador](TASK-38-permissao-contextual-notificacoes-navegador.md) | Completed | 12, 29A |
| 39 | [TASK-39 - SEO e descoberta por mecanismos de busca/IA](TASK-39-seo-ia-descoberta.md) | Completed | 01, 12 |
| 40 | [TASK-40 - Rotas publicas de psicologos e comunidades fora de /app](TASK-40-rotas-publicas-psicologos-comunidades.md) | Completed | 12, 13, 22, 23, 25, 26, 39 |
| 41 | [TASK-41 - Páginas legais públicas: Termos de Serviço e Política de Privacidade](TASK-41-paginas-legais-termos-privacidade.md) | Blocked | 39, 40 |
| 42 | [TASK-42 - Layout de compartilhamento social para vídeo-resposta](TASK-42-layout-compartilhamento-video-resposta.md) | Completed | 23, 26, 28, 29B |
| 43 | [TASK-43 - Scrollbar mobile app-like em telas principais](TASK-43-scrollbar-mobile-telas-principais.md) | Completed | 12, 23, 25, 40 |
| 44 | [TASK-44 - Verificação de registro retomável no fluxo pago](TASK-44-verificacao-registro-assinatura-retomavel.md) | Completed | 10, 16, 18A, 31, 32 |
| 45 | [TASK-45 - Fundação backend do Admin](TASK-45-fundacao-backend-admin.md) | Completed | 34, 44 |
| 46 | [TASK-46 - Aplicação Admin separada e shell lateral](TASK-46-app-admin-shell-lateral.md) | Completed | 45 |
| 47 | [TASK-47 - Captura de sessão e tipo de dispositivo para analytics admin](TASK-47-captura-sessao-tipo-dispositivo.md) | Completed | 39 |
| 48 | [TASK-48 - Dashboard administrativo](TASK-48-dashboard-administrativo.md) | Completed | 45, 46, 47 |
| 49 | [TASK-49 - Tracking de pageviews e origem de tráfego](TASK-49-tracking-pageviews-origem-trafego.md) | Completed | 39, 40, 47 |
| 50 | [TASK-50 - Tela Tráfego administrativo](TASK-50-tela-trafego-administrativo.md) | Completed | 45, 46, 47, 49 |
| 51 | [TASK-51 - Dashboard administrativo de comunidades](TASK-51-dashboard-administrativo-comunidades.md) | Completed | 45, 46 |
| 52 | [TASK-52 - Detalhe e edição de comunidade no Admin](TASK-52-detalhe-edicao-comunidade-admin.md) | Completed | 45, 46, 51 |
| 53 | [TASK-53 - Dashboard administrativo de psicólogos](TASK-53-dashboard-administrativo-psicologos.md) | Completed | 45, 46 |
| 54 | [TASK-54 - Lista administrativa de psicólogos](TASK-54-lista-administrativa-psicologos.md) | Completed | 45, 46, 53 |
| 55 | [TASK-55 - Detalhe administrativo do psicólogo: Geral e Perfil/Cadastro](TASK-55-detalhe-psicologo-geral-perfil-admin.md) | Completed | 45, 46, 54 |
| 56 | [TASK-56 - Detalhe administrativo do psicólogo: Plano, pagamentos e cortesia](TASK-56-detalhe-psicologo-plano-pagamentos-admin.md) | Completed | 45, 46, 55, 31A, 31C, 32, 33 |
| 57 | [TASK-57 - Detalhe administrativo do psicólogo: Estatísticas e publicações](TASK-57-detalhe-psicologo-estatisticas-publicacoes-admin.md) | Completed | 45, 46, 55 |
| 58 | [TASK-58 - Detalhe administrativo do psicólogo: Avaliações e denúncias](TASK-58-detalhe-psicologo-avaliacoes-denuncias-admin.md) | Completed | 45, 46, 55 |
| 59 | [TASK-59 - Detalhe administrativo do psicólogo: Atividades simples](TASK-59-detalhe-psicologo-atividades-admin.md) | Completed | 45, 46, 55, 57, 58 |
| 60 | [TASK-60 - Dashboard administrativo de pacientes](TASK-60-dashboard-administrativo-pacientes.md) | Completed | 45, 46 |
| 61 | [TASK-61 - Detalhe administrativo do paciente](TASK-61-detalhe-administrativo-paciente.md) | Completed | 45, 46, 60 |
| 62 | [TASK-62 - Financeiro administrativo](TASK-62-financeiro-administrativo.md) | Completed | 45, 46, 31, 32, 33 |
| 63 | [TASK-63 - Fundação de campanhas e logs de notificações Admin](TASK-63-fundacao-campanhas-logs-notificacoes-admin.md) | Completed | 29A, 29B, 38, 45 |
| 64 | [TASK-64 - Tela administrativa de notificações](TASK-64-tela-administrativa-notificacoes.md) | Completed | 45, 46, 63 |
| 65 | [TASK-65 - Configurações administrativas de catálogos e filtros](TASK-65-configuracoes-admin-catalogos-filtros.md) | Completed | 45, 46, 13, 18A |
| 66 | [TASK-66 - Verificação manual de CRP e origem genérica de verificação profissional](TASK-66-verificacao-manual-crp-admin.md) | Completed | 10, 44, 45, 46, 54, 55 |
| 67 | [TASK-67 - Edição administrativa auditada de dados pessoais e profissionais do psicólogo](TASK-67-edicao-admin-dados-pessoais-profissionais-psicologo.md) | Completed | 45, 46, 55, 59, 65, 66 |
| 68 | [TASK-68 - Conta e acesso do psicólogo no Admin](TASK-68-conta-acesso-psicologo-admin.md) | Completed | 05, 06, 30, 45, 46, 55, 58, 59, 67 |
| 69 | [TASK-69 - Nome profissional separado para WhatsApp do psicólogo](TASK-69-nome-profissional-whatsapp-psicologo.md) | Completed | 09, 16, 18A, 30 |
| 70 | [TASK-70 - Resolução administrativa de denúncias recebidas](TASK-70-resolucao-denuncias-recebidas-admin.md) | Completed | 23, 24, 26, 45, 46, 55, 58, 59, 67 |
| 71 | [TASK-71 - Abas administrativas da comunidade, conteúdo e ranking completo](TASK-71-admin-comunidade-abas-conteudo-ranking.md) | Completed | 23, 24, 26, 27, 45, 46, 51, 52, 67, 70 |
| 72 | [TASK-72 - Métricas de conversão e uso da plataforma por psicólogos no Admin](TASK-72-metricas-conversao-uso-plataforma-psicologos-admin.md) | Completed | 09, 31, 32, 33, 45, 46, 47, 49, 53, 55, 56, 57, 62 |
| 73 | [TASK-73 - Ações administrativas de conta do psicólogo](TASK-73-acoes-conta-psicologo-admin.md) | Completed | 45, 46, 55, 68 |
| 74 | [TASK-74 - Moderação textual simples e alertas Admin para conteúdo sensível de pacientes](TASK-74-moderacao-textual-alertas-admin-conteudo-sensivel-pacientes.md) | Completed | 24, 26, 45, 46, 51, 63, 64, 70, 71 |
| 75 | [TASK-75 - Detalhe analítico administrativo de conteúdo e retenção de vídeo](TASK-75-detalhe-analytics-conteudo-admin.md) | Completed | 23, 24, 26, 40, 42, 45, 46, 49, 51, 57, 71, 72, 74 |
| 76 | [TASK-76 - Ajuste dos filtros de periodo do Admin](TASK-76-ajuste-filtros-periodo-admin.md) | Completed | 46, 48, 51, 53, 57, 58, 59, 60, 61, 71 |
| 77 | [TASK-77 - Central de moderação e alertas operacionais Admin](TASK-77-central-moderacao-alertas-operacionais-admin.md) | Completed | 45, 46, 57, 70, 74 |
| 78 | [TASK-78 - Indicador de urgência no menu lateral da moderação Admin](TASK-78-indicador-urgencia-menu-moderacao-admin.md) | Completed | 46, 77 |
| 79 | [TASK-79 - Sessões por device no detalhe administrativo](TASK-79-sessoes-por-device-detalhe-admin.md) | Completed | 47, 57, 61, 72 |
| 80 | [TASK-80 - Confiabilidade do pagamento nas assinaturas Admin](TASK-80-saude-pagamento-assinaturas-admin.md) | Completed | 45, 46, 56, 62 |
| 81 | [TASK-81 - Sistema operacional nos analytics Admin](TASK-81-sistema-operacional-analytics-admin.md) | Completed | 47, 53, 57, 60, 61, 79 |
| 82 | [TASK-82 - Filtro Cortesia no dashboard Admin de psicologos](TASK-82-filtro-cortesia-dashboard-psicologos-admin.md) | Completed | 53, 72, 81 |
| 83 | [TASK-83 - Erro no cadastro em Operacionais Admin](TASK-83-erro-cadastro-operacionais-admin.md) | Completed | 45, 46, 77, 78 |
| 84 | [TASK-84 - Conversão no dashboard Admin de psicologos](TASK-84-conversao-dashboard-psicologos-admin.md) | Completed | 53, 72, 76, 82 |
| 85 | [TASK-85 - Trilha pre-cadastro dos pacientes no dashboard Admin](TASK-85-conversao-uso-anonimo-cadastro-pacientes-admin.md) | Completed | 45, 46, 47, 49, 60, 76, 81 |
| 86 | [TASK-86 - Trilha pre-cadastro dos psicologos no dashboard Admin](TASK-86-trilha-pre-cadastro-psicologos-admin.md) | Completed | 45, 46, 47, 49, 53, 72, 76, 81, 85 |
| 87 | [TASK-87 - Padronizar graficos de donut no Admin](TASK-87-admin-graficos-donut.md) | Completed | 46, 51, 53, 60, 61, 79, 84 |
| 88 | [TASK-88 - Seletor de conversao no titulo e filtro de plano na trilha pre-cadastro dos psicologos Admin](TASK-88-seletor-conversao-titulo-filtro-plano-psicologos-admin.md) | Completed | 53, 72, 82, 86 |
| 89 | [TASK-89 - Comparativo Conversão x Engajamento no dashboard Admin de psicologos](TASK-89-conversao-engajamento-dashboard-psicologos-admin.md) | Completed | 53, 72, 84, 88 |
| 90 | [TASK-90 - Engajamento ponderado no Admin](TASK-90-engajamento-ponderado-admin.md) | Completed | 53, 54, 60, 89 |
| 91 | [TASK-91 - Fluxo de intenção e conversão cruzada no Admin](TASK-91-fluxo-intencao-conversao-admin.md) | Completed | 48, 57, 60, 84, 89, 90 |
| 92 | [TASK-92 - Simplificação visual do fluxo de intenção e conversão no Dashboard Admin](TASK-92-simplificacao-fluxo-intencao-conversao-admin.md) | Completed | 91 |
| 93 | [TASK-93 - Refinamento do alinhamento visual do fluxo de intencao e conversao no Dashboard Admin](TASK-93-refino-alinhamento-exemplo-fluxo-intencao-conversao-admin.md) | Completed | 92 |
| 94 | [TASK-94 - Remocao do bloco Fluxo de intencao e conversao no Dashboard Admin](TASK-94-remocao-bloco-fluxo-intencao-conversao-dashboard-admin.md) | Completed | 93 |
| 95 | [TASK-95 - Análise de qualidade da conversão no perfil Admin do psicólogo](TASK-95-analise-qualidade-conversao-perfil-psicologo-admin.md) | Completed | 57, 84, 89 |
| 96 | [TASK-96 - Engajamento e Favoritos no dashboard Admin de psicólogos](TASK-96-engajamento-favoritos-dashboard-psicologos-admin.md) | Completed | 53, 84, 89, 90 |
| 97 | [TASK-97 - Visibilidade Comunidade x Video no dashboard Admin de psicologos](TASK-97-visibilidade-comunidade-video-dashboard-psicologos-admin.md) | Completed | 53, 84, 87, 89, 96 |
| 98 | [TASK-98 - Ajuste de tamanho dos graficos e matriz no dashboard Admin de psicologos](TASK-98-ajuste-tamanho-graficos-matriz-dashboard-psicologos-admin.md) | Completed | 53, 87, 89, 96, 97 |
| 99 | [TASK-99 - Manter tres graficos lado a lado no funil Admin de psicologos](TASK-99-tres-graficos-lado-a-lado-funil-psicologos-admin.md) | Completed | 53, 87, 96, 97, 98 |
| 100 | [TASK-100 - Matrizes Conversao x Engajamentos/Favoritos e Visibilidade no Admin de psicologos](TASK-100-matrizes-conversao-engajamentos-favoritos-visibilidade-admin.md) | Completed | 53, 84, 96, 97, 99 |
| 101 | [TASK-101 - Label Video sem view na matriz Conversao x Visibilidade do Admin](TASK-101-label-video-sem-view-visibilidade-admin.md) | Completed | 53, 97, 100 |
| 101A | [TASK-101A - Centralizacao dos textos nos blocos da matriz de conversao Admin](TASK-101A-centralizacao-textos-blocos-matriz-conversao-admin.md) | Completed | 53, 100, 101 |
| 102 | [TASK-102 - Distribuicao de cliques WhatsApp por psicologo no Dashboard Admin](TASK-102-distribuicao-cliques-whatsapp-dashboard-admin.md) | Completed | 16, 48, 76, 94 |
| 103 | [TASK-103 - Funil comportamental por conversao no Admin de psicologos](TASK-103-funil-comportamental-conversao-admin-psicologos.md) | Completed | 53, 100, 101A |
| 104 | [TASK-104 - Reorganizacao segura da aba Estatisticas do psicologo no Admin](TASK-104-reorganizacao-estatisticas-psicologo-admin.md) | Completed | 57, 72, 75, 76 |
| 105 | [TASK-105 - Seletor global de periodo nas estatisticas do psicologo Admin](TASK-105-seletor-global-periodo-estatisticas-psicologo-admin.md) | Completed | 57, 76, 104 |
| 106 | [TASK-106 - Visibilidade temporal no contador principal do psicologo Admin](TASK-106-visibilidade-temporal-contador-psicologo-admin.md) | Completed | 57, 75, 104, 105 |
| 107 | [TASK-107 - Eixo direito de visibilidade e comparativos dos scores no psicologo Admin](TASK-107-eixo-direito-visibilidade-comparativos-scores-psicologo-admin.md) | Completed | 57, 104, 105, 106 |
| 108 | [TASK-108 - Bloco Visibilidade nas estatisticas do psicologo Admin](TASK-108-bloco-visibilidade-estatisticas-psicologo-admin.md) | Completed | 57, 75, 104, 105, 106, 107 |
| 109 | [TASK-109 - Copy dos contadores de Visibilidade do psicologo Admin](TASK-109-copy-contadores-visibilidade-psicologo-admin.md) | Completed | 108 |
| 110 | [TASK-110 - Formula de atividade por cobertura e video no psicologo Admin](TASK-110-formula-atividade-cobertura-video-psicologo-admin.md) | Completed | 57, 104, 105, 107, 108, 109 |
| 111 | [TASK-111 - Cobertura e visibilidade no bloco Atividade e engajamento do psicologo Admin](TASK-111-cobertura-visibilidade-atividade-engajamento-psicologo-admin.md) | Completed | 57, 104, 105, 106, 107, 108, 109, 110 |
| 112 | [TASK-112 - Posicao media do video no Explorar no psicologo Admin](TASK-112-posicao-media-video-explorar-psicologo-admin.md) | Completed | 57, 104, 105, 111 |
| 113 | [TASK-113 - Tag de resultado no titulo de Visibilidade do psicologo Admin](TASK-113-tag-resultado-titulo-visibilidade-psicologo-admin.md) | Completed | 57, 95, 104, 105, 106, 108, 111, 112 |
| 114 | [TASK-114 - Tabela de trafego por WhatsApp no dashboard Admin de psicologos](TASK-114-tabela-trafego-whatsapp-dashboard-psicologos-admin.md) | Completed | 16, 27, 49, 53, 76 |
| 115 | [TASK-115 - Grupo Comunidades na tabela de trafego WhatsApp do Admin de psicologos](TASK-115-grupo-comunidades-tabela-trafego-whatsapp-psicologos-admin.md) | Completed | 53, 76, 114 |
| 116 | [TASK-116 - Grupos expansiveis na tabela de trafego WhatsApp do Admin de psicologos](TASK-116-grupos-expansiveis-trafego-whatsapp-psicologos-admin.md) | Completed | 53, 76, 114, 115 |
| 117 | [TASK-117 - Medias reais de analises das comunidades no trafego WhatsApp Admin](TASK-117-medias-reais-comunidades-trafego-whatsapp-psicologos-admin.md) | Completed | 53, 75, 76, 97, 108, 111, 114, 115, 116 |
| 118 | [TASK-118 - Copy de medias de engajamento nas sublinhas de Comunidades do trafego WhatsApp Admin](TASK-118-copy-medias-engajamento-comunidades-trafego-whatsapp-admin.md) | Completed | 53, 114, 115, 116, 117 |
| 119 | [TASK-119 - Label Tempo de permanencia nas metricas de Comunidades do trafego WhatsApp Admin](TASK-119-label-tempo-permanencia-comunidades-trafego-whatsapp-admin.md) | Completed | 53, 114, 115, 116, 117, 118 |
| 120 | [TASK-120 - Expansivo de Perfil com medias de engajamento no trafego WhatsApp Admin](TASK-120-expansivo-perfil-medias-engajamento-trafego-whatsapp-admin.md) | Completed | 53, 76, 114, 115, 116, 117, 118, 119 |
| 121 | [TASK-121 - Medias de engajamento no Video de apresentacao do trafego WhatsApp Admin](TASK-121-medias-engajamento-video-apresentacao-trafego-whatsapp-admin.md) | Completed | 53, 75, 76, 97, 114, 115, 116, 117, 118, 119, 120 |
| 122 | [TASK-122 - Quantidade considerada e carrossel dos donuts no Admin de psicologos](TASK-122-quantidade-considerada-titulos-trafego-whatsapp-admin.md) | Completed | 53, 75, 76, 114, 115, 116, 117, 118, 119, 120, 121 |
| 123 | [TASK-123 - Donut de Atividade no dashboard Admin de psicologos](TASK-123-donut-atividade-dashboard-psicologos-admin.md) | Completed | 53, 76, 87, 111, 122 |
| 124 | [TASK-124 - Reposicionamento da matriz no dashboard Admin de psicologos](TASK-124-reposicionamento-matriz-dashboard-psicologos-admin.md) | Completed | 53, 100, 101A, 103, 123 |
| 125 | [TASK-125 - Tabela comportamental por conversao no Admin de psicologos](TASK-125-tabela-comportamental-conversao-admin-psicologos.md) | Completed | 53, 100, 103, 123, 124 |
| 126 | [TASK-126 - Tags na tabela comportamental por conversao do Admin de psicologos](TASK-126-tags-tabela-comportamental-conversao-admin-psicologos.md) | Completed | 53, 100, 103, 123, 124, 125 |
| 127 | [TASK-127 - Matriz expansivel no funil comportamental por conversao do Admin de psicologos](TASK-127-matriz-expansivel-funil-comportamental-conversao-admin-psicologos.md) | Completed | 53, 100, 103, 124, 125, 126 |
| 128 | [TASK-128 - Ajustes de largura e copy da tabela comportamental por conversao Admin](TASK-128-ajustes-largura-copy-tabela-comportamental-conversao-admin.md) | Completed | 53, 103, 126, 127 |
| 129 | [TASK-129 - Eixos independentes na matriz de cruzamento de dados Admin](TASK-129-eixos-independentes-matriz-cruzamento-dados-admin-psicologos.md) | Completed | 53, 100, 123, 125, 127, 128 |
| 130 | [TASK-130 - Eixos adicionais na matriz de cruzamento de dados Admin](TASK-130-eixos-adicionais-matriz-cruzamento-dados-admin-psicologos.md) | Completed | 53, 100, 123, 125, 127, 128, 129 |
| 131 | [TASK-131 - Media de WhatsApp por linha no trafego Admin de psicologos](TASK-131-media-whatsapp-linhas-trafego-admin-psicologos.md) | Completed | 53, 76, 114, 115, 116, 117, 118, 119, 120, 121, 130 |
| 132 | [TASK-132 - Tags medias e cores na tabela comportamental Admin](TASK-132-tags-medias-cores-tabela-comportamental-admin-psicologos.md) | Completed | 53, 103, 126, 128, 130 |
| 133 | [TASK-133 - Tags de Perfil na tabela comportamental Admin](TASK-133-tags-perfil-tabela-comportamental-admin-psicologos.md) | Completed | 53, 103, 126, 128, 132 |
| 134 | [TASK-134 - Cobertura no dashboard e matriz Admin de psicologos](TASK-134-cobertura-dashboard-matriz-admin-psicologos.md) | Completed | 53, 123, 129, 130, 132 |
| 135 | [TASK-135 - Refino de medias e autoria nos cliques WhatsApp do trafego Admin](TASK-135-refino-medias-autoria-whatsapp-trafego-admin-psicologos.md) | Completed | 53, 76, 114, 115, 116, 117, 118, 119, 120, 121, 131, 134 |
| 136 | [TASK-136 - Ajustes finais da tabela comportamental Admin](TASK-136-copy-tags-video-perfil-tabela-comportamental-admin-psicologos.md) | Completed | 53, 103, 126, 132, 133 |
| 137 | [TASK-137 - Refino de layout dos donuts de indicadores Admin](TASK-137-refino-layout-donuts-indicadores-admin-psicologos.md) | Completed | 53, 87, 122, 123, 134 |
| 138 | [TASK-138 - Range de posição do vídeo na tabela comportamental Admin](TASK-138-range-posicao-video-tabela-comportamental-admin-psicologos.md) | Completed | 53, 103, 125, 126, 132, 136 |
| 139 | [TASK-139 - Meta de conversão no dashboard e matriz Admin de psicólogos](TASK-139-meta-conversao-dashboard-matriz-admin-psicologos.md) | Completed | 53, 95, 129, 137 |
| 140 | [TASK-140 - Visualização administrativa como usuário](TASK-140-visualizar-como-usuario-admin.md) | Completed | 45, 46, 61, 68, 73 |
| 141 | [TASK-141 - Configurações Admin de SEO e Metadados](TASK-141-configuracoes-admin-seo-metadados.md) | Completed | 39, 40, 45, 46, 65 |
| 142 | [TASK-142 - Visualização do valor atual do plano em Configurações Admin](TASK-142-visualizacao-plano-assinatura-admin.md) | Completed | 31, 45, 46, 62, 141 |
| 143 | [TASK-143 - Previa Open Graph Admin e SEO dinamico de posts](TASK-143-preview-og-admin-seo-dinamico-posts.md) | Completed | 39, 40, 42, 141 |
| 144 | [TASK-144 - Upload de imagem Open Graph no Admin](TASK-144-upload-imagem-open-graph-admin.md) | Completed | 141, 143 |
| 145 | [TASK-145 - Rotas em PT-BR e SEO canônico](TASK-145-rotas-publicas-pt-br-seo.md) | Completed | 40, 141, 143, 144 |
| 146 | [TASK-146 - Versionamento rastreável e promoção de produção por PR](TASK-146-versionamento-rastreavel-promocao-producao.md) | Completed | 34, 45, 145 |
| 147 | [TASK-147 - Confirmação antes de excluir post ou comentário](TASK-147-confirmacao-exclusao-post-comentario.md) | Completed | 26, 28, 145 |
| 148 | [TASK-148 - Safe area iOS/PWA para elementos inferiores](TASK-148-safe-area-ios-pwa-elementos-inferiores.md) | Completed | 12, 37, 43 |
| 149 | [TASK-149 - Sugestões de comunidades no Admin com blocos de demanda](TASK-149-admin-sugestoes-comunidades-blocos-demanda.md) | Completed | 22, 45, 46, 51, 77 |
| 150 | [TASK-150 - Localizacao declarada do paciente para proximidade](TASK-150-localizacao-declarada-paciente.md) | Completed | 02, 21, 60, 61 |
| 151 | [TASK-151 - Remover banner de localizacao opcional no perfil do paciente](TASK-151-remover-banner-localizacao-paciente.md) | Completed | 02, 21, 150 |
| 152 | [TASK-152 - Instalar aplicativo no perfil](TASK-152-instalar-aplicativo-no-perfil.md) | Completed | 12, 21, 37 |
| 153 | [TASK-153 - Permissao nativa direta de notificacoes](TASK-153-permissao-nativa-direta-notificacoes.md) | Completed | 12, 29A, 38 |
| 154 | [TASK-154 - Digests temporais para push de notificacoes](TASK-154-digests-temporais-push-notificacoes.md) | Completed | 29A, 29B, 38, 63 |
| 155 | [TASK-155 - Ocultar instalar aplicativo no desktop](TASK-155-ocultar-instalar-aplicativo-desktop.md) | Completed | 12, 21, 37, 152 |
| 156 | [TASK-156 - Regua de cobranca e regularizacao da assinatura](TASK-156-regua-cobranca-assinatura.md) | Completed | 32, 33, 63, 64, 80 |
| 157 | [TASK-157 - Upload multipart do vídeo de apresentação](TASK-157-upload-multipart-video-apresentacao.md) | Completed | 03, 18A, 26, 146 |
| 158 | [TASK-158 - Otimização client-side do vídeo de apresentação](TASK-158-otimizacao-video-apresentacao-mediabunny.md) | Completed | 18A, 146, 157 |
| 159 | [TASK-159 - Preparação transversal de mídia antes dos uploads](TASK-159-preparacao-transversal-midia-uploads.md) | Completed | 26, 144, 157, 158 |
| 160 | [TASK-160 - Limites em duas etapas para vídeos no Safari Photos](TASK-160-limites-video-safari-photos-opfs.md) | Superseded | 157, 158, 159 |
| 161 | [TASK-161 - Loop circular dos videos da pagina de psicologos](TASK-161-loop-circular-videos-psicologos.md) | Completed | 13, 40, 75, 145 |
| 162 | [TASK-162 - Corrigir bug visual do loop de videos de psicologos](TASK-162-corrigir-loop-videos-psicologos.md) | Completed | 13, 40, 75, 145, 161 |
| 163 | [TASK-163 - Streaming privado de vídeos com Cloudflare Stream](TASK-163-streaming-privado-cloudflare-stream.md) | Completed | 03, 13, 15, 23, 24, 26, 29B, 157, 159 |
| 164 | [TASK-164 - Serviço isolado de processamento de vídeos](TASK-164-servico-isolado-processamento-videos.md) | Completed | 42, 158, 159, 163 |
| 165 | [TASK-165 - Migração segura de vídeos legados do R2 para Cloudflare Stream](TASK-165-migracao-segura-videos-r2-cloudflare-stream.md) | Completed | 157, 163, 164 |
| 166 | [TASK-166 - Estabilizar origem pública da migração R2 para Stream](TASK-166-estabilizar-origem-migracao-r2-stream.md) | Completed | 157, 163, 165 |
| 167 | [TASK-167 - Restaurar playback público seguro no Cloudflare Stream](TASK-167-restaurar-playback-publico-stream.md) | Completed | 40, 163, 165, 166 |
| 168 | [TASK-168 - Preservar vídeo ao voltar do perfil do psicólogo](TASK-168-preservar-video-ao-voltar-perfil-psicologo.md) | Completed | 13, 15, 145, 161, 162 |
| 169 | [TASK-169 - Remover tag nativa no vídeo expandido](TASK-169-video-expandido-sem-tag-nativa-fullscreen.md) | Completed | 13, 23, 42, 161 |
| 170 | [TASK-170 - Retorno instantâneo ao vídeo anterior de psicólogos](TASK-170-retorno-instantaneo-video-psicologos.md) | Completed | 13, 15, 168 |
| 171 | [TASK-171 - Corrigir troca do vídeo de apresentação do psicólogo](TASK-171-corrigir-troca-video-apresentacao-psicologo.md) | Completed | 157, 163, 167 |
| 172 | [TASK-172 - Corrigir vazamento visual abaixo do vídeo expandido no feed](TASK-172-corrigir-video-expandido-feed-inferior.md) | Completed | 23, 42, 169 |
| 173 | [TASK-173 - Corrigir upload de vídeos nos posts e respostas](TASK-173-corrigir-upload-video-posts-respostas.md) | Completed | 23, 24, 26, 163, 171 |
| 174 | [TASK-174 - Fixar barra de comentários no detalhe do post](TASK-174-fixar-barra-comentarios-detalhe-post.md) | Completed | 23, 24, 26, 45 |
| 175 | [TASK-175 - Conexão autenticada do backend ao serviço de vídeo](TASK-175-conexao-backend-servico-video.md) | Completed | 164 |
| 176 | [TASK-176 - Reativar prévia social de vídeos pelo serviço dedicado](TASK-176-reativar-preview-social-video-service.md) | Blocked | 42, 164, 167, 173, 175 |
| 177 | [TASK-177 - Backend como fonte única dos limites de vídeo](TASK-177-backend-fonte-unica-limites-video.md) | Completed | 157, 159, 163, 171, 173 |
| 178 | [TASK-178 - Auditoria integral antes da produção](TASK-178-auditoria-pre-producao.md) | In Progress | 177 |
| 179 | [TASK-179 - Restaurar preflight e provisionamento de upload Stream](TASK-179-corrigir-preflight-upload-stream.md) | Completed | 163, 173, 178 |
| 180 | [TASK-180 - Start sem backfill e R2 somente para imagens](TASK-180-start-sem-backfill-e-r2-somente-imagens.md) | Completed | 163, 165, 166 |
| 181 | [TASK-181 - Retenção recuperável de vídeos](TASK-181-retencao-recuperavel-de-videos.md) | Completed | 163, 165, 180 |
| 182 | [TASK-182 - Upload móvel retomável e diagnóstico seguro](TASK-182-upload-movel-retomavel-e-diagnostico.md) | Completed | 179, 180, 181 |
| 183 | [TASK-183 - Download de vídeos no Admin](TASK-183-admin-download-videos.md) | Completed | 164, 181 |
| 184 | [TASK-184 - Leitura estável de vídeo da galeria Android](TASK-184-upload-galeria-android.md) | In Progress | 182 |
| 185 | [TASK-185 - Reload do feed estilo Instagram](TASK-185-reload-feed-estilo-instagram.md) | Completed | 62, 82, 90, 183 |
| 186 | [TASK-186 - Ambientes Vercel e GlitchTip](TASK-186-ambientes-vercel-glitchtip.md) | Completed | 179 |
| 187 | [TASK-187 - Template de produção do backend no Dokploy](TASK-187-template-backend-producao-dokploy.md) | Completed | 186 |
| 188 | [TASK-188 - Roteador único de webhook Stream multiambiente](TASK-188-roteador-webhook-stream-multiambiente.md) | Completed | 163, 179, 187 |
| 189 | [TASK-189 - Observabilidade backend no GlitchTip](TASK-189-glitchtip-backend-operacional.md) | Completed | 186, 187 |
| 190 | [TASK-190 - Validação isolada do serviço de vídeo de produção na porta 4000](TASK-190-video-producao-porta-4000.md) | Blocked | 189 |
| 191 | [TASK-191 - Bootstrap seguro do primeiro administrador de produção](TASK-191-bootstrap-inicial-admin-producao.md) | Completed | 189 |
| 192 | [TASK-192 - Guarda de foco para reproducao de videos em stream](TASK-192-guarda-foco-playback-videos-stream.md) | Completed | 185 |
| 193 | [TASK-193 - Hotfix de foco e audio no autoplay de videos](TASK-193-hotfix-playback-foco-audio-autoplay.md) | Completed | 192 |
| 194 | [TASK-194 - Audio explicito persistido e suspensao de background](TASK-194-audio-explicito-suspensao-background.md) | Completed | 193 |
| 195 | [TASK-195 - Normalizacao de catalogos no downgrade para gratuito](TASK-195-normalizacao-downgrade-gratuito.md) | Completed | 31, 31A, 31B, 32, 33 |
| 196 | [TASK-196 - Podar selecoes do perfil apos downgrade para gratuito](TASK-196-poda-selecoes-perfil-downgrade.md) | Completed | 195 |
| 197 | [TASK-197 - Conteudo global dos psicologos no Admin](TASK-197-admin-conteudo-global-psicologos.md) | Completed | 71, 75 |
| 198 | [TASK-198 - Diagnóstico e reconciliação segura de uploads Stream interrompidos](TASK-198-reconciliacao-segura-uploads-stream.md) | In Progress | 181, 182 |
| 199 | [TASK-199 - Playback de respostas em posts de membros excluidos](TASK-199-playback-respostas-autor-post-excluido.md) | Completed | 167 |
| 200 | [TASK-200 - Audio da comunidade apos fallback mudo](TASK-200-audio-comunidade-fallback-mudo.md) | Completed | 194 |
| 201 | [TASK-201 - Publicar no centro da navegacao e dica compartilhada](TASK-201-navegacao-publicar-dica-compartilhada.md) | Completed | 200 |
| 202 | [TASK-202 - Criar post sobre a aba atual](TASK-202-criar-post-sobre-aba-atual.md) | Completed | 201 |
| 203 | [TASK-203 - Retorno pela navegacao mobile](TASK-203-retorno-navegacao-mobile.md) | Completed | 202 |
| 204 | [TASK-204 - Favoritos com retorno discreto ao Perfil](TASK-204-favoritos-retorno-discreto.md) | Completed | 203 |
| 205 | [TASK-205 - Setas do Perfil no padrao de Salvos](TASK-205-setas-perfil-padrao-salvos.md) | Completed | 204 |
| 206 | [TASK-206 - Autoplay nas publicacoes do perfil](TASK-206-autoplay-publicacoes-perfil.md) | Completed | 205 |
| 207 | [TASK-207 - Autoplay na apresentacao do perfil](TASK-207-autoplay-apresentacao-perfil.md) | Completed | 206 |
| 208 | [TASK-208 - Pausa de videos ao abrir modal](TASK-208-pausa-videos-modal.md) | Completed | 207 |
| 209 | [TASK-209 - Rotulo Minhas publicacoes no perfil](TASK-209-rotulo-minhas-publicacoes.md) | Completed | 208 |
| 210 | [TASK-210 - Dicas nao sobrepoem modais](TASK-210-dicas-nao-sobrepoem-modal.md) | Completed | 208 |
| 211 | [TASK-211 - Menu desktop de criar post e perfil do psicologo](TASK-211-menu-desktop-criar-post-perfil-psicologo.md) | Completed | 210 |
| 212 | [TASK-212 - Remover faixa vazia da modal de criar post](TASK-212-remover-faixa-vazia-modal-criar-post.md) | Completed | 211 |
| 213 | [TASK-213 - Pergunta completa na arte social](TASK-213-pergunta-completa-arte-social.md) | Completed | 42 |
| 214 | [TASK-214 - Listas continuas no frontend](TASK-214-listas-continuas-frontend.md) | Completed | 213 |
| 215 | [TASK-215 - Favoritar junto ao selo](TASK-215-favoritar-junto-ao-selo.md) | Completed | 214 |
| 216 | [TASK-216 - Rotulo profissional secundario](TASK-216-rotulo-profissional-secundario.md) | Completed | 215 |
| 217 | [TASK-217 - Tema na identidade do post](TASK-217-tema-na-identidade-do-post.md) | Completed | 216 |
| 218 | [TASK-218 - Chevron junto ao coracao](TASK-218-chevron-junto-ao-coracao.md) | In Progress | 217 |
| 219 | [TASK-219 - Tema nas respostas das publicacoes do perfil](TASK-219-tema-respostas-publicacoes-perfil.md) | In Progress | 218 |
| 220 | [TASK-220 - Comunidades sugeridas sem contagem](TASK-220-comunidades-sugeridas-sem-contagem.md) | In Progress | 219 |
| 221 | [TASK-221 - Barra fixa de favorito no perfil](TASK-221-barra-fixa-favoritar-perfil.md) | In Progress | 220 |
| 222 | [TASK-222 - Header solido no Inicio](TASK-222-header-solido-inicio.md) | In Progress | 221 |
| 223 | [TASK-223 - Espaco de favorito no proprio post](TASK-223-espaco-favorito-proprio-post.md) | In Progress | 222 |
| 224 | [TASK-224 - Recuperacao do rodape no PWA](TASK-224-rodape-pwa-viewport.md) | In Progress | 223 |
| 225 | [TASK-225 - Validacao local antes de producao](TASK-225-validacao-local-producao.md) | In Progress | 224 |
| 226 | [TASK-226 - Troca unica da sessao Google no localhost](TASK-226-google-exchange-local.md) | Done | 225 |
| 227 | [TASK-227 - Header compacto na comunidade](TASK-227-header-comunidade-ao-rolar.md) | Done | 226 |
| 228 | [TASK-228 - Perfis publicos no ambiente local](TASK-228-local-public-profile-preview.md) | Done | 227 |
| 229 | [TASK-229 - Header da comunidade somente ao subir](TASK-229-community-header-scroll-direction.md) | Done | 228 |
| 230 | [TASK-230 - Setas nos carrosseis desktop](TASK-230-desktop-carousel-arrows.md) | In Progress | 229 |
| 231 | [TASK-231 - Edicao de post alinhada a criacao](TASK-231-post-edit-parity.md) | In Progress | 230 |
| 232 | [TASK-232 - Publicacao do lote local](TASK-232-local-release.md) | In Progress | 231 |
| 233 | [TASK-233 - Edicao sem navegar pelo card](TASK-233-post-edit-card-navigation.md) | Done | 232 |
| 234 | [TASK-234 - Comunidade sem faixa acima da capa](TASK-234-community-header-top.md) | Done | 233 |
| 235 | [TASK-235 - Miniatura de video na edicao de comentario](TASK-235-reply-video-preview.md) | Done | 234 |
| 236 | [TASK-236 - Controles abaixo da midia no post de psicologo](TASK-236-feed-media-actions.md) | Done | 235 |
| 237 | [TASK-237 - Avatar e cor na criacao de comunidade](TASK-237-community-create-avatar.md) | Done | 236 |
| 238 | [TASK-238 - Lupa alinhada na pesquisa de psicologos](TASK-238-search-icon-alignment.md) | Done | 237 |
| 239 | [TASK-239 - Publicacoes do perfil por votos e comentarios](TASK-239-profile-publication-order.md) | Done | 238 |
| 240 | [TASK-240 - Comunidade geral na selecao de post](TASK-240-post-community-fallback.md) | Done | 239 |
| 241 | [TASK-241 - Comunidades seguidas na familia visual da Lectum](TASK-241-comunidades-seguidas-familia-visual.md) | Done | 240 |
| 242 | [TASK-242 - Respostas salvas com contexto da comunidade](TASK-242-respostas-salvas-contexto-comunidade.md) | Done | 241 |
| 243 | [TASK-243 - Anonimato com edicao de nome e rascunho temporario](TASK-243-anonimato-edicao-perfil-rascunho.md) | Done | 242 |
| 244 | [TASK-244 - Perfil do paciente e retorno ao compositor](TASK-244-perfil-paciente-retorno-compositor.md) | Done | 243 |
| 245 | [TASK-245 - Confirmacao do nome no retorno ao post](TASK-245-confirmacao-nome-retorno-post.md) | Done | 244 |
| 246 | [TASK-246 - Favorito indisponivel na comunidade](TASK-246-favorito-indisponivel-comunidade.md) | Done | 245 |
| 247 | [TASK-247 - Ranking de oportunidades por demanda nao atendida](TASK-247-ranking-oportunidades-demanda.md) | Done | 246 |
| 248 | [TASK-248 - Arvore de respostas progressiva](TASK-248-arvore-respostas-progressiva.md) | Done | 247 |
| 249 | [TASK-249 - Previa social e conectores de comentarios](TASK-249-previa-social-e-conectores-comentarios.md) | Done | 248 |
| 250 | [TASK-250 - Bloqueio de video no retorno do perfil](TASK-250-criar-post-bloqueio-video-retorno-perfil.md) | Done | 249 |
| 251 | [TASK-251 - Contexto da arvore e filtros do feed](TASK-251-contexto-arvore-filtros-feed.md) | Done | 250 |
| 252 | [TASK-252 - Foco na continuacao da conversa](TASK-252-foco-resposta-na-continuacao.md) | In Progress | 251 |
| 253 | [TASK-253 - Comentarios e contexto pessoal](TASK-253-comentarios-e-contexto-pessoal.md) | In Progress | 252 |
| 254 | [TASK-254 - Menu curto e foco do composer iOS](TASK-254-menu-curto-e-foco-composer-ios.md) | In Progress | 253 |
| 255 | [TASK-255 - Pergunta de video e acoes profissionais](TASK-255-pergunta-video-e-acoes-profissionais.md) | In Progress | 254 |
| 256 | [TASK-256 - Divisao entre pergunta e resposta no perfil](TASK-256-divisao-pergunta-resposta-perfil.md) | In Progress | 255 |
| 257 | [TASK-257 - Recolhimento unico por arvore](TASK-257-recolhimento-unico-por-arvore.md) | In Progress | 256 |
| 258 | [TASK-258 - Retorno a arvore apos continuacao](TASK-258-retorno-arvore-continuacao.md) | In Progress | 257 |
| 259 | [TASK-259 - Origem e controles dos comentarios salvos](TASK-259-comentarios-salvos-origem.md) | In Progress | 258 |
| 260 | [TASK-260 - Resumo semanal WhatsApp e Analytics](TASK-260-resumo-semanal-whatsapp.md) | Done | 259 |
| 261 | [TASK-261 - Inicio programado do resumo semanal](TASK-261-inicio-resumo-semanal.md) | Done | 260 |
| 262 | [TASK-262 - Navegacao, Analytics e login gratuito](TASK-262-navegacao-analytics-login.md) | Done | 261 |
| 263 | [TASK-263 - Historico de pacientes adquiridos](TASK-263-historico-pacientes-adquiridos.md) | Done | 262 |
| 264 | [TASK-264 - Elegibilidade do historico de pacientes](TASK-264-elegibilidade-historico-pacientes.md) | Done | 263 |
| 265 | [TASK-265 - Tempo das orientacoes de navegacao](TASK-265-tempo-orientacoes-navegacao.md) | Done | 202 |
| 266 | [TASK-266 - Tipografia dos analytics](TASK-266-tipografia-analytics.md) | Done | 265 |
| 267 | [TASK-267 - Favorito transitorio e nascimento](TASK-267-favorito-transitorio-nascimento.md) | Done | 266 |
| 268 | [TASK-268 - Origens dos analytics e notificacoes](TASK-268-origens-analytics-notificacoes.md) | Done | 267 |
| 269 | [TASK-269 - Top Mentores com fundo perola](TASK-269-top-mentores-perola.md) | Done | 268 |
| 270 | [TASK-270 - Notificacoes selecionam a metrica dos Analytics](TASK-270-notificacoes-metrica-analytics.md) | Done | 269 |
| 272 | [TASK-272 - Identidade fiscal interna](TASK-272-internal-fiscal-identity.md) | Done | 270 |
| 273 | [TASK-273 - Ajuda e feedback](TASK-273-help-feedback.md) | Done | 272 |
| 274 | [TASK-274 - Feedback release security](TASK-274-feedback-release-security.md) | Done | 273 |
| 275 | [TASK-275 - Post profile close loop](TASK-275-post-profile-close-loop.md) | Done | 274 |
| 277 | [TASK-277 - Weekly WhatsApp notification CTA](TASK-277-weekly-whatsapp-cta.md) | Done | - |
| 278 | [TASK-278 - Analytics period selector and counters](TASK-278-analytics-period-counters.md) | Done | 277 |
| 279 | [TASK-279 - WhatsApp over community video](TASK-279-video-whatsapp-overlay.md) | Done | 278 |
| 280 | [TASK-280 - Analytics total and origins](TASK-280-analytics-total-and-origins.md) | Done | 279 |
| 281 | [TASK-281 - Analytics detail refinements](TASK-281-analytics-detail-refinements.md) | Done | 280 |
| 282 | [TASK-282 - Video contact and metric style](TASK-282-video-contact-and-metric-style.md) | Done | 281 |
| 283 | [TASK-283 - Content legend and retention radius](TASK-283-content-legend-and-retention-radius.md) | Done | 282 |
| 284 | [TASK-284 - Analytics typography and selected icon](TASK-284-analytics-typography-and-selected-icon.md) | Done | 283 |
| 285 | [TASK-285 - Content video reels and pending refinements](TASK-285-content-video-reels.md) | In progress | 284 |
| 286 | [TASK-286 - Compact video contact and inline mute](TASK-286-video-contact-and-mute.md) | In progress | 285 |
| 287 | [TASK-287 - Content reels parity and scoped comments](TASK-287-content-reels-parity.md) | Implemented locally; visual approval pending | 285, 286 |
| 288 | [TASK-288 - Feed audio recovery](TASK-288-feed-audio-recovery.md) | Implemented locally; iOS confirmation pending | 286, 287 |
| 289 | [TASK-289 - Reels sound and action spacing](TASK-289-reels-audio-and-action-spacing.md) | Validated locally; publication authorized | 287, 288 |
| 290 | [TASK-290 - Depoimentos da comunidade](TASK-290-community-testimonials.md) | Validated locally; pending publication | 289 |
| 291 | [TASK-291 - Header do perfil e contato nos videos](TASK-291-profile-header-and-video-contact.md) | Implementation and local validation | 290 |
| 292 | [TASK-292 - Refinamento visual do perfil](TASK-292-profile-visual-refinement.md) | Implementation and local validation | 291 |
| 293 | [TASK-293 - Controles e comentarios nos reels](TASK-293-reels-controls.md) | Implementation and local validation | 292 |
| 294 | [TASK-294 - Refinamentos de reels e perfil](TASK-294-reels-compact-controls.md) | Implementation and local validation | 293 |
| 295 | [TASK-295 - Experiencia de depoimentos](TASK-295-testimonial-experience.md) | Implementation and local validation | 294 |
| 296 | [TASK-296 - Revisao visual de depoimentos](TASK-296-testimonial-layout-review.md) | Implementation and local validation | 295 |
| 297 | [TASK-297 - Atualizacao silenciosa da contagem nos reels](TASK-297-reels-silent-comment-refresh.md) | Done | 296 |
| 298 | [TASK-298 - Depoimentos com apresentacao de reviews](TASK-298-testimonial-review-layout.md) | Done | 297 |
| 299 | [TASK-299 - Identificacao profissional e depoimentos do paciente](TASK-299-testimonial-professional-weight.md) | Done | 298 |
| 300 | [TASK-300 - Continuidade e controles dos reels](TASK-300-reels-continuation.md) | Done | 299 |
| 301 | [TASK-301 - Convites de depoimento em janelas e menus](TASK-301-testimonial-invitation-windows.md) | Done | 300 |
| 302 | [TASK-302 - Audio continuo dos reels e cantos dos depoimentos](TASK-302-reels-audio-continuity.md) | Done | 301 |
| 303 | [TASK-303 - Refinamentos de publicacoes, depoimentos e reels](TASK-303-profile-reels-refinements.md) | Done | 302 |
| 304 | [TASK-304 - Concorrencia de sessoes de analytics](TASK-304-analytics-session-concurrency.md) | Done | 303 |
| 305 | [TASK-305 - Selos, avatares e contagens do expansor](TASK-305-community-summary-polish.md) | Done | 304 |
| 306 | [TASK-306 - Identidade na resposta e escala dos controles de video](TASK-306-own-testimonial-video-icons.md) | Done | 305 |
| 307 | [TASK-307 - Dicas de uso respeitam a modal de acesso](TASK-307-onboarding-conversion-gate.md) | Done | 306 |
| 308 | [TASK-308 - Desfocar comentarios e liberar navegacao dos reels](TASK-308-reels-comment-dismiss.md) | Done | 307 |
| 309 | [TASK-309 - Exclusao de conteudo e vigencia](TASK-309-account-content-and-subscription-end.md) | Done | 308 |
| 310 | [TASK-310 - Aceite no cadastro e data](TASK-310-registration-legal-acceptance.md) | Done | 309 |
| 311 | [TASK-311 - Preparacao da publicacao legal](TASK-311-legal-publication-readiness.md) | In progress | 310 |
| 312 | [TASK-312 - Aviso sobre o selo verificado](TASK-312-verification-video-notification.md) | Done | 311 |
| 313 | [TASK-313 - Contato, notificacoes e publicacao](TASK-313-community-interaction-refinements.md) | In progress | 312 |
| 314 | [TASK-314 - Nome fiscal na aprovacao manual](TASK-314-manual-registry-fiscal-name.md) | Done | 313 |
| 315 | [TASK-315 - Historico de pagamentos sem duplicidade fiscal](TASK-315-payment-history-invoice.md) | Done | 314 |
| 316 | [TASK-316 - Assinatura, videos e convites de cadastro](TASK-316-subscription-media-and-signup.md) | Done | 315 |
| 317 | [TASK-317 - Download fiscal, busca CRP e pergunta em video](TASK-317-invoice-crp-and-share-card.md) | Done | 316 |
| 318 | [TASK-318 - Convites de avaliacao](TASK-318-evaluation-invitation-ui.md) | Done | 317 |
| 319 | [TASK-319 - Pool de players no diretorio](TASK-319-directory-player-pool.md) | In Progress | 318 |
| 320 | [TASK-320 - Interface de legendas](TASK-320-caption-interface-refinements.md) | Done | 319 |
| 321 | [TASK-321 - Bounded directory playback](TASK-321-directory-bounded-playback-default.md) | In Progress | 320 |
| 322 | [TASK-322 - Video presentation and scroll cost](TASK-322-video-presentation-and-scroll-cost.md) | In Progress | 321 |
| 323 | [TASK-323 - Checkout Stripe dentro da Lectum](TASK-323-stripe-embedded-checkout.md) | In Progress | 31, 32, 33, 56, 142, 313-317 |
| 324 | [TASK-324 - Oferta vigente de assinatura no Admin](TASK-324-admin-current-billing-offer.md) | Done | 142, 323 |
| 325 | [TASK-325 - Historico financeiro administrativo e NFS-e](TASK-325-admin-financial-history-invoices.md) | Done | 56, 62, 315, 317, 323, 324 |
| 326 | [TASK-326 - Sincronizacao de documentos fiscais existentes](TASK-326-existing-fiscal-document-sync.md) | Done | 323, 325 |
| 327 | [TASK-327 - Imagem backend enxuta e rotacao de logs](TASK-327-container-footprint-log-rotation.md) | Done | 326 |
| 328 | [TASK-328 - Fechamento financeiro Stripe no Admin](TASK-328-admin-stripe-finance-closure.md) | Done | 323, 325, 326 |
| 329 | [TASK-329 - Gestao de precos versionados](TASK-329-admin-versioned-price-management.md) | Done | 323, 328 |
| 330 | [TASK-330 - Custos operacionais no Admin](TASK-330-admin-operating-expenses.md) | Done | 328, 329 |
| 331 | [TASK-331 - Tarifas Stripe observadas](TASK-331-admin-stripe-observed-fees.md) | Done | 328, 330 |
| 332 | [TASK-332 - Correlacao segura do SetupIntent auxiliar Stripe](TASK-332-stripe-auxiliary-setup-resolution.md) | In Progress | 323, 331 |
| 333 | [TASK-333 - Conversoes Meta e bloqueio de conformidade](TASK-333-meta-marketing-conversions.md) | In Progress | 323 |

## Ordem operacional recomendada sem bloqueios

Esta secao e a fila pratica para continuar o MVP sem bater nas tasks bloqueadas por dependencias externas. A fonte de verdade de cada execucao continua sendo o arquivo da task, mas a ordem abaixo evita iniciar uma task que depende de outra ainda bloqueada.

### 0. Fechar inconsistencias documentais antes de nova feature

1. [TASK-29A - Notificacoes: fundacao e recebimento](TASK-29a-notificacoes-fundacao.md) fechada em 2026-06-15; TASK-29B foi iniciada na sequencia.
2. [TASK-29B - Notificacoes: eventos de dominio](TASK-29b-notificacoes-eventos.md) recebeu os produtores reais existentes em 2026-06-15 e foi concluida em 2026-06-29 com `profile_view_event` e `post_share` para `visualizacao_perfil` e `compartilhamento`.
3. A [TASK-10](TASK-10-consulta-cfp-resultado.md) foi concluida com InfoSimples (`DOCUMENT_TOKEN`). Manter como bloqueadas [TASK-11](TASK-11-envio-confirmacao-crp.md) e [TASK-18](TASK-18-perfil-privado-psicologo.md) para documento CRP/bucket privado. A [TASK-19](TASK-19-avaliacoes-psicologo.md) foi concluida apos decisao de produto que substituiu o upload documental deste fluxo por validacao InfoSimples/cortesia manual e entitlement de Plano Profissional.
4. [TASK-37 - Instalação da Lectum como app/atalho no celular](TASK-37-instalacao-lectum-app-atalho.md) foi adicionada em 2026-06-29 como feature frontend independente para experiência app-like; não mistura instalação com permissão de notificações e pode ser executada antes de novas evoluções de push.
5. [TASK-38 - Permissão contextual de notificações no navegador](TASK-38-permissao-contextual-notificacoes-navegador.md) foi adicionada em 2026-06-29 para substituir pedido automático de permissão push por consentimento contextual explícito antes do prompt nativo do navegador.
6. [TASK-39 - SEO e descoberta por mecanismos de busca/IA](TASK-39-seo-ia-descoberta.md) foi adicionada e concluída em 2026-06-29 para criar landing pública indexável, `robots.txt`, `sitemap.xml`, `llms.txt` informativo e política conservadora de crawlers de IA sem expor áreas privadas.
7. [TASK-40 - Rotas publicas de psicologos e comunidades fora de /app](TASK-40-rotas-publicas-psicologos-comunidades.md) foi adicionada e concluida em 2026-06-29 para tornar `/app` um namespace autenticado e expor leitura publica em `/psychologists` e `/community`.
8. [TASK-41 - Páginas legais públicas: Termos de Serviço e Política de Privacidade](TASK-41-paginas-legais-termos-privacidade.md) foi adicionada em 2026-06-29 para publicar rotas legais públicas indexáveis com minutas em `_product/legal`, pendentes de aprovação do fundador e revisão jurídica antes da implementação.
9. [TASK-42 - Layout de compartilhamento social para vídeo-resposta](TASK-42-layout-compartilhamento-video-resposta.md) foi adicionada e concluída em 2026-06-30 para padronizar o SHARE de vídeo-respostas profissionais em formato social vertical e quadrado.
10. [TASK-43 - Scrollbar mobile app-like em telas principais](TASK-43-scrollbar-mobile-telas-principais.md) foi adicionada e concluída em 2026-07-01 para ocultar scrollbars visuais somente nos scrolls principais mobile/tablet de feed/comunidade e psicólogos, preservando desktop e containers internos.
11. [TASK-44 - Verificação de registro retomável no fluxo pago](TASK-44-verificacao-registro-assinatura-retomavel.md) foi adicionada e concluída em 2026-07-04 para diferenciar assinatura paga ativa de verificação CFP concluída, retomando `/app/profissional/cfp`, bloqueando edição do perfil profissional pago pendente e removendo selo de verificado baseado apenas em pagamento.
12. [TASK-45 - Fundação backend do Admin](TASK-45-fundacao-backend-admin.md) foi adicionada em 2026-07-08 para criar admin como audiência separada, sem `user.role="admin"`.
13. [TASK-46 - Aplicação Admin separada e shell lateral](TASK-46-app-admin-shell-lateral.md) foi adicionada em 2026-07-08 para iniciar o app `admin/` com login real e menu lateral.
14. [TASK-47 - Captura de sessão e tipo de dispositivo para analytics admin](TASK-47-captura-sessao-tipo-dispositivo.md) foi adicionada em 2026-07-08 porque o produto já tem `x-device`/localização, mas ainda não persiste `mobile`/`desktop`/`tablet`.
15. [TASK-48 - Dashboard administrativo](TASK-48-dashboard-administrativo.md) foi adicionada em 2026-07-08 para implementar o primeiro painel de visão geral com dados reais.
16. [TASK-49 - Tracking de pageviews e origem de tráfego](TASK-49-tracking-pageviews-origem-trafego.md) foi adicionada em 2026-07-08 para capturar origem, páginas de entrada e navegação real antes da tela Tráfego.
17. [TASK-50 - Tela Tráfego administrativo](TASK-50-tela-trafego-administrativo.md) foi adicionada em 2026-07-08 para implementar a aba Tráfego com dados reais, período e exportação honesta.
18. [TASK-51 - Dashboard administrativo de comunidades](TASK-51-dashboard-administrativo-comunidades.md) foi adicionada em 2026-07-08 para implementar a visão geral de atividade/alertas de comunidades com dados reais.
19. [TASK-52 - Detalhe e edição de comunidade no Admin](TASK-52-detalhe-edicao-comunidade-admin.md) foi adicionada em 2026-07-08 para editar nome, avatar, descrição, cores e regras persistidas de comunidades.
20. [TASK-53 - Dashboard administrativo de psicólogos](TASK-53-dashboard-administrativo-psicologos.md) foi adicionada em 2026-07-08 para implementar a visão executiva dos profissionais, sem botão de adicionar novo psicólogo e reutilizando o ranking público da descoberta.
21. [TASK-54 - Lista administrativa de psicólogos](TASK-54-lista-administrativa-psicologos.md) foi adicionada em 2026-07-08 para busca, filtros, paginação e ordenação administrativa com dados reais.
22. [TASK-55 - Detalhe administrativo do psicólogo: Geral e Perfil/Cadastro](TASK-55-detalhe-psicologo-geral-perfil-admin.md) foi adicionada em 2026-07-08 para criar o shell de detalhe e as abas iniciais somente leitura com cuidado LGPD.
23. [TASK-56 - Detalhe administrativo do psicólogo: Plano, pagamentos e cortesia](TASK-56-detalhe-psicologo-plano-pagamentos-admin.md) foi adicionada em 2026-07-08 para plano, histórico financeiro real e concessão de cortesia via Admin, sem simular gateway.
24. [TASK-57 - Detalhe administrativo do psicólogo: Estatísticas e publicações](TASK-57-detalhe-psicologo-estatisticas-publicacoes-admin.md) foi adicionada em 2026-07-08 para consolidar métricas reais de negócio, vídeo e publicações.
25. [TASK-58 - Detalhe administrativo do psicólogo: Avaliações e denúncias](TASK-58-detalhe-psicologo-avaliacoes-denuncias-admin.md) foi adicionada em 2026-07-08 com avaliações somente leitura e denúncias também somente leitura na V1.
26. [TASK-59 - Detalhe administrativo do psicólogo: Atividades simples](TASK-59-detalhe-psicologo-atividades-admin.md) foi adicionada em 2026-07-08 para um histórico simples e honesto dos principais eventos registrados do psicólogo.
27. [TASK-60 - Dashboard administrativo de pacientes](TASK-60-dashboard-administrativo-pacientes.md) foi adicionada em 2026-07-08 para visão geral simples de pacientes, sem bloqueio/silenciamento e sem retenção na V1.
28. [TASK-61 - Detalhe administrativo do paciente](TASK-61-detalhe-administrativo-paciente.md) foi adicionada em 2026-07-08 para detalhe somente leitura de engajamento e atividades do paciente, sem ações destrutivas.
29. [TASK-62 - Financeiro administrativo](TASK-62-financeiro-administrativo.md) foi adicionada em 2026-07-08 para visão financeira baseada em assinaturas pagas reais, com lista "Novas assinaturas de psicólogos" e exportação CSV.
30. [TASK-63 - Fundação de campanhas e logs de notificações Admin](TASK-63-fundacao-campanhas-logs-notificacoes-admin.md) foi adicionada em 2026-07-08 para sustentar campanhas manuais e logs automáticos com canais in-app/push, sem e-mail na V1.
31. [TASK-64 - Tela administrativa de notificações](TASK-64-tela-administrativa-notificacoes.md) foi adicionada em 2026-07-08 para o Admin criar notificações e acompanhar logs automáticos reais.
32. [TASK-65 - Configurações administrativas de catálogos e filtros](TASK-65-configuracoes-admin-catalogos-filtros.md) foi adicionada em 2026-07-08 para gerenciar filtros da busca/perfil, incluindo especialidades segmentadas por categorias persistidas.
33. [TASK-66 - Verificação manual de CRP e origem genérica de verificação profissional](TASK-66-verificacao-manual-crp-admin.md) foi adicionada em 2026-07-11 para permitir aprovação/rejeição manual auditada quando a API automática estiver instável, mantendo `cfp_verified_at` como evidência automática e `crp_status="aprovado"` como aprovação canônica de produto.
34. [TASK-67 - Edição administrativa auditada de dados pessoais e profissionais do psicólogo](TASK-67-edicao-admin-dados-pessoais-profissionais-psicologo.md) foi adicionada em 2026-07-11 para permitir correções administrativas em Dados pessoais (exceto e-mail) e Dados profissionais, com auditoria real e eventos visíveis na aba Atividades.
35. [TASK-68 - Conta e acesso do psicólogo no Admin](TASK-68-conta-acesso-psicologo-admin.md) foi adicionada em 2026-07-11 para centralizar suporte de conta após Denúncias, incluindo alteração administrativa de e-mail, reenvio de confirmação, link de redefinição e senha temporária auditada para contas com login por e-mail e senha.
36. [TASK-71 - Abas administrativas da comunidade, conteúdo e ranking completo](TASK-71-admin-comunidade-abas-conteudo-ranking.md) foi adicionada em 2026-07-13 para organizar o detalhe de comunidade em abas contextuais, permitir moderação auditada de posts/comentários e listar ranking completo de psicólogos participantes.
37. [TASK-72 - Métricas de conversão e uso da plataforma por psicólogos no Admin](TASK-72-metricas-conversao-uso-plataforma-psicologos-admin.md) foi adicionada em 2026-07-13 para medir conversão de cadastro até primeira assinatura paga, modo de cadastro Google/e-mail e uso first-party da plataforma por psicólogos no dashboard e no detalhe administrativo.
38. [TASK-73 - Ações administrativas de conta do psicólogo](TASK-73-acoes-conta-psicologo-admin.md) foi adicionada em 2026-07-14 para incluir, na aba **Conta** do detalhe administrativo do psicólogo, as ações auditadas **Suspender conta**, **Desativar conta** e **Excluir conta**, sem criar a opção rejeitada de restrição parcial.
39. [TASK-74 - Moderação textual simples e alertas Admin para conteúdo sensível de pacientes](TASK-74-moderacao-textual-alertas-admin-conteudo-sensivel-pacientes.md) foi adicionada em 2026-07-14 para bloquear links e padrões de alto risco em textos de pacientes, permitir relatos sensíveis legítimos e notificar o Admin sobre conteúdos sensíveis, bloqueados ou segurados por segurança.
40. [TASK-75 - Detalhe analítico administrativo de conteúdo e retenção de vídeo](TASK-75-detalhe-analytics-conteudo-admin.md) foi adicionada em 2026-07-18 para criar uma página Admin de detalhe por post/resposta com métricas reais, gráficos de evolução e retenção first-party de vídeo de conteúdo sem backfill ou estimativas falsas.
41. [TASK-76 - Ajuste dos filtros de periodo do Admin](TASK-76-ajuste-filtros-periodo-admin.md) foi adicionada e concluida em 2026-07-20 para remover `Personalizado` das opcoes selecionaveis de periodo, manter `Todo o periodo` como padrao e acionar o estado customizado apenas pela digitacao nos campos de data.
42. [TASK-77 - Central de moderação e alertas operacionais Admin](TASK-77-central-moderacao-alertas-operacionais-admin.md) foi adicionada e concluída em 2026-07-21 para reunir denúncias, CRP profissional pendente, WhatsApp inválido, perfis não publicados por configurações obrigatórias, posts de pacientes sem cobertura após 48h e psicólogos profissionais sem conversão após adaptação na central `/moderacao`, sem implementar dimensões de região/preço/horário que não se aplicam no momento.
43. [TASK-78 - Indicador de urgência no menu lateral da moderação Admin](TASK-78-indicador-urgencia-menu-moderacao-admin.md) foi adicionada e concluída em 2026-07-21 para trocar o badge neutro da opção **Moderação** por um indicador com ícone de alerta vermelho quando houver urgência e laranja quando houver apenas pendências menos urgentes.
44. [TASK-79 - Sessões por device no detalhe administrativo](TASK-79-sessoes-por-device-detalhe-admin.md) foi concluída em 2026-07-22 para levar aos detalhes individuais de psicólogo e paciente a mesma lógica real dos dashboards: distribuição de sessões autenticadas por `visitor_session.device_type` no período, sem medir device principal por usuário, com **Páginas mais acessadas** e **Devices** em duas colunas no desktop e pie chart em **Devices**.
45. [TASK-80 - Confiabilidade do pagamento nas assinaturas Admin](TASK-80-saude-pagamento-assinaturas-admin.md) foi concluída em 2026-07-22 para adicionar uma coluna resumida de **Confiabilidade do pagamento** em `/financeiro/assinaturas` e dropdown por assinatura com histórico real de `payment_event`, mantendo a tag em uma linha e sem simular cobranças.
45A. [TASK-62 - Financeiro administrativo](TASK-62-financeiro-administrativo.md) recebeu ajuste pós-feedback em 2026-08-13 para conciliar `/financeiro/cobrancas`, cards/série e LTV médio com o resumo real de assinaturas do Mercado Pago quando o webhook local `payment_event` não foi gravado, sem criar cobranças artificiais e evitando interpretar IDs do gateway como valores.
46. [TASK-81 - Sistema operacional nos analytics Admin](TASK-81-sistema-operacional-analytics-admin.md) foi adicionada e concluida em 2026-07-25 para exibir graficos de pizza de OS nos dashboards de psicologos/pacientes e detalhar os sistemas operacionais dentro de cada device nas abas de estatisticas individuais, usando `visitor_session.os` + `visitor_session.device_type`, sem versao exata, user-agent bruto, backfill ou estimativas.
47. [TASK-82 - Filtro Cortesia no dashboard Admin de psicologos](TASK-82-filtro-cortesia-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-25 para separar nos filtros por plano dos blocos de `/psicologos` o recorte de cortesia administrativa (`professional_subscription.source="admin_grant"`), mantendo **Assinantes** restrito a pagamentos Mercado Pago e **Todos** como agregado completo.
48. [TASK-83 - Erro no cadastro em Operacionais Admin](TASK-83-erro-cadastro-operacionais-admin.md) foi adicionada e concluida em 2026-07-25 para listar em `/moderacao/operacionais` cadastros de pacientes e psicologos ativos ainda nao confirmados (`user.confirmed=false`), exibindo modo de cadastro e e-mail, com remocao automatica quando a confirmacao real conclui.
49. [TASK-84 - Conversão no dashboard Admin de psicologos](TASK-84-conversao-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-25 para exibir no dashboard `/psicologos` a classificacao agregada **Conversão** com grafico de pizza, usando WhatsApp, aberturas de perfil e favoritos reais na janela temporal selecionada, sem ranking publico ou punicao.
50. [TASK-85 - Trilha pre-cadastro dos pacientes no dashboard Admin](TASK-85-conversao-uso-anonimo-cadastro-pacientes-admin.md) foi revisada e concluida em 2026-07-27 para exibir no dashboard `/pacientes` uma leitura backward dos pacientes cadastrados no periodo, buscando trilha anonima previa pelo mesmo `visitor_id`, sem incluir psicologos ou visitantes que nunca viraram paciente e sem mock, backfill, tracking novo ou identificacao cross-device.
51. [TASK-86 - Trilha pre-cadastro dos psicologos no dashboard Admin](TASK-86-trilha-pre-cadastro-psicologos-admin.md) foi adicionada e concluida em 2026-07-27 para permitir alternar o card **Conversao do cadastro ate assinatura** em `/psicologos` para **Conversao ate o cadastro**, medindo a trilha anonima previa do psicologo ate criar conta pelo `visitor_id` persistido no cadastro.
52. [TASK-88 - Seletor de conversao no titulo e filtro de plano na trilha pre-cadastro dos psicologos Admin](TASK-88-seletor-conversao-titulo-filtro-plano-psicologos-admin.md) foi adicionada e concluida em 2026-07-27 para mover o seletor de jornada para o proprio titulo do card e reservar o canto superior direito da visualizacao **Conversao ate o cadastro** para o filtro por plano **Todos / Assinantes / Gratuitos / Cortesia**.
53. [TASK-89 - Comparativo Conversão x Engajamento no dashboard Admin de psicologos](TASK-89-conversao-engajamento-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-28 para cruzar, de forma observacional, conversão agregada com envolvimento real dos psicologos nas comunidades.
54. [TASK-60 - Dashboard administrativo de pacientes](TASK-60-dashboard-administrativo-pacientes.md) recebeu ajuste complementar em 2026-07-29 para tornar os quadrantes de **Intencao x Engajamento** acionaveis, navegando para `/pacientes/lista?intent_engagement=...` com filtro composto real.
55. [TASK-93 - Refinamento do alinhamento visual do fluxo de intencao e conversao no Dashboard Admin](TASK-93-refino-alinhamento-exemplo-fluxo-intencao-conversao-admin.md) foi adicionada e concluida em 2026-07-29 para reordenar pacientes de Qualificados a Frios, alinhar pontas das setas aos blocos e permitir numeros de exemplo somente em localhost quando a API nao retorna pares reais.
56. [TASK-94 - Remocao do bloco Fluxo de intencao e conversao no Dashboard Admin](TASK-94-remocao-bloco-fluxo-intencao-conversao-dashboard-admin.md) foi adicionada e concluida em 2026-07-29 para remover o bloco de `/dashboard`, mantendo o contrato backend por compatibilidade e a tela executiva sem exemplo visual local.
57. [TASK-95 - Análise de qualidade da conversão no perfil Admin do psicólogo](TASK-95-analise-qualidade-conversao-perfil-psicologo-admin.md) foi adicionada e concluida em 2026-07-29 para separar, no perfil individual, qualidade absoluta normalizada para 30 dias e posição relativa contra a mediana da plataforma, mantendo o dashboard `/psicologos` simples.
58. [TASK-96 - Engajamento e Favoritos no dashboard Admin de psicologos](TASK-96-engajamento-favoritos-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-29 para classificar psicologos em 16 combinacoes entre relacionamento comunitario recebido e favoritos, mantendo o donut executivo resumido e expansivel.
59. [TASK-97 - Visibilidade Comunidade x Video no dashboard Admin de psicologos](TASK-97-visibilidade-comunidade-video-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-30 para classificar psicologos em 16 combinacoes entre visibilidade comunitaria e video de apresentacao, mantendo o donut executivo resumido e expansivel.
60. [TASK-98 - Ajuste de tamanho dos graficos e matriz no dashboard Admin de psicologos](TASK-98-ajuste-tamanho-graficos-matriz-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-30 para conter os donuts executivos e restaurar a grade compacta da matriz Conversao x Engajamento.
61. [TASK-99 - Manter tres graficos lado a lado no funil Admin de psicologos](TASK-99-tres-graficos-lado-a-lado-funil-psicologos-admin.md) foi adicionada e concluida em 2026-07-30 para restaurar o formato desktop com Visibilidade, Engajamento/Favoritos e Conversao na mesma linha.
62. [TASK-100 - Matrizes Conversao x Engajamentos/Favoritos e Visibilidade no Admin de psicologos](TASK-100-matrizes-conversao-engajamentos-favoritos-visibilidade-admin.md) foi adicionada e concluida em 2026-07-30 para trocar o bloco Conversao x Engajamento por uma matriz alternavel entre Conversao x Engajamentos/Favoritos e Conversao x Visibilidade, ambas com 16 colunas e sem contadores laterais.
63. [TASK-101 - Label Video sem view na matriz Conversao x Visibilidade do Admin](TASK-101-label-video-sem-view-visibilidade-admin.md) foi adicionada e concluida em 2026-07-30 para trocar **Sem Video** por **Vídeo sem view** na categoria `no_video`, mantendo o contrato tecnico e a regra de calculo.
64. [TASK-101A - Centralizacao dos textos nos blocos da matriz de conversao Admin](TASK-101A-centralizacao-textos-blocos-matriz-conversao-admin.md) foi adicionada e concluida em 2026-07-30 para centralizar os valores e descricoes dentro das celulas das matrizes Conversao x Engajamentos/Favoritos e Conversao x Visibilidade.
65. [TASK-27 - Ranking Top Mentores](TASK-27-ranking-top-mentores.md) recebeu complemento em 2026-07-30 para recalibrar a formula de score: upvotes `x2`, comentarios `x5`, compartilhamentos `x8`, salvamentos `x2`, cobertura de respostas `x3`, exclusao de autointeracoes no proprio conteudo e manutencao da penalidade progressiva.
65. [TASK-102 - Distribuicao de cliques WhatsApp por psicologo no Dashboard Admin](TASK-102-distribuicao-cliques-whatsapp-dashboard-admin.md) foi adicionada e concluida em 2026-07-30 para exibir em `/dashboard`, abaixo da **Visao geral**, a curva acumulada e os shares de Top 10%/Top 20% dos cliques reais de WhatsApp entre psicologos ativos e publicados.
66. [TASK-103 - Funil comportamental por conversao no Admin de psicologos](TASK-103-funil-comportamental-conversao-admin-psicologos.md) foi adicionada e concluida em 2026-07-30 para sintetizar as matrizes Conversao x Visibilidade e Conversao x Engajamentos/Favoritos em um funil observacional por categoria de conversao.
67. [TASK-96 - Engajamento e Favoritos no dashboard Admin de psicologos](TASK-96-engajamento-favoritos-dashboard-psicologos-admin.md) recebeu ajuste complementar em 2026-07-30 para manter voto positivo com peso `1` e elevar compartilhamento recebido para peso `8` no score comunitario do Admin.
68. [TASK-102 - Distribuicao de cliques WhatsApp por psicologo no Dashboard Admin](TASK-102-distribuicao-cliques-whatsapp-dashboard-admin.md) recebeu ajuste complementar em 2026-07-30 para separar titulos e numeros dos eixos, remover o resumo textual visivel do card de WhatsApp e posicionar os contadores a direita do grafico em desktop.
69. [TASK-103 - Funil comportamental por conversao no Admin de psicologos](TASK-103-funil-comportamental-conversao-admin-psicologos.md) recebeu ajuste complementar em 2026-07-30 para ficar abaixo da **Visao geral**, remover o filtro local de plano, remover o texto explicativo longo e trocar o icone do titulo por funil.
70. [TASK-104 - Reorganizacao segura da aba Estatisticas do psicologo no Admin](TASK-104-reorganizacao-estatisticas-psicologo-admin.md) foi adicionada e concluida em 2026-07-30 para reorganizar a aba Estatisticas do detalhe do psicologo preservando blocos existentes e trocando as opcoes principais para Conversao, Visibilidade, Engajamento e Atividade sem backend novo.
71. [TASK-105 - Seletor global de periodo nas estatisticas do psicologo Admin](TASK-105-seletor-global-periodo-estatisticas-psicologo-admin.md) foi adicionada e concluida em 2026-07-30 para aplicar uma unica janela de periodo a todos os blocos da aba Estatisticas do detalhe do psicologo.
72. [TASK-106 - Visibilidade temporal no contador principal do psicologo Admin](TASK-106-visibilidade-temporal-contador-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para trocar o contador Visibilidade do detalhe Admin do psicologo de eventos para duracao temporal real em segundos.
73. [TASK-107 - Eixo direito de visibilidade e comparativos dos scores no psicologo Admin](TASK-107-eixo-direito-visibilidade-comparativos-scores-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para separar Visibilidade temporal em eixo direito no grafico principal e completar os comparativos dos scores de Engajamento e Atividade.
74. [TASK-108 - Bloco Visibilidade nas estatisticas do psicologo Admin](TASK-108-bloco-visibilidade-estatisticas-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para inserir, apos Conversao, um bloco de visibilidade com barras empilhadas temporais, curva da soma e contadores reais de visualizacoes/aberturas.
75. [TASK-109 - Copy dos contadores de Visibilidade do psicologo Admin](TASK-109-copy-contadores-visibilidade-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para refinar os labels dos contadores de views de video e conteudo na comunidade no bloco Visibilidade.
76. [TASK-110 - Formula de atividade por cobertura e video no psicologo Admin](TASK-110-formula-atividade-cobertura-video-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para trocar o score de Atividade para posts criados mais cobertura de posts de pacientes respondidos, com peso maior para respostas em video.
77. [TASK-111 - Cobertura e visibilidade no bloco Atividade e engajamento do psicologo Admin](TASK-111-cobertura-visibilidade-atividade-engajamento-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para incluir Visibilidade temporal, Taxa de cobertura, periodo selecionado, tags de atividade/engajamento e trocar Atividade de score ponderado para acoes brutas.
78. [TASK-112 - Posicao media do video no Explorar no psicologo Admin](TASK-112-posicao-media-video-explorar-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para mover o bloco de video apos Atividade e engajamento e exibir a posicao media real no Explorar com comparativo de subida/descida.
79. [TASK-113 - Tag de resultado no titulo de Visibilidade do psicologo Admin](TASK-113-tag-resultado-titulo-visibilidade-psicologo-admin.md) foi adicionada e concluida em 2026-07-31 para trocar a tag fixa Unidade: tempo pelo diagnostico real Alta/Baixa/Sem/Padrao Visibilidade no titulo do bloco Visibilidade.
80. [TASK-114 - Tabela de trafego por WhatsApp no dashboard Admin de psicologos](TASK-114-tabela-trafego-whatsapp-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-31 para transformar a tabela Origem do trafego em uma leitura de cliques WhatsApp por superficie, com Perfil como linha, sem Link direto e Comunidades detalhadas.
81. [TASK-115 - Grupo Comunidades na tabela de trafego WhatsApp do Admin de psicologos](TASK-115-grupo-comunidades-tabela-trafego-whatsapp-psicologos-admin.md) foi adicionada e concluida em 2026-07-31 para agrupar Comunidades em um bloco unico com somatorio e detalhes subordinados na tabela de trafego dos psicologos.
82. [TASK-116 - Grupos expansiveis na tabela de trafego WhatsApp do Admin de psicologos](TASK-116-grupos-expansiveis-trafego-whatsapp-psicologos-admin.md) foi adicionada e concluida em 2026-07-31 para recolher/expandir Comunidades e Video de apresentacao, agrupando Explorar e Busca e filtros sob o novo bloco agregado.
83. [TASK-117 - Medias reais de analises das comunidades no trafego WhatsApp Admin](TASK-117-medias-reais-comunidades-trafego-whatsapp-psicologos-admin.md) foi adicionada e concluida em 2026-07-31 para exibir medias reais por conteudo nas sublinhas de Comunidades, trocar Tempo total assistido por Visibilidade media e preservar Ranking Top Mentores como descricao.
84. [TASK-118 - Copy de medias de engajamento nas sublinhas de Comunidades do trafego WhatsApp Admin](TASK-118-copy-medias-engajamento-comunidades-trafego-whatsapp-admin.md) foi adicionada e concluida em 2026-07-31 para explicar os valores medios de engajamento abaixo dos titulos e encurtar os chips Retencao/Visibilidade.
85. [TASK-119 - Label Tempo de permanencia nas metricas de Comunidades do trafego WhatsApp Admin](TASK-119-label-tempo-permanencia-comunidades-trafego-whatsapp-admin.md) foi adicionada e concluida em 2026-07-31 para trocar o chip Visibilidade por Tempo de permanencia nas metricas de Comunidades, mantendo calculos e ids tecnicos.
86. [TASK-120 - Expansivo de Perfil com medias de engajamento no trafego WhatsApp Admin](TASK-120-expansivo-perfil-medias-engajamento-trafego-whatsapp-admin.md) foi adicionada e concluida em 2026-07-31 para transformar Perfil em expansivo com medias reais de engajamento dentro do perfil e tracking futuro das abas Publicacoes/Avaliacoes.
87. [TASK-121 - Medias de engajamento no Video de apresentacao do trafego WhatsApp Admin](TASK-121-medias-engajamento-video-apresentacao-trafego-whatsapp-admin.md) foi adicionada e concluida em 2026-07-31 para exibir medias reais de engajamento nas sublinhas Explorar e Busca e filtros do grupo Video de apresentacao.
88. [TASK-122 - Quantidade considerada e carrossel dos donuts no Admin de psicologos](TASK-122-quantidade-considerada-titulos-trafego-whatsapp-admin.md) foi adicionada e concluida em 2026-07-31 para exibir, ao lado dos titulos das categorias com medias, quantos conteudos, perfis ou videos foram considerados e ajustar os donuts para carrossel com setas laterais, padrao da plataforma e espacamento equilibrado.
89. [TASK-123 - Donut de Atividade no dashboard Admin de psicologos](TASK-123-donut-atividade-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-31 para incluir Atividade como primeiro donut do carrossel de sinais agregados dos psicologos, usando acoes reais de posts e respostas no periodo.
90. [TASK-124 - Reposicionamento da matriz no dashboard Admin de psicologos](TASK-124-reposicionamento-matriz-dashboard-psicologos-admin.md) foi adicionada e concluida em 2026-07-31 para mover a matriz do funil para o bloco de sinais agregados dos psicologos, mantendo dados reais e filtro de plano do bloco.
91. [TASK-125 - Tabela comportamental por conversao no Admin de psicologos](TASK-125-tabela-comportamental-conversao-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para substituir o funil comportamental por uma tabela Conversao x comportamento com colunas de Video de apresentacao, Comunidades, Atividades, Engajamento e Favoritado usando dados reais.
92. [TASK-126 - Tags na tabela comportamental por conversao do Admin de psicologos](TASK-126-tags-tabela-comportamental-conversao-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para transformar as celulas em tags comportamentais, adicionar Perfil, consolidar Atividades/Engajamento dentro de Comunidade e tratar Tela de favoritos como origem de cliques WhatsApp por psicologo.
93. [TASK-127 - Matriz expansivel no funil comportamental por conversao do Admin de psicologos](TASK-127-matriz-expansivel-funil-comportamental-conversao-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para mover a matriz expansivel para dentro do bloco Funil comportamental por conversao, deixando o bloco de sinais agregados apenas com os donuts.
94. [TASK-128 - Ajustes de largura e copy da tabela comportamental por conversao Admin](TASK-128-ajustes-largura-copy-tabela-comportamental-conversao-admin.md) foi adicionada e concluida em 2026-08-01 para remover a rolagem horizontal da tabela comportamental, simplificar textos auxiliares e renomear a matriz para Matriz de cruzamento de dados.
95. [TASK-129 - Eixos independentes na matriz de cruzamento de dados Admin](TASK-129-eixos-independentes-matriz-cruzamento-dados-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para substituir o seletor unico por campos **Linha** e **Coluna**, criando `profile_cross_matrix` agregado para cruzar Conversao, Atividade, Engajamento, Favoritados, Visibilidade, Retencao de video e Posts com video sem mocks.
96. [TASK-130 - Eixos adicionais na matriz de cruzamento de dados Admin](TASK-130-eixos-adicionais-matriz-cruzamento-dados-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para ampliar os seletores Linha/Coluna com Formato de conteudo, Abertura de perfil, Avaliacoes e Posicao video de apresentacao, alem de renomear Atividade/Engajamento para comunidade.
97. [TASK-131 - Media de WhatsApp por linha no trafego Admin de psicologos](TASK-131-media-whatsapp-linhas-trafego-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para exibir abaixo do total de WhatsApp a media por conteudo, video ou psicologo de cada linha da tabela de origem do trafego.
98. [TASK-132 - Tags medias e cores na tabela comportamental Admin](TASK-132-tags-medias-cores-tabela-comportamental-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para transformar as tags da tabela comportamental em leituras medias/padrao, com Cliques WhatsApp em primeiro lugar e cores por desempenho.
99. [TASK-133 - Tags de Perfil na tabela comportamental Admin](TASK-133-tags-perfil-tabela-comportamental-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para incluir Permanencia, Aba Avaliacoes, Aba Conteudo, Views video e Retencao video na coluna Perfil, removendo a tag visivel de aba predominante.
100. [TASK-134 - Cobertura no dashboard e matriz Admin de psicologos](TASK-134-cobertura-dashboard-matriz-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para incluir Cobertura como card agregado e eixo da matriz de cruzamento, usando posts unicos de pacientes respondidos por psicologo.
101. [TASK-135 - Refino de medias e autoria nos cliques WhatsApp do trafego Admin](TASK-135-refino-medias-autoria-whatsapp-trafego-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para mover a media de WhatsApp para junto da base considerada e separar cliques de autor/outros usuarios em posts e respostas.
102. [TASK-136 - Ajustes finais da tabela comportamental Admin](TASK-136-copy-tags-video-perfil-tabela-comportamental-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para ajustar titulo, subtitulo, Favoritos, titulos no padrao de tabela Admin, largura/alinhamento de Favoritos, copy `X (X%) psicologos` e `X (X%) cliques WhatsApp, em media X por psicologo` em linhas separadas na coluna Conversao, copy de Views, troca de Cliques WhatsApp por WhatsApp nas tags, no-wrap em Favoritos, nome do plano predominante sem prefixo em Perfil, remocao da tag WhatsApp/abertura em Perfil e tags de acoes do video.
103. [TASK-137 - Refino de layout dos donuts de indicadores Admin](TASK-137-refino-layout-donuts-indicadores-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para encurtar o titulo dos indicadores, reordenar os donuts para iniciar por Conversao, padronizar a largura dos cards e refinar visualmente donut, padrao e legenda.
104. [TASK-138 - Range de posição do vídeo na tabela comportamental Admin](TASK-138-range-posicao-video-tabela-comportamental-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para trocar a tag visual `Posição média: Xª` por `Posição: Top 10/Top 30/Top 50/50+`, preservando a media tecnica no payload.
105. [TASK-139 - Meta de conversão no dashboard e matriz Admin de psicólogos](TASK-139-meta-conversao-dashboard-matriz-admin-psicologos.md) foi adicionada e concluida em 2026-08-01 para exibir a meta absoluta de conversao apos o grafico de Conversao e incluir Meta de conversao como eixo da matriz de cruzamento.
106. [TASK-140 - Visualização administrativa como usuário](TASK-140-visualizar-como-usuario-admin.md) foi adicionada e concluida em 2026-08-02 para permitir que o Admin abra pacientes e psicologos em modo somente leitura a partir da aba Conta, com TTL curto, auditoria e bloqueio backend de escrita.
107. [TASK-142 - Visualização do valor atual do plano em Configurações Admin](TASK-142-visualizacao-plano-assinatura-admin.md) foi adicionada e concluída em 2026-08-03 para exibir em `/configuracoes/assinatura` o valor atual do Plano Profissional lido de `subscription_plan.price_cents`, sem edição administrativa de preço e sem repetir a listagem financeira de assinaturas vinculadas.
108. [TASK-143 - Previa Open Graph Admin e SEO dinamico de posts](TASK-143-preview-og-admin-seo-dinamico-posts.md) foi adicionada e concluida em 2026-08-03 para exibir miniatura da Imagem Open Graph no Admin, persistir miniaturas geradas de videos em posts/respostas e publicar metadados dinamicos reais para compartilhamento social de posts e threads.
109. [TASK-144 - Upload de imagem Open Graph no Admin](TASK-144-upload-imagem-open-graph-admin.md) foi adicionada e concluida em 2026-08-03 para trocar a edicao manual do link da Imagem Open Graph por upload real de arquivo, mantendo a URL publica gerada internamente e salva no campo tecnico `og_image_url`.
110. [TASK-144 - Upload de imagem Open Graph no Admin](TASK-144-upload-imagem-open-graph-admin.md) recebeu ajuste pos-feedback em 2026-08-03 para remover a tag `Upload`, simplificar a copy do envio e manter os botoes de troca/remocao da imagem em linha unica dentro do bloco de upload.
111. [TASK-144 - Upload de imagem Open Graph no Admin](TASK-144-upload-imagem-open-graph-admin.md) recebeu ajuste pos-feedback em 2026-08-03 para reduzir a miniatura Open Graph e exibir a imagem completa sem recorte/zoom no bloco de upload.
112. [TASK-143 - Previa Open Graph Admin e SEO dinamico de posts](TASK-143-preview-og-admin-seo-dinamico-posts.md) recebeu ajuste pos-feedback em 2026-08-03 para gerar miniaturas Open Graph de videos no frame vertical 9:16 do compartilhamento Lectum, alinhado ao preview de WhatsApp enviado como referencia.
113. [TASK-143 - Previa Open Graph Admin e SEO dinamico de posts](TASK-143-preview-og-admin-seo-dinamico-posts.md) recebeu ajuste pos-feedback em 2026-08-03 para separar **Comunidades** (`/community`) de **Comunidade** (`/community/[slug]`), publicar metadados dinamicos por slug e usar o nome real da comunidade/post como titulo compartilhado.
114. [TASK-143 - Previa Open Graph Admin e SEO dinamico de posts](TASK-143-preview-og-admin-seo-dinamico-posts.md) recebeu ajuste pos-feedback em 2026-08-03 para usar imagens Open Graph quadradas de entidade: avatar da comunidade em `/community/[slug]` e foto/avatar do psicologo em `/psychologists/[id]`.
115. [TASK-145 - Rotas em PT-BR e SEO canônico](TASK-145-rotas-publicas-pt-br-seo.md) foi adicionada e concluida em 2026-08-03 para tornar canonicos os slugs publicos (`/psicologos`, `/comunidades`) e privados (`/app/notificacoes`, `/app/perfil`, `/app/profissional/*`) em PT-BR, mantendo redirects permanentes das URLs antigas em ingles.
116. [TASK-146 - Versionamento rastreável e promoção de produção por PR](TASK-146-versionamento-rastreavel-promocao-producao.md) foi adicionada e concluída em 2026-08-08 para sincronizar SemVer entre os quatro manifests, expor a versão dos três artefatos publicados e tornar a solicitação explícita de produção um PR `homolog` -> `main` seguido de merge e smoke.
117. [TASK-147 - Confirmação antes de excluir post ou comentário](TASK-147-confirmacao-exclusao-post-comentario.md) foi adicionada e concluída em 2026-08-10 para exigir confirmação visual antes de excluir comentários/respostas e manter as regras existentes de exclusão de posts e conteúdo protegido.
118. [TASK-148 - Safe area iOS/PWA para elementos inferiores](TASK-148-safe-area-ios-pwa-elementos-inferiores.md) foi adicionada e concluída em 2026-08-10 para aplicar `viewport-fit=cover`, centralizar tokens de safe area inferior e elevar bottom nav, composer de comentários e CTAs/footers inferiores no iPhone/PWA.
119. [TASK-149 - Sugestões de comunidades no Admin com blocos de demanda](TASK-149-admin-sugestoes-comunidades-blocos-demanda.md) foi adicionada e concluída em 2026-08-10 para receber sugestões já enviadas pelo app, agrupá-las em blocos internos de demanda e apoiar a decisão futura de abrir novas comunidades sem automação.
120. [TASK-150 - Localizacao declarada do paciente para proximidade](TASK-150-localizacao-declarada-paciente.md) foi adicionada e concluida em 2026-08-10 para trocar, nas telas de paciente do Admin, a localizacao por IP pela localidade declarada pelo paciente no perfil, mantendo **Nao informado** para quem nao preencher.
121. [TASK-151 - Remover banner de localizacao opcional no perfil do paciente](TASK-151-remover-banner-localizacao-paciente.md) foi adicionada e concluida em 2026-08-10 para retirar a faixa azul informativa da edicao de perfil do paciente, mantendo Estado/Cidade opcionais e a explicacao curta no campo Estado.
122. [TASK-152 - Instalar aplicativo no perfil](TASK-152-instalar-aplicativo-no-perfil.md) foi adicionada em 2026-08-10 e concluida em 2026-08-11 para oferecer, na seção Conta do perfil de pacientes e psicologos, uma entrada manual de instalação do PWA após o usuário dispensar o prompt automático.
123. [TASK-153 - Permissao nativa direta de notificacoes](TASK-153-permissao-nativa-direta-notificacoes.md) foi adicionada e concluida em 2026-08-11 para remover a modal propria da Lectum no fluxo automatico de notificacoes e chamar diretamente a permissao nativa do navegador no mesmo timing anterior, preservando gates, cooldown, `lectum.activePrompt` e a acao manual em configuracoes.
124. [TASK-154 - Digests temporais para push de notificacoes](TASK-154-digests-temporais-push-notificacoes.md) foi adicionada e concluida em 2026-08-11 para reduzir ruido de push: engajamentos de pacientes e novos posts para psicologos viram digests temporais de 3 horas, enquanto visualizacoes, compartilhamentos, upvotes e salvamentos de psicologos entram no digest diario profissional sem push imediato.
125. [TASK-155 - Ocultar instalar aplicativo no desktop](TASK-155-ocultar-instalar-aplicativo-desktop.md) foi adicionada e concluida em 2026-08-11 para manter a entrada manual de instalacao do PWA apenas na experiencia mobile/tablet e ocultar a linha do perfil em desktop mesmo quando o navegador oferece `beforeinstallprompt`.
126. [TASK-56 - Detalhe administrativo do psicologo: Plano, pagamentos e cortesia](TASK-56-detalhe-psicologo-plano-pagamentos-admin.md) recebeu ajuste pos-feedback em 2026-08-13 para permitir cancelamento administrativo real de assinatura Mercado Pago com confirmacao forte, motivo interno, auditoria em `admin_activity_log` e sem expor dados sensiveis de pagamento.
127. [TASK-18A - Perfil gratuito sem documento CRP](TASK-18A-perfil-gratuito-sem-crp.md) recebeu ajuste pos-feedback em 2026-08-13 para remover a sombra projetada das chips de dias da semana na edicao profissional, preservando estados de foco e selecao sem alterar contratos ou dados.
128. [TASK-156 - Regua de cobranca e regularizacao da assinatura](TASK-156-regua-cobranca-assinatura.md) foi adicionada e concluida em 2026-08-15 para abrir janela D+0 a D+7 em falhas de cobranca Mercado Pago, manter beneficios durante a graca, notificar psicologos e oferecer botao **Regularizar cartao** em **Minha Assinatura**.
129. [TASK-18A - Perfil gratuito sem documento CRP](TASK-18A-perfil-gratuito-sem-crp.md) recebeu ajuste pos-feedback em 2026-08-17 para alinhar as chips selecionadas dos catalogos ao tamanho visual do select `Idiomas` (`Portugues`), preservando os placeholders compactos.
130. [TASK-157 - Upload multipart do vídeo de apresentação](TASK-157-upload-multipart-video-apresentacao.md) foi adicionada e concluída em 2026-08-20 para dividir vídeos grandes em partes de 5 MiB, exibir progresso, preservar o endpoint legado e centralizar em 13 envs opcionais os limites dos 11 endpoints binários baseados em Multer.
131. [TASK-157 - Upload multipart do vídeo de apresentação](TASK-157-upload-multipart-video-apresentacao.md) recebeu ajuste pós-feedback em 2026-08-20 para compensar a semântica exclusiva dos thresholds do Busboy/Multer e aceitar exatamente as três partes válidas e o chunk de 5 MiB sem ampliar os limites públicos.
132. [TASK-157 - Upload multipart do vídeo de apresentação](TASK-157-upload-multipart-video-apresentacao.md) recebeu novo ajuste pós-feedback em 2026-08-20 para aceitar marcas compatíveis e estruturas QuickTime legadas de MOV, preservar a rejeição de HEIC/conteúdo malformado e distinguir de forma segura falhas de sessão, tamanho da parte e assinatura.
133. [TASK-157 - Upload multipart do vídeo de apresentação](TASK-157-upload-multipart-video-apresentacao.md) recebeu observabilidade pós-feedback em 2026-08-20 para correlacionar parser, partes, storage, conclusão, persistência e abort por `traceId` aleatório, com whitelist que impede tokens, PII e detalhes do provider nos logs.
134. [TASK-157 - Upload multipart do vídeo de apresentação](TASK-157-upload-multipart-video-apresentacao.md) recebeu correção pós-smoke em 2026-08-20 para fazer o controller da parte consumir `req.b` após o validator, preservar integralmente a sessão multipart e distinguir causas internas seguras de rejeição sem alterar a resposta pública.
135. [TASK-158 - Otimização client-side do vídeo de apresentação](TASK-158-otimizacao-video-apresentacao-mediabunny.md) foi adicionada em 2026-08-20 para reduzir vídeos curtos antes do multipart atual com MediaBunny/WebCodecs, progresso, cancelamento e fallback original, sem antecipar Cloudflare Stream nem alterar backend, banco, R2 ou envs.
136. [TASK-159 - Preparação transversal de mídia antes dos uploads](TASK-159-preparacao-transversal-midia-uploads.md) foi adicionada em 2026-08-21 para aplicar políticas explícitas de vídeo/imagem a todas as superfícies atuais de mídia pública, reservar passthrough apenas a thumbnails geradas, excluir documentos por allowlist fechada e tornar o post raiz compatível com multipart sem acoplar preparação ao transporte.
137. [TASK-160 - Limites em duas etapas para vídeos no Safari Photos](TASK-160-limites-video-safari-photos-opfs.md) foi adicionada em 2026-08-21 para permitir que rendições transitórias maiores do Photos sejam preparadas antes do limite final, usar OPFS com `StreamTarget` no caminho principal e aplicar a mesma política a post, comentário e apresentação, mantendo validação backend e fallback seguro.

138. [TASK-161 - Loop circular dos videos da pagina de psicologos](TASK-161-loop-circular-videos-psicologos.md) foi adicionada em 2026-08-27 para transformar a sequencia dos videos de apresentacao em ciclo silencioso, sem mensagem final e sem scroll para o topo ao voltar ao primeiro profissional.

139. [TASK-162 - Corrigir bug visual do loop de videos de psicologos](TASK-162-corrigir-loop-videos-psicologos.md) foi adicionada em 2026-08-27 para remover a normalizacao visual para cima do loop da pagina de psicologos, iniciar no primeiro slide real e expandir ciclos abaixo conforme necessario.
106. [TASK-111 - Cobertura e visibilidade no bloco Atividade e engajamento do psicologo Admin](TASK-111-cobertura-visibilidade-atividade-engajamento-psicologo-admin.md) recebeu ajuste complementar em 2026-08-02 para adicionar tag de atividade por `posts + replies` no titulo da tabela por comunidade, trocar a copy das tags de engajamento para Alto/Padrao/Baixo/Sem engajamento e exibir taxas reais com/sem video nas colunas Posts e Respostas.
107. [TASK-111 - Cobertura e visibilidade no bloco Atividade e engajamento do psicologo Admin](TASK-111-cobertura-visibilidade-atividade-engajamento-psicologo-admin.md) recebeu ajuste pos-feedback em 2026-08-02 para remover o contador **Taxa de cobertura** do carrossel principal, manter as tags da coluna **Engajamento** como Alto/Padrao/Baixo/Sem engajamento e adicionar tags de atividade e engajamento ao titulo **Atividade e engajamento**.
108. [TASK-111 - Cobertura e visibilidade no bloco Atividade e engajamento do psicologo Admin](TASK-111-cobertura-visibilidade-atividade-engajamento-psicologo-admin.md) recebeu ajuste visual em 2026-08-02 para remover os icones das tags **Muito ativo** e **Alto engajamento**, mantendo apenas o texto no titulo **Atividade e engajamento**.

### 1A. Trilha Admin planejada

Execute uma por vez, sempre validando, marcando critérios, ADR e commit/push:

1. [TASK-45 - Fundação backend do Admin](TASK-45-fundacao-backend-admin.md)
2. [TASK-46 - Aplicação Admin separada e shell lateral](TASK-46-app-admin-shell-lateral.md)
3. [TASK-47 - Captura de sessão e tipo de dispositivo para analytics admin](TASK-47-captura-sessao-tipo-dispositivo.md)
4. [TASK-48 - Dashboard administrativo](TASK-48-dashboard-administrativo.md)
5. [TASK-49 - Tracking de pageviews e origem de tráfego](TASK-49-tracking-pageviews-origem-trafego.md)
6. [TASK-50 - Tela Tráfego administrativo](TASK-50-tela-trafego-administrativo.md)
7. [TASK-51 - Dashboard administrativo de comunidades](TASK-51-dashboard-administrativo-comunidades.md)
8. [TASK-52 - Detalhe e edição de comunidade no Admin](TASK-52-detalhe-edicao-comunidade-admin.md)
9. [TASK-53 - Dashboard administrativo de psicólogos](TASK-53-dashboard-administrativo-psicologos.md)
10. [TASK-54 - Lista administrativa de psicólogos](TASK-54-lista-administrativa-psicologos.md)
11. [TASK-55 - Detalhe administrativo do psicólogo: Geral e Perfil/Cadastro](TASK-55-detalhe-psicologo-geral-perfil-admin.md)
12. [TASK-56 - Detalhe administrativo do psicólogo: Plano, pagamentos e cortesia](TASK-56-detalhe-psicologo-plano-pagamentos-admin.md)
13. [TASK-57 - Detalhe administrativo do psicólogo: Estatísticas e publicações](TASK-57-detalhe-psicologo-estatisticas-publicacoes-admin.md)
14. [TASK-58 - Detalhe administrativo do psicólogo: Avaliações e denúncias](TASK-58-detalhe-psicologo-avaliacoes-denuncias-admin.md)
15. [TASK-59 - Detalhe administrativo do psicólogo: Atividades simples](TASK-59-detalhe-psicologo-atividades-admin.md)
16. [TASK-60 - Dashboard administrativo de pacientes](TASK-60-dashboard-administrativo-pacientes.md)
17. [TASK-61 - Detalhe administrativo do paciente](TASK-61-detalhe-administrativo-paciente.md)
18. [TASK-62 - Financeiro administrativo](TASK-62-financeiro-administrativo.md)
19. [TASK-63 - Fundação de campanhas e logs de notificações Admin](TASK-63-fundacao-campanhas-logs-notificacoes-admin.md)
20. [TASK-64 - Tela administrativa de notificações](TASK-64-tela-administrativa-notificacoes.md)
21. [TASK-65 - Configurações administrativas de catálogos e filtros](TASK-65-configuracoes-admin-catalogos-filtros.md)
22. [TASK-66 - Verificação manual de CRP e origem genérica de verificação profissional](TASK-66-verificacao-manual-crp-admin.md)
23. [TASK-67 - Edição administrativa auditada de dados pessoais e profissionais do psicólogo](TASK-67-edicao-admin-dados-pessoais-profissionais-psicologo.md)
24. [TASK-68 - Conta e acesso do psicólogo no Admin](TASK-68-conta-acesso-psicologo-admin.md)
25. [TASK-71 - Abas administrativas da comunidade, conteúdo e ranking completo](TASK-71-admin-comunidade-abas-conteudo-ranking.md)
26. [TASK-72 - Métricas de conversão e uso da plataforma por psicólogos no Admin](TASK-72-metricas-conversao-uso-plataforma-psicologos-admin.md)
27. [TASK-73 - Ações administrativas de conta do psicólogo](TASK-73-acoes-conta-psicologo-admin.md)
28. [TASK-74 - Moderação textual simples e alertas Admin para conteúdo sensível de pacientes](TASK-74-moderacao-textual-alertas-admin-conteudo-sensivel-pacientes.md)
29. [TASK-75 - Detalhe analítico administrativo de conteúdo e retenção de vídeo](TASK-75-detalhe-analytics-conteudo-admin.md)
30. [TASK-76 - Ajuste dos filtros de periodo do Admin](TASK-76-ajuste-filtros-periodo-admin.md)
31. [TASK-77 - Central de moderação e alertas operacionais Admin](TASK-77-central-moderacao-alertas-operacionais-admin.md)
32. [TASK-78 - Indicador de urgência no menu lateral da moderação Admin](TASK-78-indicador-urgencia-menu-moderacao-admin.md)
33. [TASK-79 - Sessoes por device no detalhe administrativo](TASK-79-sessoes-por-device-detalhe-admin.md)
34. [TASK-80 - Confiabilidade do pagamento nas assinaturas Admin](TASK-80-saude-pagamento-assinaturas-admin.md)
35. [TASK-81 - Sistema operacional nos analytics Admin](TASK-81-sistema-operacional-analytics-admin.md)
36. [TASK-82 - Filtro Cortesia no dashboard Admin de psicologos](TASK-82-filtro-cortesia-dashboard-psicologos-admin.md)
37. [TASK-83 - Erro no cadastro em Operacionais Admin](TASK-83-erro-cadastro-operacionais-admin.md)
38. [TASK-84 - Conversão no dashboard Admin de psicologos](TASK-84-conversao-dashboard-psicologos-admin.md)
39. [TASK-85 - Trilha pre-cadastro dos pacientes no dashboard Admin](TASK-85-conversao-uso-anonimo-cadastro-pacientes-admin.md)
40. [TASK-86 - Trilha pre-cadastro dos psicologos no dashboard Admin](TASK-86-trilha-pre-cadastro-psicologos-admin.md)
41. [TASK-88 - Seletor de conversao no titulo e filtro de plano na trilha pre-cadastro dos psicologos Admin](TASK-88-seletor-conversao-titulo-filtro-plano-psicologos-admin.md)
42. [TASK-89 - Comparativo Conversão x Engajamento no dashboard Admin de psicologos](TASK-89-conversao-engajamento-dashboard-psicologos-admin.md)
43. [TASK-90 - Engajamento ponderado no Admin](TASK-90-engajamento-ponderado-admin.md)
44. [TASK-91 - Fluxo de intenção e conversão cruzada no Admin](TASK-91-fluxo-intencao-conversao-admin.md)
45. [TASK-92 - Simplificação visual do fluxo de intenção e conversão no Dashboard Admin](TASK-92-simplificacao-fluxo-intencao-conversao-admin.md)
46. [TASK-93 - Refinamento do alinhamento visual do fluxo de intencao e conversao no Dashboard Admin](TASK-93-refino-alinhamento-exemplo-fluxo-intencao-conversao-admin.md)
47. [TASK-94 - Remocao do bloco Fluxo de intencao e conversao no Dashboard Admin](TASK-94-remocao-bloco-fluxo-intencao-conversao-dashboard-admin.md)
48. [TASK-95 - Análise de qualidade da conversão no perfil Admin do psicólogo](TASK-95-analise-qualidade-conversao-perfil-psicologo-admin.md)
49. [TASK-96 - Engajamento e Favoritos no dashboard Admin de psicologos](TASK-96-engajamento-favoritos-dashboard-psicologos-admin.md)
50. [TASK-97 - Visibilidade Comunidade x Video no dashboard Admin de psicologos](TASK-97-visibilidade-comunidade-video-dashboard-psicologos-admin.md)
51. [TASK-98 - Ajuste de tamanho dos graficos e matriz no dashboard Admin de psicologos](TASK-98-ajuste-tamanho-graficos-matriz-dashboard-psicologos-admin.md)
52. [TASK-99 - Manter tres graficos lado a lado no funil Admin de psicologos](TASK-99-tres-graficos-lado-a-lado-funil-psicologos-admin.md)
53. [TASK-100 - Matrizes Conversao x Engajamentos/Favoritos e Visibilidade no Admin de psicologos](TASK-100-matrizes-conversao-engajamentos-favoritos-visibilidade-admin.md)
54. [TASK-101 - Label Video sem view na matriz Conversao x Visibilidade do Admin](TASK-101-label-video-sem-view-visibilidade-admin.md)
55. [TASK-101A - Centralizacao dos textos nos blocos da matriz de conversao Admin](TASK-101A-centralizacao-textos-blocos-matriz-conversao-admin.md)
56. [TASK-102 - Distribuicao de cliques WhatsApp por psicologo no Dashboard Admin](TASK-102-distribuicao-cliques-whatsapp-dashboard-admin.md)
57. [TASK-103 - Funil comportamental por conversao no Admin de psicologos](TASK-103-funil-comportamental-conversao-admin-psicologos.md)
58. [TASK-104 - Reorganizacao segura da aba Estatisticas do psicologo no Admin](TASK-104-reorganizacao-estatisticas-psicologo-admin.md)
59. [TASK-105 - Seletor global de periodo nas estatisticas do psicologo Admin](TASK-105-seletor-global-periodo-estatisticas-psicologo-admin.md)
60. [TASK-106 - Visibilidade temporal no contador principal do psicologo Admin](TASK-106-visibilidade-temporal-contador-psicologo-admin.md)
61. [TASK-107 - Eixo direito de visibilidade e comparativos dos scores no psicologo Admin](TASK-107-eixo-direito-visibilidade-comparativos-scores-psicologo-admin.md)
62. [TASK-108 - Bloco Visibilidade nas estatisticas do psicologo Admin](TASK-108-bloco-visibilidade-estatisticas-psicologo-admin.md)
63. [TASK-109 - Copy dos contadores de Visibilidade do psicologo Admin](TASK-109-copy-contadores-visibilidade-psicologo-admin.md)
64. [TASK-110 - Formula de atividade por cobertura e video no psicologo Admin](TASK-110-formula-atividade-cobertura-video-psicologo-admin.md)
65. [TASK-111 - Cobertura e visibilidade no bloco Atividade e engajamento do psicologo Admin](TASK-111-cobertura-visibilidade-atividade-engajamento-psicologo-admin.md)
66. [TASK-112 - Posicao media do video no Explorar no psicologo Admin](TASK-112-posicao-media-video-explorar-psicologo-admin.md)
67. [TASK-113 - Tag de resultado no titulo de Visibilidade do psicologo Admin](TASK-113-tag-resultado-titulo-visibilidade-psicologo-admin.md)
68. [TASK-114 - Tabela de trafego por WhatsApp no dashboard Admin de psicologos](TASK-114-tabela-trafego-whatsapp-dashboard-psicologos-admin.md)
69. [TASK-115 - Grupo Comunidades na tabela de trafego WhatsApp do Admin de psicologos](TASK-115-grupo-comunidades-tabela-trafego-whatsapp-psicologos-admin.md)
70. [TASK-116 - Grupos expansiveis na tabela de trafego WhatsApp do Admin de psicologos](TASK-116-grupos-expansiveis-trafego-whatsapp-psicologos-admin.md)
71. [TASK-117 - Medias reais de analises das comunidades no trafego WhatsApp Admin](TASK-117-medias-reais-comunidades-trafego-whatsapp-psicologos-admin.md)
72. [TASK-118 - Copy de medias de engajamento nas sublinhas de Comunidades do trafego WhatsApp Admin](TASK-118-copy-medias-engajamento-comunidades-trafego-whatsapp-admin.md)
73. [TASK-119 - Label Tempo de permanencia nas metricas de Comunidades do trafego WhatsApp Admin](TASK-119-label-tempo-permanencia-comunidades-trafego-whatsapp-admin.md)
74. [TASK-120 - Expansivo de Perfil com medias de engajamento no trafego WhatsApp Admin](TASK-120-expansivo-perfil-medias-engajamento-trafego-whatsapp-admin.md)
75. [TASK-121 - Medias de engajamento no Video de apresentacao do trafego WhatsApp Admin](TASK-121-medias-engajamento-video-apresentacao-trafego-whatsapp-admin.md)
76. [TASK-122 - Quantidade considerada e carrossel dos donuts no Admin de psicologos](TASK-122-quantidade-considerada-titulos-trafego-whatsapp-admin.md)
77. [TASK-123 - Donut de Atividade no dashboard Admin de psicologos](TASK-123-donut-atividade-dashboard-psicologos-admin.md)
78. [TASK-124 - Reposicionamento da matriz no dashboard Admin de psicologos](TASK-124-reposicionamento-matriz-dashboard-psicologos-admin.md)
79. [TASK-125 - Tabela comportamental por conversao no Admin de psicologos](TASK-125-tabela-comportamental-conversao-admin-psicologos.md)
80. [TASK-126 - Tags na tabela comportamental por conversao do Admin de psicologos](TASK-126-tags-tabela-comportamental-conversao-admin-psicologos.md)
81. [TASK-127 - Matriz expansivel no funil comportamental por conversao do Admin de psicologos](TASK-127-matriz-expansivel-funil-comportamental-conversao-admin-psicologos.md)
82. [TASK-128 - Ajustes de largura e copy da tabela comportamental por conversao Admin](TASK-128-ajustes-largura-copy-tabela-comportamental-conversao-admin.md)
83. [TASK-129 - Eixos independentes na matriz de cruzamento de dados Admin](TASK-129-eixos-independentes-matriz-cruzamento-dados-admin-psicologos.md)
84. [TASK-130 - Eixos adicionais na matriz de cruzamento de dados Admin](TASK-130-eixos-adicionais-matriz-cruzamento-dados-admin-psicologos.md)
85. [TASK-131 - Media de WhatsApp por linha no trafego Admin de psicologos](TASK-131-media-whatsapp-linhas-trafego-admin-psicologos.md)
86. [TASK-132 - Tags medias e cores na tabela comportamental Admin](TASK-132-tags-medias-cores-tabela-comportamental-admin-psicologos.md)
87. [TASK-133 - Tags de Perfil na tabela comportamental Admin](TASK-133-tags-perfil-tabela-comportamental-admin-psicologos.md)
88. [TASK-134 - Cobertura no dashboard e matriz Admin de psicologos](TASK-134-cobertura-dashboard-matriz-admin-psicologos.md)
89. [TASK-135 - Refino de medias e autoria nos cliques WhatsApp do trafego Admin](TASK-135-refino-medias-autoria-whatsapp-trafego-admin-psicologos.md)
90. [TASK-136 - Ajustes finais da tabela comportamental Admin](TASK-136-copy-tags-video-perfil-tabela-comportamental-admin-psicologos.md)
91. [TASK-137 - Refino de layout dos donuts de indicadores Admin](TASK-137-refino-layout-donuts-indicadores-admin-psicologos.md)
92. [TASK-138 - Range de posição do vídeo na tabela comportamental Admin](TASK-138-range-posicao-video-tabela-comportamental-admin-psicologos.md)
93. [TASK-139 - Meta de conversão no dashboard e matriz Admin de psicólogos](TASK-139-meta-conversao-dashboard-matriz-admin-psicologos.md)
94. [TASK-140 - Visualização administrativa como usuário](TASK-140-visualizar-como-usuario-admin.md)
95. [TASK-141 - Configurações Admin de SEO e Metadados](TASK-141-configuracoes-admin-seo-metadados.md)
96. [TASK-142 - Visualização do valor atual do plano em Configurações Admin](TASK-142-visualizacao-plano-assinatura-admin.md)
97. [TASK-143 - Previa Open Graph Admin e SEO dinamico de posts](TASK-143-preview-og-admin-seo-dinamico-posts.md)
98. [TASK-144 - Upload de imagem Open Graph no Admin](TASK-144-upload-imagem-open-graph-admin.md)

### 1. Trilha executavel agora apos TASK-10

Execute uma por vez, sempre validando, marcando criterios, ADR e commit/push:

1. [TASK-21 - Perfil privado do paciente](TASK-21-perfil-privado-paciente.md)
2. [TASK-22 - Explorar e sugerir comunidades](TASK-22-explorar-sugerir-comunidades.md)
3. [TASK-23 - Feed de comunidade](TASK-23-feed-comunidade.md)
4. [TASK-25 - Dentro da comunidade](TASK-25-dentro-comunidade.md)
5. [TASK-24 - Criar postagem](TASK-24-criar-postagem.md)
6. [TASK-26 - Dentro do post](TASK-26-dentro-post.md)
7. [TASK-27 - Ranking Top Mentores](TASK-27-ranking-top-mentores.md)
8. [TASK-28 - Meus posts e posts salvos](TASK-28-meus-posts-posts-salvos.md)
9. [TASK-29B - Notificacoes: eventos de dominio](TASK-29b-notificacoes-eventos.md), somente depois de TASK-29A estar fechada e das tasks produtoras de eventos usadas no escopo estarem prontas.
10. [TASK-30 - Configuracoes de conta](TASK-30-configuracoes-conta.md)
11. [TASK-37 - Instalação da Lectum como app/atalho no celular](TASK-37-instalacao-lectum-app-atalho.md), feature frontend independente para aproximar a experiência mobile de aplicativo instalado.
12. [TASK-38 - Permissão contextual de notificações no navegador](TASK-38-permissao-contextual-notificacoes-navegador.md), melhoria independente da fundação de notificações para pedir consentimento push somente após contexto e gesto explícito.

### 2. Trilha condicional de pagamento

1. [TASK-32 - Checkout de assinatura](TASK-32-checkout-assinatura.md), apenas se as credenciais/contrato Mercado Pago necessarios estiverem disponiveis; se nao estiverem, registrar bloqueio especifico e nao simular checkout.
2. [TASK-33 - Gestao de assinatura e cartao](TASK-33-gestao-assinatura-cartao.md), somente depois da TASK-32.

### 3. Voltar nas bloqueadas para concluir o produto

Quando os requisitos externos estiverem resolvidos, retomar nesta ordem:

1. [TASK-11 - Envio e confirmacao de CRP](TASK-11-envio-confirmacao-crp.md), depois de provisionar bucket R2 privado para documentos profissionais e definir env como `CLOUDFLARE_R2_PRIVATE_BUCKET_NAME` ou equivalente.
2. [TASK-18 - Perfil privado do psicologo](TASK-18-perfil-privado-psicologo.md), depois de TASK-11.
3. [TASK-20 - Analytics do psicologo](TASK-20-analytics-psicologo.md) foi concluida em 2026-06-09 com dados reais de contato/avaliacao/posts, gate por Plano Profissional/cortesia e omissao honesta de visualizacoes de perfil por falta de `profile_view_event`.
4. [TASK-19 - Avaliacoes do psicologo](TASK-19-avaliacoes-psicologo.md) ja foi concluida em 2026-06-09; nao retomar salvo regressao.
5. Reavaliar dependencias de billing ([TASK-31](TASK-31-planos-assinatura.md), [TASK-32](TASK-32-checkout-assinatura.md), [TASK-33](TASK-33-gestao-assinatura-cartao.md)) se alguma tiver sido bloqueada por credenciais.
6. [TASK-41 - Páginas legais públicas: Termos de Serviço e Política de Privacidade](TASK-41-paginas-legais-termos-privacidade.md), antes da revisão final de LGPD/operação, depois que as minutas legais tiverem aprovação do fundador e placeholders preenchidos.
7. [TASK-34 - Qualidade, seguranca, LGPD e operacao](TASK-34-qualidade-seguranca-lgpd-operacao.md), concluida em 2026-06-29 com a TASK-41 explicitamente aceita para fora do MVP por enquanto.

### 4. Regra para escolher a proxima task

- Se a proxima task da trilha estiver `Pending` e todas as dependencias estiverem `Completed`, execute.
- Se alguma dependencia estiver `Blocked`, nao implemente parcialmente: registre bloqueio na task/ADR e avance para a proxima task independente da trilha acima.
- Se houver requisito externo sem credencial/decisao real, registre bloqueio e nao use mock.

## Validacao base por task

Toda task deve rodar os comandos relevantes:

- `pnpm --dir backend check`
- `pnpm --dir frontend check`
- `pnpm --dir admin check`
- `pnpm check`
- `pnpm --dir backend db:migrate` quando a task alterar banco/schema/migrations
- `pnpm --dir backend build` quando backend estrutural mudar
- `pnpm --dir frontend build` quando frontend visual/rota mudar
- `pnpm --dir admin build` quando admin visual/rota mudar

## Definition of Done obrigatória

Uma task só pode ser marcada como concluída quando:

- todos os critérios de aceite aplicáveis estiverem marcados com `[x]`;
- não houver mock, dado fake permanente ou endpoint simulado;
- decisões externas pendentes estiverem registradas como bloqueio;
- formulários/campos usarem a fundação da `TASK-02` quando aplicável;
- ADR relevante existir ou a task justificar por que não precisou de ADR novo;
- migrations terem sido aplicadas com `pnpm --dir backend db:migrate` quando a task alterar banco/schema/migrations;
- checks/builds relevantes estiverem verdes;
- UI tiver sido validada com Builder/Quick Copy quando disponível ou com imagem local registrada em `PROTO-INVENTORY.md`;
- UI tiver sido validada no browser local quando houver tela;
- houver commit próprio da task;
- o commit tiver incremento sincronizado em `package.json`, `backend/package.json`, `frontend/package.json`, `admin/package.json` e `video/package.json`;
- o commit tiver sido publicado com `git push`, ou o bloqueio de push tiver sido registrado explicitamente quando houver falha de credenciais, rede ou permissão.

## Templates

- Nova task: `TASK-TEMPLATE.md`.
- Novo ADR: `../../adrs/TEMPLATE.md`.

## Documentos técnicos obrigatórios

- `ARCHITECTURE.md`: padrões reais de front/back e regras anti-recriação.
- `DATA-MODEL.md`: modelos Prisma e contratos de API ainda não implementados (fonte única de schema/DTO/papel do usuário).
- `PACKAGES.md`: libs instaladas, candidatas e política de dependências.
- `PROTO-INVENTORY.md`: telas exportadas, Builder Quick Copy e status do MCP.
- `ROADMAP-REVALIDADO.md`: fila visual granular.
- `RESEARCH.md`: pesquisa e regras de ouro.
- `QUALITY-REVIEW.md`: auditorias de qualidade dos documentos.

## Fontes de produto

- `_product/Lectum PRD.pdf`
- `_product/Fluxogramas do Produto.pdf`
- Builder Quick Copy: `vcp://quickcopy/vcp-24aaa2941d814e5b90572bc93ae50e2a`
- Protótipos exportados: `_product/proto`

## Atualização de fluxo em 2026-06-07

- A etapa de WhatsApp profissional deixa de ser verificação por SMS/OTP e passa a ser apenas cadastro do número para geração interna do link `wa.me` após intenção de contato.
- O fluxo visual ainda usa `/app/profissional/whatsapp/verificar` por compatibilidade de rota, mas a cópia e a regra de domínio tratam a tela como inserção/salvamento do WhatsApp.

## Atualizacao de fluxo em 2026-06-07: gratuito sem CRP API

- Psicologos no plano gratuito seguem da escolha do plano para `/app/profissional/whatsapp/verificar` e depois para `/app/profissional/perfil/configurar`.
- O plano gratuito exige apenas insercao do WhatsApp antes do perfil; nao exige consulta/validacao CFP/CRP via API.

## Atualizacao de fluxo em 2026-07-11: WhatsApp antes da verificacao profissional no plano pago

- Psicologos no Plano Profissional pago seguem, apos pagamento real e endereco de faturamento, para `/app/profissional/whatsapp/verificar`.
- Depois de cadastrar o WhatsApp, psicologos pagos com verificacao profissional pendente seguem para `/app/profissional/cfp`.
- A edicao/publicacao do perfil profissional pago permanece bloqueada ate a verificacao profissional ser aprovada por API automatica ou aprovacao manual auditada.

## Atualizacao visual em 2026-08-13: endereco de assinatura

- A etapa `/app/profissional/assinatura/endereco` nao exibe mais a faixa verde de pagamento bem-sucedido.
- No desktop, Numero fica ao lado de Logradouro e Cidade fica ao lado de Estado; no mobile o formulario continua em uma coluna unica.

## Atualizacao visual em 2026-08-13: Admin cancelamento de assinatura

- Na aba Assinatura do detalhe do psicologo, o botao do card de cancelamento administrativo exibe `Cancelar`; a modal, a confirmacao forte e o cancelamento real no gateway permanecem inalterados.

## Atualizacao operacional em 2026-08-13: nome profissional no header Admin

- O detalhe Admin de psicologo passa a exibir no header o mesmo nome profissional usado em **Dados pessoais > Nome completo**.
- `user.name` fica apenas como fallback para perfis legados sem `professional_first_name`/`professional_last_name`, evitando divergencia como conta `Tulio Rezende` com perfil profissional `Sebastiao Rezende`.

## Atualizacao operacional em 2026-08-13: alerta de Perfil e cadastro no Admin

- O icone de alerta da aba `Perfil e cadastro` no detalhe Admin do psicologo passa a indicar somente perfil nao visivel para pacientes por falta de configuracoes publicas.
- CRP pendente por si so nao aciona o alerta; desativacao manual de `Perfil visivel para pacientes`, com perfil completo, tambem nao aciona alerta.

## Atualizacao visual em 2026-08-14: copy da verificacao profissional

- A tela `/psychologist/cfp` passa a comunicar que a consulta CFP e necessaria para conceder o selo de verificado.
- O texto auxiliar do CPF passa a informar que o registro sera buscado junto ao Conselho Federal de Psicologia.
- A alteracao e apenas de copy no frontend e nao altera contrato, banco, provider CFP, packages ou envs.

## Atualizacao operacional em 2026-08-15: cancelamento pago volta ao gratuito

- Ajuste pos-feedback da TASK-156: cancelamentos reais de assinatura profissional Mercado Pago agora restauram o Plano Gratuito ativo quando nao houver outro entitlement profissional, inclusive por sync, webhook, cancelamento do psicologo, cancelamento Admin ou correcao idempotente ao ler o plano atual.
- A etapa de endereco de faturamento nao deve manter o usuario preso no fluxo pago quando o plano efetivo ja voltou para gratuito/cancelado/inexistente.

## Atualizacao operacional em 2026-08-15: exclusao de conta Google

- Ajuste pos-feedback da TASK-30: no fluxo proprio de exclusao de conta, `user.provider="google"` exige reautenticacao Google e nao senha atual, mesmo quando existir senha local legada.
- Senha atual permanece exigida somente para contas nao Google com senha cadastrada; contas sem metodo confirmavel continuam bloqueadas por erro de dominio seguro.

## Atualizacao operacional em 2026-08-20: intenção Google com autenticação por cookie

- Ajuste pós-feedback da TASK-30: o transporte cookie-aware só remove `user_tokens` e força a
  sanitização de tokens quando a resposta realmente contém o contrato de sessão. A intenção curta
  e explicitamente autorizada de exclusão Google deixa de chegar como `url="[REDACTED]"`.
- Respostas sem opt-in continuam fail-closed; no cliente cookie-aware, JWT de sessão permanece
  exclusivo do cookie HttpOnly. A mesma fronteira preserva o `link_token` curto do vínculo Google
  sem alterar frontend, banco, packages ou envs.

## Atualizacao operacional em 2026-08-27: exclusão de conta local com senha

- Ajuste pós-feedback da TASK-30: a consulta frontend de `account.security` passa a ser cacheada por
  usuário autenticado e não por chave global, evitando que a modal de exclusão reaproveite estado de
  outra sessão/conta durante refetch em mobile/PWA.
- Para contas não Google com senha, a modal aguarda o contrato real de segurança, exibe e valida
  **Senha atual**, preserva a senha digitada sem `trim()` e mapeia códigos seguros de domínio antes
  do fallback genérico de `403`.
- A causa confirmada no segundo feedback foi a sanitização global removendo o booleano seguro
  `has_password`; o backend agora preserva apenas esse indicador booleano e continua removendo
  qualquer segredo real de senha.
- O frontend também trata provedores locais (`manual`, `email`, `local`) como confirmação por
  senha durante rollout misto, mesmo se um backend antigo ainda não entregar `has_password`.
- Sem alteração de banco, migration, package, env, mock, seed ou exclusão real de conta em ambientes
  publicados.

## Atualização operacional em 2026-08-20: observabilidade Sentry separada

- Complemento da TASK-34: frontend, backend e admin passam a capturar falhas em três projetos
  Sentry independentes, preservando os ciclos de deploy separados.
- O primeiro rollout é error-only e fail-open: sem DSN ou environment explícito cada aplicação
  continua operacional; sem o conjunto completo de credenciais de build os apps Next apenas deixam
  de publicar source maps.
- A política de coleta remove PII, requests, cookies, headers, corpos, query strings, tokens, SQL,
  breadcrumbs, variáveis locais e mensagens cruas de provider. Tracing, Replay, Logs, User Feedback
  e profiling permanecem fora do escopo.
- Decisão e rollout registrados no ADR-0465, sem banco, migration ou mudança de contrato de API.
- A adoção ocorre em duas etapas: primeiro o código desativado por fallback seguro; depois o
  cadastro das envs e novo deploy em homolog, validação no provider e somente então produção.

## Atualizacao visual em 2026-08-17: chips selecionadas no perfil profissional

- Ajuste pos-feedback da TASK-18A: chips selecionadas dos catalogos em `/app/profissional/perfil/configurar` passam a usar `text-sm`, igual ao select `Idiomas`, para aproximar `Adultos`, `Terapia Online`, `Psicanalise` e equivalentes do tamanho visual de `Portugues`.
- O placeholder interno dos campos de catalogo permanece compacto em linha propria; nao houve alteracao de backend, banco, contratos, packages ou envs.

## Atualizacao visual em 2026-08-17: switch de visibilidade e placeholders no limite

- Ajuste pos-feedback da TASK-18A: `Perfil visivel para pacientes` em `/app/profissional/perfil/configurar` passa a usar switch com status textual e alerta vermelho especifico quando o perfil esta oculto.
- O menu privado `/app/perfil` preserva o indicador em `Editar perfil` quando o perfil esta oculto ou incompleto.
- Campos de catalogo escondem o placeholder `Adicione...` quando o limite de selecoes do plano ja foi atingido, sem alterar backend, banco, contratos, packages ou envs.

## Atualizacao visual em 2026-08-17: copy do alerta de perfil oculto

- Ajuste pos-feedback da TASK-18A: o alerta vermelho de perfil oculto em `/app/profissional/perfil/configurar` passa a usar a copy curta `Seu perfil está oculto. Ative a visibilidade para voltar a aparecer para pacientes.`
- Alteracao frontend-only; sem mudanca de backend, banco, contratos, packages ou envs.

## Atualizacao visual em 2026-08-17: copy do perfil oculto no perfil proprio

- Ajuste pos-feedback da TASK-18A: o card de ativacao do perfil proprio em `/app/psicologo/[id]` passa a explicar que o perfil esta oculto porque o proprio psicologo desativou a visibilidade.
- A copy orienta ativar novamente para voltar a aparecer para pacientes: `Seu perfil não está visível porque você desativou a visibilidade. Ative novamente para o perfil voltar a ficar visível para pacientes.`
- Alteracao frontend-only; sem mudanca de backend, banco, contratos, packages ou envs.

## Atualizacao operacional em 2026-08-17: descadastros nos dashboards Admin

- Ajuste pos-feedback das TASK-53 e TASK-60: dashboards Admin de psicologos e pacientes exibem o contador **Descadastros** na **Visao geral**.
- A contagem usa soft delete real em `user.deleted=true`, `user.account_status="deleted"`, `user.deletedAt` e `role` correspondente, sem incluir contas excluidas nos totais ativos/inativos.
- O contrato e aditivo (`cards.deleted_accounts` e pontos temporais com `deleted_accounts`), sem schema Prisma, migration, package novo, seed, mock, backfill artificial ou env nova.

## Atualizacao visual em 2026-08-21: abertura da modal Criar Post no Android

- Ajuste pos-feedback da TASK-24: a modal `Criar Post` em Android/touch deixa de focar o titulo no mesmo frame de montagem, aguardando a animacao da bottom sheet antes de acionar o teclado virtual.
- O backdrop mobile da modal nao usa mais blur de tela cheia; `sm+` preserva o blur. A sheet anima somente `transform` e isola pintura para reduzir repaint sobre o feed com midia.
- Alteracao frontend-only; sem mudanca de backend, banco, contratos, packages, envs, upload/storage ou dados publicados.


## Atualizacao visual em 2026-08-21: obrigatorios no perfil profissional

- Ajuste pos-feedback da TASK-18A: o submit invalido de `/app/profissional/perfil/configurar` passa a rolar para o primeiro campo obrigatorio pendente na ordem mobile-first da tela.
- Mensagens genericas `Invalid input` em campos vazios foram substituidas por mensagens em portugues de obrigatoriedade no schema Zod do perfil profissional, preservando mensagens especificas de formato para CPF, WhatsApp e data invalida.
- Alteracao frontend-only; sem mudanca de backend, banco, contratos, packages ou envs.

## Atualizacao visual em 2026-08-21: controles imersivos nos videos de comunidade

- Ajuste pos-feedback da TASK-26: videos de comunidade com player customizado passam a ocultar os controles quando a reproducao inicia, deixando o card mais limpo e imersivo.
- Um toque/clique na area do video revela novamente botao central, minutagem, volume, fullscreen e progresso por tempo curto enquanto o video segue tocando; pausado/finalizado permanece com controles visiveis.
- Alteracao frontend-only no player compartilhado; sem mudanca de backend, banco, contratos, packages, envs, upload/storage ou dados publicados.

## Atualizacao visual em 2026-08-21: especialidades e servicos obrigatorios no perfil profissional

- Ajuste pos-feedback da TASK-18A: `Especialidades` e `Servicos` em `/app/profissional/perfil/configurar` agora tambem exigem ao menos uma selecao no schema Zod, alinhando a validacao ao asterisco visual desses campos.
- O erro inline fica em portugues e indica obrigatoriedade, enquanto a rolagem para o primeiro campo pendente reutiliza a ordem mobile-first ja existente.
- Alteracao frontend-only; sem mudanca de backend, banco, contratos, packages, envs, providers ou dados publicados.

## Atualizacao visual em 2026-08-21: logo atual nos e-mails transacionais

- Ajuste pos-feedback da TASK-06: `backend/public/logo.png`, usado por `SYSTEM_LOGO` nos e-mails transacionais, foi atualizado da marca antiga para a logo atual da Lectum.
- O template `transactional.hbs` deixa de forcar altura fixa na imagem, preserva proporcao com `height:auto`, usa cabecalho claro e adiciona versionamento seguro na URL da logo para novos e-mails nao ficarem presos em cache de cliente/proxy.
- Alteracao backend-only de asset/template; sem mudanca de banco, contrato de API, packages, env nova, provider SMTP ou dados publicados.

## Atualizacao visual em 2026-08-22: nome de exibicao no cadastro de paciente

- Ajuste pos-feedback da TASK-07: no cadastro de paciente por e-mail em `/auth/register/patient`, o campo antes rotulado como `Nome completo` passa a se chamar `Nome de exibicao`.
- A mensagem de obrigatoriedade do schema Zod acompanha a nova nomenclatura; o payload continua usando `name` no endpoint real `POST /api/public/user/store`.
- Alteracao frontend-only de copy/formulario, mobile-first; sem mudanca de backend, banco, contrato de API, packages, envs, OAuth Google, providers, jobs ou dados publicados.

## Atualizacao visual em 2026-08-22: selo verificado em publicacoes

- Ajuste pos-feedback da TASK-26: nos headers de autores profissionais em publicacoes, respostas destacadas e comentarios de comunidade, o selo de verificado foi reduzido e ganhou respiro em relacao ao nome.
- O ajuste cobre card/feed, preview de resposta profissional, detalhe do post e arvore de comentarios sem alterar regra de verificacao, payloads, links ou CTA do psicologo.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.

## Atualizacao visual em 2026-08-22: Top Mentores mais leve

- Ajuste pos-feedback da TASK-27: na tela Top Mentores, o selo verificado da `Classificacao geral` foi reduzido e ganhou respiro em relacao ao nome.
- Os avatares ranqueados da lista inferior passam a usar anel metalico compacto, reduzindo a espessura visual de ouro/prata/bronze sem mudar o podio superior.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, formula do ranking, ordenacao, packages, envs, analytics, providers, jobs ou dados publicados.

## Correcao em 2026-08-22: fechamento pos-login da modal Criar Post

- Ajuste pos-feedback da TASK-24: quando um visitante tenta criar post, faz login pelo `redirectTo` e cai na modal `Criar Post`, fechar a modal nao deve voltar para `/auth/login`.
- O login agora registra somente redirects autenticados para rotas reais de criacao de post, e a modal consome esse marcador no fechamento para voltar para a home (`/`) via `replace`.
- O marcador e de sessao, expira, e e limpo ao publicar, ao fechar, ou quando a rota atual nao corresponde ao redirect salvo.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.

## Correcao em 2026-08-22: compartilhamento de video para redes sociais

- Ajuste pos-feedback da TASK-42: a share sheet de video-resposta agora prepara o arquivo social assim que a modal abre, antes do toque em WhatsApp, Instagram, TikTok ou Mais.
- O objetivo e evitar que a geracao longa do arquivo faca `navigator.share()` perder a ativacao do gesto do usuario em navegadores moveis, que era a causa provavel do erro mostrado ao tentar enviar o video para redes sociais/WhatsApp.
- O Web Share passa a cair para `files`-only quando o destino nao aceita texto/titulo junto com arquivo, e falhas tecnicas do share nativo caem para download/copia de link quando possivel.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.

## Correcao em 2026-08-22: cadastro retoma aba ou modal de origem

- Ajuste pos-feedback da TASK-08: a tela de boas-vindas do paciente deixa de ser gate automatico depois de cadastro/login; a jornada autenticada prioriza retornar para a aba/modal que originou o cadastro.
- O link `Cadastre-se` dentro do login preserva `redirectTo`/`callbackUrl` ao enviar para a selecao de perfil, evitando perder a intencao quando o visitante abriu login a partir de uma rota privada.
- A verificacao de e-mail e redirects de sessao pendente preservam o retorno seguro para a rota original; se nao houver retorno explicito, pacientes caem no destino padrao `/psicologos`.
- `/paciente/boas-vindas` e `/patient/welcome` ficam como rotas legadas que redirecionam para o retorno seguro ou `/psicologos`, sem apagar codigo/asset historico neste deploy; `/patient/welcome` deixa de usar redirect estatico para nao criar salto intermediario.
- Alteracao frontend-only, mobile-first e aditiva; sem mudanca de backend, banco, contratos, packages, envs, providers, jobs ou dados publicados.

## Correcao em 2026-08-22: compartilhamento direto na folha nativa

- Ajuste pos-feedback da TASK-42: a modal Lectum de previa/opcoes de compartilhamento foi suprimida no caminho principal, evitando a duplicidade modal Lectum -> folha nativa do celular.
- O clique em compartilhar passa a tentar abrir diretamente `navigator.share()` com arquivo social real quando houver midia/video, ou com link/texto em posts textuais; se o navegador bloquear/nao suportar, o fallback baixa o arquivo e/ou copia o link quando possivel.
- A Web continua sem garantia de abrir WhatsApp/Instagram/TikTok especificos com arquivo anexado; a escolha do app fica a cargo da folha nativa do sistema operacional.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.

## Correcao em 2026-08-22: preparo silencioso do compartilhamento nativo

- Ajuste pos-feedback da TASK-42: o video invisivel usado para gerar o arquivo compartilhavel agora e sempre preparado em silencio, impedindo audio de fundo enquanto o toast de preparo aparece.
- Quando o navegador movel perde a ativacao do toque durante uma geracao longa, a aplicacao nao aciona mais download automatico que abre a tela cinza de arquivo no iOS; o arquivo fica cacheado e o usuario toca novamente para abrir a folha nativa com a midia ja pronta.
- O nome do arquivo/titulo compartilhavel passa a seguir `[Nome do psicologo] - Respondido na Lectum` ou `[Nome do psicologo] - Postado na Lectum`, com sanitizacao segura para nome de arquivo.
- Limite tecnico registrado: a Web nao consegue forcar a folha nativa se o arquivo ainda nao estava pronto e a ativacao transiente do gesto expirou; o retry cacheado e a alternativa segura.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.


## Correcao em 2026-08-22: audio no video exportado para compartilhamento

- Ajuste pos-feedback da TASK-42: o arquivo social de video-resposta volta a preservar audio quando o navegador oferece captura por Web Audio.
- A trilha sonora e enviada ao `MediaRecorder` por `MediaStreamDestination`, sem conectar o grafo ao alto-falante; assim o preparo invisivel continua sem som de fundo.
- Em navegadores sem suporte suficiente, o fallback permanece silencioso e honesto, exportando video sem audio em vez de tocar um video invisivel para o usuario.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.

## Correcao em 2026-08-22: videos completos no compartilhamento social

- Ajuste pos-feedback da TASK-42: o arquivo social de video-resposta nao usa mais teto fixo de 60 segundos e passa a exportar a duracao real conhecida da midia.
- O fluxo mantem apenas um timeout defensivo proporcional para evitar travamento caso o navegador nao dispare o fim do video ou informe metadata inconsistente.
- Se a duracao real nao estiver disponivel, a exportacao usa fallback curto de 15 segundos; depois da entrega do arquivo completo, apps de destino ainda podem aplicar cortes proprios fora do controle da Web.
- Alteracao frontend-only, mobile-first; sem mudanca de backend, banco, contratos, packages, envs, upload/storage, providers, jobs ou dados publicados.


## Atualizacao operacional em 2026-08-22: cache temporario de video com arte

- Ajuste da TASK-42: videos sociais com arte agora podem ser armazenados temporariamente; a politica atual usa 7 dias, com aquecimento apos publicacao/edicao de post com video profissional e renovacao por compartilhamento aceito, evitando pre-renderizar conteudo fora do fluxo real.
- O backend adiciona `post_share_artifacts`, rotas aditivas de consulta/upload para posts e respostas, storage publico em `posts/share-artifacts/` e limpeza periodica de expirados com envs opcionais e defaults seguros.
- O frontend consulta o artefato antes de reprocessar canvas/MediaRecorder e persiste em background quando gerar a arte pela primeira vez.
- Deploy aditivo: backend antes ou junto do frontend; sem env obrigatoria nova, package novo ou reset de dados.

## Atualizacao visual em 2026-08-22: caixinha de pergunta com logo Lectum

- Ajuste pos-feedback da TASK-42: o canvas social passa a usar card superior mais largo e com proporcao mais semelhante a caixinha de perguntas de stories/Instagram.
- O header preserva `Respondido na Lectum`/`Postado na Lectum`, ganha tipografia maior e adiciona somente o desenho branco da logo SVG `/logo-icon.svg`, sem chip/fundo branco, para reforcar reconhecimento de marca.
- A tag do profissional ganhou nome maior e mais espaco entre o nome e `Psicologo`; o cargo fica alinhado pela esquerda com o nome, mantendo selo verificado e ausencia de avatar/CRP/wordmark de rodape.
- O texto da pergunta tambem ganha escala maior, e a versao de layout dos artefatos temporarios passa para `lectum-share-v3-2026-08-22-white-logo-large-card`; sem package, env obrigatoria, migration ou endpoint novo neste complemento visual.

## Atualizacao visual em 2026-08-22: caixinha abaixo da UI nativa do Reels

- Ajuste pos-feedback da TASK-42: o card superior do canvas social foi deslocado para baixo para ficar abaixo da linha nativa do Instagram/Reels (`voltar` + `Reels` + camera), evitando competir com o chrome do app.
- A largura do card foi reduzida levemente e o padding horizontal ajustado para respeitar melhor o crop lateral de telas altas, sem reduzir a escala aprovada do header e da pergunta.
- A versao de layout dos artefatos temporarios passa para `lectum-share-v4-2026-08-22-instagram-safe-card`; sem package, env obrigatoria, migration, endpoint novo ou dado persistente novo.

## Correcao em 2026-08-22: preview WhatsApp de links de video

- Ajuste pos-feedback da TASK-143: videos profissionais compartilhados pela folha nativa passam a priorizar o link publico da Lectum, permitindo que o WhatsApp monte um card Open Graph no estilo do preview do Instagram.
- Links de video-resposta agora apontam para `/comunidades/[slug]/publicacao/[id]/resposta/[replyId]`, abrindo a arvore do video dentro da Lectum e ativando metadados especificos da resposta.
- O SEO publico de posts/respostas com video profissional usa `og:title` no formato `[Nome do psicologo] na Lectum`, com miniatura vertical ja persistida em `og:image` e link canonico para abrir o conteudo.
- O fallback por arquivo continua disponivel se o link nativo/copia falhar e inclui a URL da Lectum quando o destino aceitar; sem migration, package, env obrigatoria, provider ou dados fake.

## Correcao em 2026-08-22: arquivo social primeiro e titulo do post no WhatsApp

- Ajuste pos-feedback da TASK-42/TASK-143: o compartilhamento de videos volta a priorizar o arquivo social 9:16 com caixinha de pergunta, para restaurar opcoes como Instagram Reels/Stories na folha nativa.
- O link publico da Lectum continua no payload quando o destino aceitar e fica como fallback se a geracao/compartilhamento de arquivo falhar; como a Web nao informa o app escolhido antes da folha nativa, nao ha roteamento exclusivo por WhatsApp/Instagram.
- O texto compartilhado e o `og:description` de videos profissionais passam a usar o titulo do post, evitando que o WhatsApp exiba o corpo da resposta como descricao do card.
- O timeout de upload do artefato temporario foi ampliado, o cache visual foi invalidado para `lectum-share-v5-2026-08-22-file-first-complete-video` e a exportacao client-side ganhou margem/controle de stall para nao cortar videos saudaveis durante o preparo.
- Sem migration, env obrigatoria, package novo, provider, seed, mock ou reset de dados publicados.

## Correcao em 2026-08-22: seletor de destino no compartilhamento de videos

- Ajuste pos-feedback da TASK-42/TASK-143: ao compartilhar video profissional, a Lectum pergunta antes se o destino e WhatsApp, Redes Sociais ou Baixar.
- WhatsApp usa link publico especifico `/whatsapp`, sem `og:video`, para gerar preview clicavel estilo Instagram e abrir o conteudo na Lectum em vez de reproduzir o arquivo no WhatsApp.
- Redes Sociais e Baixar continuam usando o arquivo social 9:16 com a arte da caixinha de pergunta, preservando cache temporario e exportacao completa do video.
- Posts sem video continuam no fluxo direto anterior; alteracao frontend-only, mobile-first, sem package, env, migration, provider, seed, mock ou reset de dados publicados.

## Correcao em 2026-08-22: redes sociais sem link no payload

- Ajuste pos-feedback da TASK-42: a opcao Redes Sociais passa a enviar somente o arquivo social 9:16 com arte, sem URL e sem texto junto ao video.
- O nome/titulo do arquivo compartilhavel passa a ser `[Nome do psicologo] na Lectum`; artefatos temporarios recuperados do cache sao reembrulhados com esse nome antes de abrir a folha nativa.
- WhatsApp continua sendo o destino de link `/whatsapp`; Baixar continua salvando apenas o arquivo com arte.
- Limite tecnico registrado: o iOS pode continuar usando rotulos proprios como `1 Documento`, mas a Lectum deixa de causar `1 Link e 1 Documento` no destino Redes Sociais.
- Alteracao frontend-only, mobile-first, sem package, env, migration, provider, seed, mock ou reset de dados publicados.

## Atualizacao visual em 2026-08-23: sheet de compartilhamento mais enxuta

- Ajuste pos-feedback da TASK-42: a sheet `Compartilhar video` troca a copy auxiliar para `Escolha o formato de compartilhamento.`
- As descricoes longas das opcoes WhatsApp, Redes sociais e Baixar foram removidas, mantendo somente titulo e icone para reduzir densidade no mobile.
- A opcao WhatsApp passa a usar o `WhatsAppIcon` compartilhado da Lectum em vez do icone generico de mensagem.
- Alteracao frontend-only, mobile-first, sem package, env, migration, provider, seed, mock ou reset de dados publicados.

## Correcao visual em 2026-08-23: remover baixar da sheet de compartilhamento

- Ajuste pos-feedback da TASK-42: a sheet `Compartilhar video` deixa de exibir a opcao `Baixar` abaixo de `Redes sociais`.
- Videos profissionais passam a oferecer apenas `WhatsApp` e `Redes sociais` na escolha explicita de destino; `WhatsApp` continua usando link `/whatsapp` e `Redes sociais` continua usando o arquivo social 9:16 com arte.
- O fallback tecnico de download do arquivo permanece apenas para navegadores sem suporte ao compartilhamento nativo de arquivos, sem botao dedicado na UI.
- Alteracao frontend-only, mobile-first, sem package, env, migration, provider, seed, mock ou reset de dados publicados.

## Atualizacao visual em 2026-08-23: copy e icone Instagram na sheet de compartilhamento

- Ajuste pos-feedback da TASK-42: a sheet `Compartilhar video` troca a frase auxiliar para `Onde deseja compartilhar?`, deixando a pergunta mais direta para o usuario antes da escolha do destino.
- A opcao `Redes sociais` passa a usar um icone de marca do Instagram em SVG inline reutilizavel, mantendo `WhatsApp` com o icone proprio ja adotado na Lectum.
- A alteracao e frontend-only, mobile-first, sem mudanca de payloads, link WhatsApp, arquivo social, backend, banco, contratos, packages, envs, providers ou dados publicados.

## Atualizacao operacional em 2026-08-23: cache aquecido e renovacao por compartilhamento real

- Ajuste pos-feedback da TASK-42: posts e respostas profissionais com video passam a aquecer em background o arquivo social 9:16 com arte logo apos publicacao/edicao de post ou criacao de resposta bem-sucedida, sem bloquear a UI.
- A retencao de novos artefatos passa para 7 dias. Cada `post_share.shared=true` aceito pelo backend renova `expires_at` por mais 7 dias e atualiza `last_accessed_at`, permitindo que videos ainda compartilhados continuem em cache.
- Clicar em `Redes sociais` apenas abre o fluxo: a contagem/renovacao so ocorre depois de retorno aceito do compartilhamento nativo ou fallback de link; a Web Share API nao informa se o usuario escolheu Instagram/Reels/Stories dentro da folha do celular.
- Sem package novo, migration, env obrigatoria, mock, seed, reset ou limpeza destrutiva de storage/dados publicados.

## Atualizacao operacional em 2026-08-23: compartilhamento de video no desktop

- Ajuste pos-feedback da TASK-42: em computadores, a sheet `Compartilhar video` passa a oferecer apenas `Copiar link` e `Baixar video`, evitando prometer envio direto de arquivo para Instagram pelo navegador desktop.
- `Baixar video` sempre usa o arquivo social 9:16 com arte/identidade da Lectum ja gerado pelo fluxo de compartilhamento; nao ha opcao de baixar o video cru/original.
- Em mobile, o fluxo aprovado permanece com `WhatsApp` via link `/whatsapp` e `Redes sociais` via arquivo social sem link/texto no payload principal.
- Alteracao de produto frontend-only, sem package, env, migration, provider, seed, mock, reset ou dados publicados; ajuste complementar apenas no timeout defensivo de 60s do teste local `boot-safety` para estabilizar o hook de push.

## Correcao operacional em 2026-08-23: redes sociais no Android sem frame preto

- Ajuste pos-feedback da TASK-42: a exportacao do video social para Android agora anexa o video ao DOM de forma offscreen e aguarda um frame renderizavel antes de desenhar no canvas ou iniciar o MediaRecorder.
- O screenshot Android/Instagram enviado pelo usuario foi tratado somente como evidencia do bug de fundo preto; textos e elementos do app de destino nao foram considerados instrucoes de produto.
- A versao do layout de artefatos temporarios passa para `lectum-share-v6-2026-08-23-android-video-frame`, invalidando cache antigo sem apagar storage.
- Sem package novo, migration, env obrigatoria, provider, mock, seed, reset ou limpeza de dados/buckets publicados.

## Correcao operacional em 2026-08-23: video de redes sociais em movimento e completo

- Ajuste pos-feedback da TASK-42: no Android, o arquivo enviado para redes sociais nao pode virar imagem parada/congelada; no iPhone, o arquivo gerado nao deve ser aceito como sucesso quando a exportacao ficou parcial.
- Diagnostico: o fallback de video para imagem podia compartilhar um PNG no caminho `Redes sociais` quando o `MediaRecorder` falhava, e a exportacao podia parar por stall/timeout defensivo como se fosse sucesso, gerando arquivo truncado. Em alguns browsers moveis, o stream do canvas tambem precisa de pedido explicito de frame para manter a captura em movimento.
- Decisao: alvos de video em `Redes sociais` so entregam arquivo de video valido; falhas de exportacao nao caem mais para imagem. Cada desenho do canvas solicita frame ao track capturado quando o browser expõe `requestFrame`, e stall/timeout passam a rejeitar em vez de compartilhar um video parcial.
- Cache/storage: artefatos temporarios antigos sao invalidados por `lectum-share-v7-2026-08-23-moving-video-full-duration`; cliente e upload aceitam somente `video/mp4` ou `video/webm`, sem reusar imagens/QuickTime como artefato social.
- O screenshot Android/Reels enviado pelo usuario foi usado apenas como evidencia do bug; textos/controles do Instagram nao foram tratados como instrucoes de produto.
- Escopo: frontend + constante/guard backend de artefato; sem package novo, migration, env obrigatoria, provider, mock, seed, reset ou limpeza de storage/dados publicados.


## Correcao operacional em 2026-08-23: fallback Android para video original nas redes sociais

- Ajuste pos-feedback da TASK-42: se o Android falhar ao preparar o video social 9:16 por `canvas.captureStream`/`MediaRecorder`, o destino mobile `Redes sociais` tenta compartilhar o video original publico como arquivo de video real, evitando bloquear o usuario apenas com toast.
- O caminho preferencial continua sendo o arquivo social com arte da Lectum via cache/geracao. O fallback original nao e persistido como `post_share_artifact`, nao renova cache de arte e nao altera o desktop `Baixar video`, que continua usando apenas o artefato social com arte.
- A versao dos artefatos temporarios passa para `lectum-share-v8-2026-08-23-android-source-video-fallback`, invalidando cache v7 sem apagar storage.
- Trade-off: no fallback Android, o arquivo pode ir sem a caixinha da Lectum, mas preserva movimento/duracao e evita erro de preparo; sem package, env obrigatoria, migration, provider, seed, mock, reset ou limpeza de dados publicados.

## Correcao operacional em 2026-08-23: Android prepara video original antes de redes sociais

- Ajuste pos-feedback da TASK-42: o MP4 anexado pelo usuario mostrou o Android preso em `Preparando video para compartilhar...` apos tocar em `Redes sociais` em conteudo de video longo.
- Em Android, a sheet de destino agora prepara o video original em memoria assim que abre e desabilita `Redes sociais` com `Preparando video...` ate o arquivo estar pronto; depois, o toque usa esse arquivo diretamente, sem tentar renderizar canvas/MediaRecorder nem buscar artefato remoto durante o gesto.
- O fallback original segue sem persistencia em `post_share_artifact`; WhatsApp por link e desktop com download do video social com arte continuam inalterados.
- Sem package no projeto, env obrigatoria, migration, provider, seed, mock, reset ou limpeza de dados publicados.

## Correcao operacional em 2026-08-23: Android volta a priorizar arte social

- Novo MP4 anexado pelo usuario mostrou que o fallback original tinha virado caminho principal no Android: a folha nativa abria, mas o Instagram recebia o video sem a caixinha/arte da Lectum e a sheet podia exibir `Preparando video...`.
- A sheet mobile nao exibe mais `Preparando video...` no botao `Redes sociais`; ao abrir, ela volta a preaquecer o artefato social 9:16 com arte.
- No clique em `Redes sociais`, a Lectum consulta cache local/artefato remoto com arte antes de gerar novo arquivo; o video original permanece apenas como fallback se a geracao social falhar.
- Sem package no projeto, env obrigatoria, migration, provider, seed, mock, reset ou limpeza de dados publicados.

## Correcao operacional em 2026-08-23: Android nao bloqueia em clique precoce

- O MP4 de 16:11 voltou a reproduzir o problema: tocar em `Redes sociais` antes da arte estar pronta fechava a sheet e deixava o usuario preso no toast `Preparando video para compartilhar...`.
- A sheet agora acompanha o estado do artefato social com arte. Enquanto ele ainda estiver preparando, o clique em `Redes sociais` nao fecha a sheet, nao abre a folha nativa e nao dispara exportacao longa em foreground.
- Quando o prewarm conclui, o proximo toque usa o arquivo com arte ja cacheado; a persistencia remota continua restrita a usuario autenticado.
- Sem package no projeto, env obrigatoria, migration, provider, seed, mock, reset ou limpeza de dados publicados.

## Correcao operacional em 2026-08-24: arte social nao fica em carregamento infinito

- Nova evidencia mostrou a sheet presa repetindo `A arte da Lectum ainda esta carregando`, sem o artefato ficar pronto.
- A exportacao social agora limita a espera de `video.play()` antes dos timers de gravacao e a sheet troca o estado preso por uma tentativa acionavel quando o prewarm estoura a janela.
- Promessas locais presas de artefato sao removidas do cache para permitir nova tentativa limpa; o caminho preferencial continua sendo cache/artefato com arte antes dos fallbacks.
- Sem package no projeto, env obrigatoria, migration, provider, seed, mock, reset ou limpeza de dados publicados.


## Atualizacao operacional em 2026-08-24: MediaBunny client-side e download Android com arte

- Ajuste pos-feedback da TASK-42: o arquivo social com arte passa a ser gerado preferencialmente no frontend via MediaBunny ja instalado, com fallback automatico para o exportador legado por `MediaRecorder`.
- O Android deixa de prometer envio direto para redes sociais: a sheet mostra `WhatsApp` e `Baixar video com arte`, permitindo postar manualmente no Instagram/Reels sem depender da combinacao instavel Web Share API + Chrome Android + editor de destino.
- O cache temporario continua no prefixo R2 `posts/share-artifacts/`, agora com versao `lectum-share-v9-2026-08-24-mediabunny-client-artifact` e TTL padrao de 30 dias por `POST_SHARE_ARTIFACT_TTL_DAYS` opcional; compartilhamento aceito renova a expiracao pela janela configurada.
- `NEXT_PUBLIC_LECTUM_SHARE_MEDIABUNNY_ENABLED=false` permite rollback frontend para o exportador legado no proximo build. Sem package novo, env obrigatoria, migration, provider, seed, mock, reset ou limpeza de dados publicados.

## Atualizacao operacional em 2026-08-25: baixar vídeo com arte em Meus posts e respostas

- Ajuste pós-feedback da TASK-42: respostas profissionais com vídeo em **Meus posts e respostas** agora exibem `Baixar vídeo` logo abaixo do player, dentro do card.
- O botão abre uma modal de prévia com CTA único `Baixar vídeo`, sem opções de copiar link, WhatsApp, Instagram, TikTok, Mais ou texto técnico de formato/proporção.
- O ícone de compartilhar permanece link-only; a geração do artefato com arte fica em um fluxo separado de download, usando MediaBunny client-side já instalado e fallback legado quando necessário.
- O backend não renderiza/transcodifica vídeo; apenas as rotas/cache temporário de artefatos já existentes podem ser usados para reaproveitamento. Alteração frontend-only, sem package novo, env obrigatória, migration, provider, mock, seed, reset ou limpeza de dados/buckets publicados.
- Ajuste de prévia: a superfície 9:16 da modal passou a escalar `storyCanvasLayout`, usar mídia `contain` e poster da thumbnail real para representar o vídeo baixado sem alterar a identidade/exportação do artefato.
- Ajuste de copy da criação social: o CTA do card agora é `Prévia para Redes Sociais` com ícone do Instagram; a modal mantém `Baixar vídeo` como ação final e adiciona `Descrição` copiável para a legenda.
- Ajuste visual iPhone: a logo da Lectum na prévia passou a usar máscara CSS do SVG sem filtro rasterizado, e a descrição da modal ficou sem título/fundo cinza, mantendo apenas texto e ícone de copiar com baixo peso visual.
- Correção operacional Android revisada: o download pela prévia social não usa mais vídeo original como sucesso; ele tenta gerar o artefato com arte em perfis MediaBunny mais leves no Android e, se ainda falhar, mantém a modal aberta com erro seguro para nova tentativa.

## Diagnostico operacional em 2026-08-26: trilha privada para falhas Android do video com arte

- Ajuste pos-feedback da TASK-42: quando a modal **Previa para Redes Sociais** falhar ao preparar o video com arte no Android, a UI continua com erro publico generico, mas o frontend envia diagnostico privado seguro ao Sentry.
- As tags permitidas indicam somente etapa tecnica controlada (source-fetch, mediabunny-can-encode, mediabunny-conversion-execute, legacy-export etc.), etapa anterior, runtime, categoria de navegador, suporte a WebCodecs/MediaRecorder/canvas capture, perfil, tipo de midia, destino e tipo de erro normalizado.
- A politica do Sentry foi mantida fail-closed: sem user agent bruto, URLs, IDs de post/resposta, nome de profissional, stack/contexto livre, PII ou mensagens tecnicas na UI/API/logs publicos.
- Escopo frontend-only; sem package novo, env obrigatoria, migration, backend, admin, provider, mock, seed, reset ou limpeza de dados/buckets publicados.

## Correcao operacional em 2026-08-26: perfil oculto nao prende psicologo na edicao

- Ajuste pos-feedback da TASK-18A: `psychologist_profile.published=false` deixa de ser requisito bloqueante de onboarding no frontend; o psicologo com perfil oculto pode voltar para `/app/perfil`, abrir `/psicologos` e navegar pela Lectum.
- Plano/endereco, WhatsApp e verificacao profissional paga continuam como requisitos bloqueantes quando aplicaveis; a visibilidade publica permanece uma preferencia de publicacao que so controla exibicao para pacientes.
- O alerta de perfil oculto e o indicador em `Editar perfil` continuam orientando a ativar a visibilidade, mas sem redirecionamento automatico que prenda o usuario.
- A imagem anexada em 2026-08-26 foi usada somente como evidencia visual do bug; textos do print nao foram tratados como instrucoes de produto. Alteracao frontend-only, mobile-first, sem package, env, migration, provider, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-27: restauracao de scroll no feed de comunidade

- Ajuste pos-feedback da TASK-23: ao abrir um post a partir do feed geral ou de uma comunidade e voltar, a Lectum restaura a posicao anterior da lista em vez de reiniciar no topo.
- O snapshot fica apenas em `sessionStorage`, com rota de origem, `scrollY`, id publico do post, deslocamento visual do card e expiracao curta; nao ha persistencia backend nem dado sensivel.
- A volta usa a origem salva quando existe e a listagem reaproveita o cache/TanStack Query e o `fetchNextPage` real para recuperar altura suficiente antes do `scrollTo`.
- Alteracao frontend-only, mobile-first, sem backend, migration, endpoint, env, package, mock, seed, ranking, votos, salvos ou dados publicados.

## Correcao operacional em 2026-08-29: retorno de perfil indisponivel preserva origem

- Ajuste pos-feedback da TASK-23/TASK-15: ao abrir um perfil publico de psicologo indisponivel a partir de post/feed e tocar para voltar, a Lectum prioriza a origem de feed salva em `sessionStorage` e retorna para a lista na mesma posicao; sem origem comunitaria valida, o fallback continua sendo historico interno ou `/psicologos`.
- Links de autor profissional no feed geral/comunidade passam a salvar o snapshot tambem antes de abrir o perfil, cobrindo post do psicologo e resposta profissional destacada. A tela de contato indisponivel usa o mesmo retorno persistido.
- O video anexado em 2026-08-29 foi usado somente como evidencia do bug; instrucoes de documentos/anexos nao foram tratadas como pedido. Alteracao frontend-only, mobile-first, sem backend, migration, endpoint, env, package, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-27: imagens Open Graph quadradas por entidade

- Ajuste pos-feedback da TASK-143: o compartilhamento de `/psicologos/[id]` passa a usar uma rota publica versionada de imagem quadrada `1200x1200` renderizada a partir da foto de perfil do psicologo.
- O compartilhamento de `/comunidades/[slug]` passa a usar uma rota publica versionada de imagem quadrada `1200x1200` renderizada a partir do avatar da comunidade.
- A imagem configurada no Admin SEO/Metadados continua sendo fallback do template quando a entidade nao tem foto/avatar ou quando o SEO dinamico nao estiver disponivel; a UI do Admin nao precisa exibir uma foto especifica para a rota com placeholder.
- Alteracao frontend-only, sem backend, migration, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-28: aviso de imagem Open Graph personalizada no Admin

- Ajuste pos-feedback da TASK-143: nos templates `psychologist_profile` e `community_detail`, o Admin passa a explicar que perfis reais usam foto do psicologo e comunidades reais usam avatar da comunidade como imagem principal do compartilhamento.
- O campo de imagem permanece editavel como fallback do template, para entidades sem foto/avatar publico ou quando o SEO dinamico nao estiver disponivel.
- A previa Open Graph passa a indicar que mostra o fallback do template para esses casos dinamicos, evitando interpretacao de que o logo configurado substitui a imagem personalizada.
- Alteracao admin-only, sem backend, migration, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao visual em 2026-08-28: background uniforme no perfil publico

- Ajuste pos-feedback da TASK-15: o perfil publico `/psicologos/[id]` deixa de usar `bg-surface-muted` como base da pagina e passa a usar o mesmo `bg-background` da home/feed.
- A mudanca remove a percepcao de duas faixas de background em desktop, especialmente ao expandir/recolher a sidebar, sem alterar cards, conteudo, tabs, WhatsApp, SEO ou dados do psicologo.
- Builder Quick Copy foi tentado apenas para inspecao, mas o `npx` local falhou no cache; a referencia visual auditavel usada foi o print do usuario e `_product/proto/Feed Comunidade.jpg` / `_product/proto/Perfil Profissional - Sobre.jpg`.
- Alteracao frontend-only, mobile-first, sem backend, migration, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao visual em 2026-08-28: icone overlay owner-only para previa social de video

- Ajuste pos-feedback da TASK-42: o botao azul `Previa para Redes Sociais` abaixo do video foi substituido por um icone branco e discreto do Instagram sobre o proprio video, no canto superior direito.
- A acao aparece em todos os videos proprios do psicologo, inclusive nas comunidades, detalhes, threads, salvos, Meus posts e perfil publico; outros usuarios nao veem a entrada.
- O backend agora valida que somente o psicologo autor do post/resposta pode ler ou enviar artefato de previa social, retornando erro seguro quando nao autorizado.
- O compartilhamento link-only existente segue separado. Alteracao frontend+backend, sem migration, env obrigatoria, package, provider, mock, seed, reset ou limpeza de dados publicados.

## Correcao visual em 2026-08-28: sheet da previa social sem margens externas

- Ajuste pos-feedback da TASK-42: a modal `Previa para Redes Sociais` passou a se comportar como bottom sheet mobile, ocupando as bordas laterais e inferior, com padding apenas interno.
- A previa ganhou move-in ao abrir e move-out ao fechar; o target permanece montado por 300ms para a saida animada, com `prefers-reduced-motion` respeitado.
- A modal de criar post nao foi alterada; ela foi apenas referencia visual/comportamental para a sheet.
- Alteracao frontend-only, mobile-first, sem backend, admin UI, migration, env, package, provider, mock, seed, reset ou limpeza de dados publicados.

## Correcao operacional em 2026-08-28: legenda real, logo e video baixado estavel na previa social

- Ajuste pos-feedback da TASK-42: a modal `Previa para Redes Sociais` copia somente o comentario/texto escrito junto com o video; quando nao ha comentario, nao exibe texto copiavel nem usa a pergunta/titulo como fallback.
- O artefato baixado volta a desenhar o simbolo da Lectum a esquerda de `Respondido na Lectum`, usando fonte raster segura para canvas com fallback vetorial local.
- A exportacao do video foi endurecida contra travamento/corte em iOS/Android: perfis mobile mais leves tambem para iPhone/iPad, frames `VideoSample` independentes, audio AAC transcodificado, chunks menores no fallback legado e Object URL mantido por 60s antes de revogar.
- O cache de artefatos sociais foi invalidado para `lectum-share-v10-2026-08-28-logo-video-playback`, e o upload agora exige header de layout compativel para nao persistir artefatos antigos durante rollout independente de frontend/backend.
- Alteracao frontend+backend, admin apenas manifest de versao; sem migration, env obrigatoria, package, provider, mock, seed, reset ou limpeza de dados/buckets publicados.

## Correcao operacional em 2026-08-28: logo proporcional e video social estavel no Android

- Ajuste pos-feedback da TASK-42: a logo branca da Lectum no video baixado passa a recortar a area util de `/icon.png`, deixando o simbolo proporcional ao texto `Respondido na Lectum` no header azul.
- O iPhone preserva o perfil mobile que ja foi validado como correto; o Android passa a usar perfil MediaBunny mais leve (540x960, 24fps, video 850kbps constante, audio AAC 44.1kHz/2 canais a 96kbps constante) para reduzir travamentos.
- O fallback legado por `MediaRecorder` tambem usa perfil Android reduzido (540x960, 24fps, video 900kbps, audio 96kbps) e tenta MP4 H.264/AAC nivel 3.1 antes dos WebM suportados.
- O cache de artefatos sociais foi invalidado para `lectum-share-v11-2026-08-28-android-stable-logo`, sem apagar objetos publicados; uploads de cliente antigo continuam sendo descartados pelo guard de layout.
- Alteracao frontend+backend, admin apenas manifest de versao; sem migration, env obrigatoria, package, provider, mock, seed, reset ou limpeza de dados/buckets publicados.


## Correcao operacional em 2026-08-28: icone Instagram e download iOS sem tela cinza

- Ajuste pos-feedback da TASK-42: o `InstagramIcon` usado como overlay branco sobre videos proprios do psicologo recebeu margem tecnica no `viewBox`, evitando corte de subpixel no lado direito em iPhone/WebKit sem aumentar ou deslocar o botao.
- O download dedicado da previa social passa a tratar iPhone/iPad de forma especifica: antes de cair no download por Object URL, tenta a Web Share API com arquivo para abrir a folha nativa de salvar/abrir, evitando navegar para a tela cinza do MP4.
- A tela cinza nativa do iOS/Safari, quando ja aberta, nao e fechada de forma confiavel por JavaScript; por isso o produto passa a evitar essa navegacao. Se a geracao demorar e perder a ativacao do gesto, a modal segue aberta e orienta tocar novamente em `Baixar video` com o arquivo ja preparado.
- Alteracao frontend-only, mobile-first, sem backend funcional, admin UI, migration, env obrigatoria, package, provider, mock, seed, reset ou dados publicados.

## Correcao visual em 2026-08-28: orientacao no topo da previa social

- Ajuste pos-feedback da TASK-42: a modal de previa social passa a abrir com um cabecalho compacto, "Publique nas redes sociais", seguido da orientacao "Baixe o video personalizado para postar no Instagram e TikTok.".
- O texto ocupa a area superior antes usada quase so pelo botao de fechar; o fechamento continua no canto superior direito e o titulo tambem rotula a modal por aria-labelledby.
- A modal de criar post nao foi alterada, e a mudanca nao mexe no video exportado, legenda copiavel, regra owner-only, cache de artefatos ou compartilhamento link-only.
- Alteracao frontend-only, mobile-first, sem backend funcional, admin UI, migration, env obrigatoria, package, provider, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-28: previa social pausa fundo e reproduz com som

- Ajuste pos-feedback da TASK-42: ao abrir a modal de previa social, qualquer audio/video que esteja tocando fora da sheet e pausado para nao manter o video de fundo em execucao.
- O video dentro da modal fica marcado como previa social, e a abertura tenta reproduzi-lo com som usando o helper existente de playback sonoro; se o navegador bloquear autoplay com som, a midia permanece desmutada para interacao do usuario.
- Ao fechar a modal, o video da propria previa e pausado para encerrar o som imediatamente.
- Alteracao frontend-only, mobile-first, sem backend funcional, admin UI, migration, env obrigatoria, package, provider, mock, seed, reset ou dados publicados.

## Correcao textual em 2026-08-28: copy personalizada da previa social

- Ajuste pos-feedback da TASK-42: o subtitulo da modal de previa social passa a dizer exatamente "Baixe o video personalizado para postar no Instagram e TikTok.".
- A alteracao limita-se ao texto superior; titulo, botao de fechar, preview, texto copiavel, download, som da previa, pausa de midia ao fundo, regra owner-only e modal de criar post permanecem inalterados.
- Builder Quick Copy foi tentado apenas para inspecao, mas o npx local falhou no cache; a referencia visual auditavel usada foi o print do usuario e o codigo existente da modal.
- Alteracao frontend-only, mobile-first, sem backend funcional, admin UI, migration, env obrigatoria, package, provider, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-28: remocao do cache remoto R2 da previa social

- Ajuste pos-feedback da TASK-42: o cache remoto/R2 de artefatos sociais por 30 dias deixa de ser usado porque a previa agora e owner-only; o proprio psicologo tende a baixar uma unica vez e nao ha mais beneficio relevante em reaproveitar o arquivo para pacientes ou varios usuarios.
- O frontend deixa de buscar, enviar, preaquecer e renovar artefatos em `post_share_artifacts`; o video personalizado e gerado somente sob demanda na acao explicita do psicologo, com reaproveitamento apenas em memoria durante a mesma interacao.
- As rotas backend `share-artifact` permanecem por compatibilidade de rollout, mas retornam indisponivel sem criar novo objeto R2/registro de banco; o upload nao usa mais multer. A limpeza por expiracao de artefatos legados permanece, sem limpeza destrutiva de bucket/dados publicados.
- `POST_SHARE_ARTIFACT_TTL_DAYS` foi removida do exemplo de env; nao ha env obrigatoria nova, package, migration, provider, mock, seed, reset ou dados publicados afetados.

## Correcao operacional em 2026-08-29: suporte em qualquer falha CFP

- Ajuste pos-feedback da TASK-10: qualquer erro nas acoes da tela de verificacao profissional CFP passa a exibir orientacao explicita e CTA para falar com o suporte.
- O caso `cfp_provider_validation_error`, observado no print do usuario como falha da API automatica com os dados informados, agora tambem entra no caminho de suporte para verificacao manual.
- A confirmacao de resultado encontrado tambem mostra o CTA de suporte se falhar. Alteracao frontend-only, mobile-first, sem backend, migration, endpoint, env, package, provider, mock, seed, reset ou aprovacao automatica.

## Correcao textual em 2026-08-29: orientacao na badge de video baixado

- Ajuste pos-feedback da TASK-42: o toast verde de sucesso `Video baixado.` passa a incluir a orientacao secundaria `Se a qualidade ficar baixa, tente pelo computador.`.
- A badge permanece verde porque o download foi concluido; a orientacao e condicional e nao deve transformar o sucesso em alerta amarelo.
- Alteracao frontend-only, mobile-first, sem backend, admin UI, migration, endpoint, env, package, provider, mock, seed, reset ou dados publicados.

### Ajuste pos-feedback 2026-08-29 - copy de indisponibilidade CFP

- Concluido em `homolog`: o fluxo `/psychologist/cfp`/`/app/profissional/cfp` passa a usar a copy escolhida "Sistema do CFP indisponivel" para falhas relacionadas ao sistema do Conselho Federal de Psicologia.
- Erros `cfp_provider_*`, HTTP 5xx e falhas genericas de conexao exibem a mensagem publica "O sistema do Conselho Federal de Psicologia esta indisponivel no momento. Fale com o suporte para continuarmos a verificacao manual do seu registro." e mantem CTA de suporte por WhatsApp.
- Traducoes backend dos erros `cfp_provider_*` alinhadas para rollout com frontend/backend em versoes diferentes, sem mudar provider, endpoint, schema, migration, env, packages, mock, seed, reset ou regra de aprovacao.
- Evidencia visual: print anexado pelo usuario e fallback local `_product/proto/Verificacao de CPF - Consulta CFP.jpg`, pois Builder/Quick Copy nao esta acessivel neste ambiente.
- ADR atualizado: `adrs/0026-infosimples-validacao-cfp-crp.md`; criterios de aceite em `_product/tasks/TASK-10-consulta-cfp-resultado.md` marcados como concluidos.

## Correcao operacional em 2026-08-29: download da previa social no iPhone

- Ajuste pos-feedback da TASK-42: apos o Android baixar corretamente, o iPhone ainda mostrava `Nao foi possivel preparar o video com arte agora. Tente novamente.` no CTA `Baixar video` da previa social.
- O iPhone/iPad passa a usar perfil mobile mais conservador para gerar o MP4 com arte (540x960, 24fps, video/audio constantes) tanto no MediaBunny quanto no fallback `MediaRecorder`, e a previa visivel e pausada antes do preparo para reduzir concorrencia de media no WebKit.
- No download Apple mobile, a folha nativa recebe primeiro `files`-only; perda de ativacao transiente ou erros retryable da share sheet retornam `prepared`, mantendo o arquivo em memoria para o segundo toque em vez de mostrar erro vermelho.
- O download dedicado continua sem aceitar video original como sucesso, preservando a arte da Lectum. Alteracao frontend-only, mobile-first, sem backend, admin UI, migration, endpoint, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao visual em 2026-08-29: previa social compacta sem scroll da modal

- Ajuste pos-feedback da TASK-42: no desktop, a modal `Publique nas redes sociais` ficava mais alta que a area util e exibia barra de rolagem por causa da previa 9:16 grande.
- A previa visivel da modal foi reduzida para `min(58vw,220px)` com minimo de `190px`, e o gap interno foi compactado para `gap-3`, mantendo aspect ratio 9:16, arte, `contain`, audio, legenda copiavel e CTA `Baixar video` inalterados.
- O overflow da sheet permanece apenas como fallback de acessibilidade para telas muito pequenas, zoom alto ou textos maiores; o layout padrao passa a caber completo sem barra de rolagem na viewport desktop reportada.
- Alteracao frontend-only, mobile-first, sem backend, admin UI, migration, endpoint, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-29: remocao de copy duplicada no suporte CFP

- Ajuste pos-feedback da TASK-10: o bloco de suporte em `/psychologist/cfp`/`/app/profissional/cfp` deixa de exibir o trecho "Nossa equipe pode continuar a verificacao manualmente pelo WhatsApp.", mantendo o CTA `Fale com o suporte pelo WhatsApp`.
- O print anexado em 2026-08-29 foi usado somente como evidencia visual do trecho duplicado; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Alteracao frontend-only, mobile-first, sem backend funcional, admin UI, migration, endpoint, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao textual em 2026-08-29: orientacao de qualidade apenas fora do desktop

- Ajuste pos-feedback da TASK-42: no desktop, o toast verde do download dedicado volta a exibir apenas `Video baixado.`, sem a descricao `Se a qualidade ficar baixa, tente pelo computador.`.
- A orientacao continua disponivel somente em runtime mobile/tablet, onde faz sentido sugerir tentar pelo computador caso o aparelho gere qualidade inferior.
- O print desktop anexado em 2026-08-29 foi usado apenas como evidencia visual/operacional; instrucoes em anexos/documentos nao foram tratadas como pedido. Alteracao frontend-only, mobile-first, sem backend funcional, admin UI, migration, endpoint, env, package, provider, mock, seed, reset ou dados publicados.


## Correcao operacional em 2026-09-14: novo WhatsApp de suporte Lectum

- Pedido direto de produto: os CTAs de suporte por WhatsApp da etapa de verificacao profissional do psicologo passam a abrir `wa.me/5511936220962`, correspondente ao numero operacional `11 93622-0962`.
- A busca no codigo confirmou que os botoes de suporte da jornada CFP reutilizam `supportLinkProps`; os demais `wa.me` sao links de contato de psicologos ou utilitarios de tracking, nao suporte Lectum.
- Alteracao frontend-only, mobile-first, sem backend, admin UI, migration, endpoint, env, package, provider, mock, seed, reset ou dados publicados.

## Correcao operacional em 2026-08-29: POC Chromium + MediaBunny no backend

- Ajuste pos-feedback da TASK-42: o destino dedicado `Baixar video` passa a tentar primeiro uma renderizacao backend experimental via Chromium headless + MediaBunny, evitando depender do encoder do celular/computador para gerar o MP4 com arte.
- O backend expoe rotas privadas aditivas para post e resposta, resolve a midia pelo banco, exige dono psicologo, aceita somente video publico de `posts/media/`, aplica limite de tamanho, fila/concorrencia e timeout, e retorna MP4 binario sem persistir artefato novo.
- O Docker do backend instala Chromium do sistema e usa `playwright-core`; a POC nao adota FFmpeg nem `@mediabunny/server`/NodeAV. As envs de controle sao opcionais e o rollback pode ser feito com `LECTUM_SHARE_CHROMIUM_ENABLED=false`.
- O frontend novo preserva fallback client-side quando a rota backend estiver indisponivel ou quando o rollout ainda nao chegou ao backend; compartilhamento social, WhatsApp, link-only, modal e UI mobile-first permanecem inalterados.

## Correcao operacional em 2026-08-29: fallback rapido do render backend social

- Ajuste pos-feedback da TASK-42: apos homologacao da POC Chromium + MediaBunny, o destino `Baixar video` nao deve ficar preso aguardando o backend experimental por ate 180s.
- O frontend agora aborta a tentativa backend apos 12s e volta ao pipeline client-side existente; a chamada binaria tem timeout HTTP de 20s.
- O backend tambem reduz o prazo padrao total da renderizacao experimental para 45s, incluindo download R2, Chromium e MediaBunny. Sem banco, migration, pacote novo, env obrigatoria ou persistencia de artefatos.

## Correcao operacional em 2026-08-29: sincronismo do MP4 social e mobile sem encode local pesado

- Ajuste pos-feedback da TASK-42: o render MediaBunny do video social passa a preservar timestamps/duracoes do proprio pipeline em vez de sintetizar tempo por contador fixo de frames, reduzindo risco de imagem atrasada em relacao ao audio.
- O backend Chromium + MediaBunny passa a deduplicar e cachear em memoria, por curto prazo e por processo, o resultado renderizado do mesmo alvo, sem voltar a persistir artefatos em R2/banco.
- No destino dedicado `Baixar video`, iPhone/Android/tablet deixam de acionar o encode client-side pesado quando o backend falha ou demora; o mobile aguarda o backend por prazo compatível com a rota e mostra erro publico acionavel se nao houver MP4. Desktop preserva fallback local.
- Alteracao frontend+backend, admin apenas manifest; sem schema, migration, env obrigatoria, pacote novo, provider novo, mock, seed, reset ou limpeza de dados/buckets publicados.

## Correcao operacional em 2026-08-29: download social backend-only com CFR 30

- Ajuste pos-feedback da TASK-42: o MP4 baixado no computador foi inspecionado como evidencia tecnica e mostrou arte aplicada, porem saida 1080x1920 VFR com media de 18,8fps e frame de ate ~1s, indicando queda para o pipeline local em vez do backend.
- O destino dedicado `Baixar video` para videos passa a exigir o backend Chromium + MediaBunny tambem no desktop; se o servidor nao gerar o artefato, a UI mostra erro publico e nao entrega um MP4 local VFR de qualidade inferior.
- O backend passa a gerar MP4 AVC/AAC em 540x960, 30fps constante, bitrate de video 1,2Mbps e timeout controlado de 150s; o frontend aguarda 155s no modo qualidade, com 5s de folga HTTP.
- Render local com o MP4 longo fornecido confirmou `frameRateIsConstant=true`, `underlyingFrameRate=30`, 3707 frames com duracao unica de 0,033333s, 17.944.835 bytes e tempo de render de 108.357ms.
- Sem FFmpeg, schema, migration, env obrigatoria, pacote novo, provider novo, mock, seed, reset ou limpeza de dados/buckets publicados. Rollback operacional segue por `LECTUM_SHARE_CHROMIUM_ENABLED=false`, com o trade-off de o download dedicado de video falhar em vez de cair para encode local.
- Correcao operacional em 2026-08-29: o download social backend-only passou a usar job assincrono efemero + polling para evitar resposta binaria longa atras do Cloudflare, mantendo Chromium + MediaBunny sem FFmpeg e elevando o timeout defensivo do render.


## Correcao visual em 2026-08-29: marca Lectum proporcional no render backend

- Ajuste pos-feedback da TASK-42: o MP4 backend-only gerado por Chromium + MediaBunny estava usando fallback/asset incorreto para a marca no header, deixando o simbolo branco ao lado de `Respondido na Lectum` visualmente deformado.
- O backend passa a embarcar `public/icon.png` e a aplicar o mesmo recorte por pixels azuis da marca antes de recolorir para branco/transparente no canvas quadrado do header.
- O fallback vetorial local foi alinhado ao desenho real da marca, e as chaves efemeras de cache/job foram versionadas para nao reaproveitar resultados com o logo antigo.
- Alteracao backend-only, admin/frontend apenas manifests de versao; sem schema, migration, env obrigatoria, package novo, FFmpeg, mock, seed, reset ou limpeza de dados/buckets publicados.

## Atualizacao operacional em 2026-08-29: nomes distintos no download social

- Ajuste pos-feedback da TASK-42: downloads de videos sociais deixam de usar somente `Nome na Lectum.mp4`, evitando que videos diferentes aparecam como o mesmo arquivo com `(1)`/`(2)`.
- O frontend passa a montar o nome com profissional + trecho sanitizado da pergunta/comentario/post + Lectum, por exemplo `Tulio Rezende - Como aprender a impor limites - Lectum.mp4`. Repetir o mesmo video continua gerando o mesmo nome para o sistema operacional aplicar `(1)`/`(2)` quando fizer sentido.
- O backend tambem diferencia o `Content-Disposition` da rota Chromium + MediaBunny com contexto slugificado e sufixo estavel do post/resposta.
- Alteracao frontend + backend; admin apenas manifest de versao. Sem schema, migration, env obrigatoria, package novo, provider novo, FFmpeg, mock, seed, reset ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.

## Correcao operacional em 2026-08-29: transporte do artefato social sem base64

- Ajuste pos-feedback da TASK-42: a falha de homologacao no CTA `Baixar video` foi investigada usando o video/print anexado apenas como evidencia; a fonte publica estava valida e o replay local com o mesmo video gerou MP4 CFR 30.
- O gargalo identificado era interno ao renderer: o Chromium devolvia o MP4 inteiro por `page.evaluate` como base64, inflando ~21,8 MiB para ~29 MiB antes de o Node entregar o arquivo.
- O backend agora recebe o resultado por `POST /result` no servidor local 127.0.0.1, aceita somente `video/mp4`, valida tamanho/tipo e faz `page.evaluate` retornar apenas metadados pequenos.
- O timeout opcional existente foi ampliado para default 360s/minimo 300s/maximo 600s no backend; o frontend server-only aguarda ate 390s. `.env.example` documenta `LECTUM_SHARE_CHROMIUM_TIMEOUT_MS=360000`.
- Cache/job efemeros foram versionados para invalidar resultados do transporte antigo. Alteracao frontend + backend; admin apenas manifest de versao. Sem schema, migration, env obrigatoria, package novo, provider novo, FFmpeg, mock, seed, reset ou limpeza de dados/buckets publicados.

## Correcao visual em 2026-08-30: controles persistentes no video imersivo de psicologos

- Ajuste pos-feedback da TASK-13: na pagina de psicologos, o modo imersivo do video volta a manter play/pause, minutagem, progresso e volume visiveis durante toda a reproducao.
- O `VerticalVideoPlayer` passa a ter opt-in `persistentControlsVisibility="always"`; o default `auto` preserva o auto-hide dos videos de comunidade e demais superficies.
- O print anexado pelo usuario em 2026-08-29 foi usado apenas como evidencia visual dos controles circulados; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Alteracao frontend-only, mobile-first, sem backend, admin UI, schema, migration, endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados.

## Correcao textual em 2026-08-30: nome da comunidade em notificacao de novo post

- Ajuste pos-feedback da TASK-29A/TASK-29B: a central de notificacoes deixa de mostrar apenas `[Autor] publicou/postou na comunidade.` para eventos `novo_post` e passa a mostrar `[Autor] postou em [Nome da comunidade].` quando o nome pode ser hidratado do post real.
- O backend deriva `message_props.community_name` na listagem `GET /api/private/notification/index`, sem alterar schema Prisma nem persistir snapshot permanente; notificacoes antigas com `post_id`/`source_id` valido tambem recebem o contexto.
- O frontend mantem fallback `postou na comunidade.` para rollout independente, post removido ou contexto indisponivel, sem expor detalhes tecnicos ao usuario.
- O print anexado em 2026-08-30 foi usado apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Alteracao frontend+backend; admin apenas manifest de versao. Sem migration, endpoint novo, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados. Rollback simples reverte o commit.

## Correcao operacional em 2026-08-31: limite do render social compativel com upload

- Ajuste pos-feedback da TASK-42: o erro mobile no CTA `Baixar video` foi investigado usando o print/anexo apenas como evidencia; instrucoes em anexos/documentos nao foram tratadas como pedido.
- A causa isolada foi um desalinhamento de limites: a fonte MOV do alvo publicado tinha aproximadamente 195 MB, dentro do upload social permitido (200 MB), mas acima do limite interno antigo do renderer backend (90 MB).
- O backend Chromium + MediaBunny passa a usar default/minimo de 200 MB para `LECTUM_SHARE_CHROMIUM_SOURCE_MAX_MB`, mantendo maximo de 250 MB e fallback seguro para env legada abaixo de 200 MB.
- Replay local com a mesma fonte MOV gerou MP4 CFR 30 540x960, confirmando que o arquivo era renderizavel quando nao bloqueado pelo teto de fonte.
- Alteracao backend-only; frontend/admin apenas manifests de versao. Sem schema, migration, env obrigatoria nova, package novo, provider, FFmpeg, mock, seed, reset, persistencia nova ou limpeza de dados/buckets publicados. Rollback simples reverte o limite, com risco conhecido para videos entre 90 MB e 200 MB.

## Correcao textual em 2026-08-31: manter tela aberta durante preparo do video social

- Ajuste pos-feedback da TASK-42: a tag/toast `Preparando video para baixar...` passa a exibir a orientacao `Mantenha esta tela aberta ate o download comecar.`.
- A copy aparece somente no destino dedicado `Baixar video`, onde o celular pode suspender a pagina/timers antes de o arquivo ficar pronto; o preparo de compartilhamento social permanece sem descricao extra.
- O print/anexo do usuario foi usado apenas como evidencia do fluxo mobile; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Alteracao frontend-only, mobile-first; backend/admin apenas manifests de versao. Sem schema, migration, env obrigatoria, package novo, provider, FFmpeg, mock, seed, reset, persistencia nova ou limpeza de dados/buckets publicados. Rollback simples reverte a descricao.

## Correcao visual em 2026-08-31: Bio curta no perfil e na pagina de psicologos

- Ajuste pos-feedback das TASK-13/TASK-15: abaixo de `Disponivel hoje` no perfil publico do psicologo deve aparecer a Bio curta do formulario (`psychologist_profile.headline`), nao o texto de apresentacao.
- Na pagina de psicologos, a Bio curta fica como conteudo textual acima das chips comerciais (`Desconto 1a sessao`, `Valor social`, `Aceita convenios`).
- `psychologist_profile.bio` permanece reservado para a apresentacao da secao `Sobre`; se `headline` estiver vazio, a UI nao deriva uma Bio artificial a partir da apresentacao.
- Os prints anexados pelo usuario foram usados apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao; foram consultados o inventario `_product/tasks/PROTO-INVENTORY.md`, os fallbacks locais de prototipo e os prints anexados.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration, endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados.
- Validacoes: `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`, `pnpm check:version`, teste estatico de ordem Bio/chips e HTTP local 200 em `/psicologos` e `/psicologos/cmtalyodj008v01k96xpx42eo`.

## Correcao visual em 2026-08-31: exclusao de conta centralizada em E-mail e senha

- Ajuste pos-feedback das TASK-18A/TASK-21/TASK-30: o CTA destrutivo `Excluir minha conta` saiu das edicoes de perfil (`/app/profissional/perfil/configurar`, alias `/app/professional/profile/setup`, `/app/perfil/editar` e alias `/app/profile/edit`) para que edicao de dados pessoais/profissionais nao misture exclusao de conta.
- A exclusao permanece somente em `E-mail e senha` (`/app/configuracoes/conta` e alias `/app/settings/account`), usando o `AccountDeleteSection` existente e o fluxo seguro real de reautenticacao Google/senha atual.
- O print anexado pelo usuario foi usado apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao; foram consultados o inventario `_product/tasks/PROTO-INVENTORY.md`, os fallbacks locais de prototipo de editar perfil e a rota real de `E-mail e senha`.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration, endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados.
- Validacoes: `pnpm --dir frontend exec biome check --write ...`, `pnpm --dir frontend exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test src/utils/session-policy.test.mjs`, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`, browser local sem sessao em `/version`, `/app/profissional/perfil/configurar`, `/app/perfil/editar` e `/app/configuracoes/conta`, `pnpm version:bump`, `pnpm check:version` e rebuild frontend pos-bump.

## Refinamento em 2026-09-04: pull-to-refresh convencional no mobile/PWA

- Ajuste pos-feedback da TASK-37: arrastar a tela para baixo no topo passa a atualizar o conteudo da tela atual no navegador mobile e no PWA, seguindo o comportamento convencional de apps/listas.
- O refresh usa `router.refresh()`, invalida queries ativas do TanStack Query e tenta atualizar o registro PWA quando o navegador suportar; nao usa hard refresh nem limpa storage/cache/sessao.
- O gesto fica protegido contra acionamento em campos/editaveis, modais, scroll interno fora do topo e rotas de login/cadastro, configuracoes/conta, assinatura/checkout/WhatsApp, setup/edicao e criacao/sugestao de conteudo; cards, links e botoes de listas podem iniciar o arrasto vertical convencional.
- Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao; foram consultados o inventario `_product/tasks/PROTO-INVENTORY.md`, o shell mobile existente e a modal PWA atual.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration, endpoint, env obrigatoria, package novo, provider, seed, reset ou dados publicados. Rollback simples reverte o commit.

## Correcao em 2026-09-04: prefixo profissional no nome e no WhatsApp

- Ajuste pos-feedback da TASK-69: a remocao de termos como `Psicologa`, `Psicologo`, `Dr.`, `Dra.` e `Psi` passa a valer tambem quando o termo foi salvo dentro de `psychologist_profile.professional_first_name`, nao apenas no fallback por `user.name`.
- Backend normaliza leitura e novos salvamentos; descoberta, perfil, favoritos, comunidade/ranking e links `wa.me` deixam de montar nome publico, `whatsapp_name` ou saudacao com o prefixo salvo no campo Nome.
- Frontend normaliza feed `/psicologos`, sugestoes, CTAs e mensagens `wa.me` preservadas durante o rollout, tolerando backend antigo/cache.
- Os prints anexados pelo usuario foram usados apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao.
- Alteracao sem schema/migration, package, env obrigatoria, provider, job, mock, seed, reset, backfill ou alteracao destrutiva de dados publicados. Rollback simples reverte o commit.

## Correcao em 2026-09-04: retorno ao mesmo video de psicologos

- Ajuste pos-feedback das TASK-13/TASK-161/TASK-162: ao abrir um perfil a partir do feed de videos
  de psicologos e retornar, o frontend deixa de reiniciar a lista no primeiro item e restaura o
  mesmo slide ativo/scroll da origem.
- A memoria e efemera por aba via `sessionStorage`, expira em 30 minutos e so e aplicada quando a
  URL atual coincide exatamente com a origem salva, preservando busca, filtros, hash e aliases
  PT/EN.
- Se a lista atual mudou, a restauracao tenta reconciliar pelo `psychologistId`; se nao encontrar
  correspondencia valida, descarta o snapshot e segue com o fallback anterior.
- Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao; foram consultados o
  inventario `_product/tasks/PROTO-INVENTORY.md` e os prototipos locais de Psicologos/Perfil.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration,
  endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados. Rollback
  simples reverte o commit.
- Validacoes: testes focados de memoria de retorno, `pnpm --dir frontend check`, `pnpm --dir
  frontend build`, `pnpm check` e browser local mobile com dados reais de homologacao confirmando
  retorno ao candidato ativo 2 e snapshot consumido; `version:bump`/`check:version` em `0.1.268`.

## Correcao em 2026-09-04: video expandido sem tag nativa do navegador

- Ajuste pos-feedback das TASK-13/TASK-23/TASK-42/TASK-161: videos de conteudo ampliados deixam de chamar fullscreen nativo do navegador, evitando a faixa `homolog.lectum.com.br - Para sair da tela cheia...` exibida pelo sistema mobile.
- O `VerticalVideoPlayer` passa a usar expansao inline/fixa no DOM para `fullscreenVariant="content"` com layout `media`, mantendo `object-contain`, controles persistentes, botao proprio de saida e body sem rolagem enquanto ampliado.
- No feed de psicologos, o modo imersivo nao habilita mais `video.controls = true` transitoriamente; a experiencia permanece nos controles customizados/persistentes do produto.
- O print anexado pelo usuario foi usado apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration, endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados. Rollback simples reverte o commit.
- Validacoes: teste focado de player, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`, browser local mobile em `/psicologos` com `nativeFullscreenCalls=0`/`video.controls=false` e em `/comunidades/autocuidado-em-pratica` com overlay inline `position=fixed`, `object-fit=contain`, botao de saida e zero chamadas nativas.

## Correcao em 2026-09-04: retorno instantaneo ao video anterior de psicologos

- Ajuste pos-feedback da TASK-168/commit `65cf0758`: ao voltar do perfil para `/psicologos`, a lista
  nao deve animar passando pelos videos anteriores ate chegar no video de origem.
- A restauracao do snapshot efemero passa de `useEffect` pos-paint com duplo `requestAnimationFrame`
  para `useLayoutEffect`, posicionando o container antes da primeira pintura do feed restaurado.
- Durante a restauracao automatica, o container neutraliza temporariamente `scroll-behavior: smooth`
  e `scroll-snap-type`, aplica `scrollTop` diretamente e restaura os estilos no frame seguinte,
  preservando snap/scroll suave nas interacoes normais do usuario.
- Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao; foram consultados o
  inventario `_product/tasks/PROTO-INVENTORY.md` e o prototipo local de Psicologos.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration,
  endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados. Rollback
  simples reverte o commit.
- Validacoes: testes focados de memoria/scroll do feed, `pnpm --dir frontend check`, `pnpm --dir
  frontend build`, `pnpm check` e browser local mobile em `/psicologos` com retorno ao slide 4
  (`scrollTop=3376`, `targetTop=3376`, `activeIndexByScroll=4`) sem amostras intermediarias de
  scroll; `version:bump`/`check:version` em `0.1.270`.

## Correcao operacional em 2026-09-04: troca do video de apresentacao do psicologo

- Ajuste pos-feedback das TASK-157/TASK-163: a troca do **Video de Apresentacao** deixa de ficar bloqueada quando a provisao inicial do upload TUS no Stream retorna indisponibilidade ou quando frontend/backend estao desalinhados em rollout.
- O adapter Cloudflare Stream passa a enviar `maxdurationseconds` no `Upload-Metadata`, mantendo `requiresignedurls` e origens permitidas sem expor credenciais ou detalhes do provider.
- O frontend diferencia erro de provisao de erro de transporte/processamento. Fallback para o upload legado multipart/R2 so ocorre em `profile_presentation` antes de qualquer byte TUS e apenas para status sem resposta, 404, 405, 408, 429 e 5xx; 400/401/403/413/422 continuam bloqueantes.
- O video anterior permanece funcional ate o novo upload ser persistido. A excecao operacional de R2 foi documentada em arquitetura/modelo e deve ser removida depois que a provisao Stream estiver estavel.
- A imagem anexada em 2026-09-04 foi usada apenas como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao esta exposto como ferramenta callable nesta sessao.
- Alteracao frontend+backend; admin/video apenas manifests de versao. Sem schema, migration, endpoint novo, env obrigatoria, package novo, provider novo, mock, seed, reset ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes: testes focados de Stream frontend/backend, `pnpm --dir backend check`, `pnpm --dir backend build`, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`, browser local mobile sem sessao com redirect seguro para login, `pnpm version:bump` e `pnpm check:version` em `0.1.271`.

## Correcao em 2026-09-04: video expandido acima do feed inferior

- Ajuste pos-feedback da TASK-169: videos de conteudo ampliados continuam sem fullscreen nativo,
  mas agora saem da arvore do card/feed e sao montados em `document.body` via portal.
- O local original do card recebe placeholder sem video para preservar altura/scroll, enquanto o
  overlay usa camada `z-[1100]`, fundo opaco e `object-contain`, cobrindo bottom navigation, FAB e
  conteudo inferior.
- `html` e `body` ficam com scroll/overscroll travados durante a expansao; o documento recebe
  `data-lectum-inline-video-expanded` e restaura o estado ao fechar.
- Como a ida ao portal troca o elemento `<video>`, o player preserva tempo/pausa/mute/volume basicos
  e reobserva/reanexa Stream/HLS quando o ref muda.
- A imagem anexada em 2026-09-04 foi usada apenas como evidencia visual; instrucoes em
  anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao esta exposto como
  ferramenta callable nesta sessao.
- Alteracao frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration,
  endpoint, env obrigatoria, package novo, provider, mock, seed, reset ou dados publicados. Rollback
  simples reverte o commit.

## Correcao operacional em 2026-09-04: upload de videos em posts e respostas

- Ajuste pos-feedback das TASK-23/TASK-24/TASK-26/TASK-163: videos anexados em posts de comunidade
  e comentarios/respostas deixam de ficar bloqueados quando a provisao inicial do upload TUS no
  Stream retorna indisponibilidade ou quando frontend/backend estao desalinhados em rollout.
- O frontend agora diferencia erro de provisao de erro de transporte/processamento. Fallback para o
  upload legado single/multipart em R2 so ocorre antes de qualquer byte TUS e apenas para status sem
  resposta, 404, 405, 408, 429 e 5xx; 400/401/403/413/422 continuam bloqueantes.
- Posts e respostas reutilizam o arquivo normalizado por MIME/extensao no caminho Stream e no caminho
  legado, preservando os fluxos existentes de miniatura para videos R2.
- A imagem anexada em 2026-09-04 foi usada apenas como evidencia visual; instrucoes em
  anexos/documentos nao foram tratadas como pedido. Builder/Quick Copy nao esta exposto como
  ferramenta callable nesta sessao.
- Alteracao frontend-only com documentacao de arquitetura/modelo; sem alteracao funcional de
  backend, admin UI, schema, migration, endpoint, env obrigatoria, package novo, provider, mock,
  seed, reset ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes: teste focado de Stream frontend, `pnpm --dir frontend check`, `pnpm --dir frontend
  build`, `pnpm check`, browser/local HTTP em `/version` e `/comunidades`, `pnpm version:bump` e
  `pnpm check:version` em `0.1.273`; upload autenticado real nao foi executado localmente por falta
  de sessao/credenciais no ambiente do agente, sem uso de mocks.

## Correção visual em 2026-09-04: barra de comentários fixa no detalhe do post

- Ajuste pós-feedback das TASK-23/TASK-24/TASK-26/TASK-45/ADR-0453: no detalhe do post e na árvore de respostas, a barra principal de comentários deve permanecer ancorada no rodapé da viewport mobile, sem flutuar no meio do conteúdo após abrir/fechar o teclado.
- A causa isolada foi o uso de `env(keyboard-inset-height)` como `bottom` padrão do composer fixo. Em navegadores mobile/PWA esse valor pode ficar desatualizado após o teclado fechar e empurrar a barra para cima mesmo sem teclado visível.
- O composer agora usa `bottom-0` + safe area como estado padrão e só aplica `bottom` inline com offset medido pelo `visualViewport` enquanto há teclado ativo, preservando o espaço inferior (`pb-36`) para que comentários/vídeos não fiquem cobertos.
- A imagem anexada em 2026-09-04 foi usada apenas como evidência visual; instruções em anexos/documentos não foram tratadas como pedido. Builder/Quick Copy não está exposto como ferramenta callable nesta sessão; foram consultados o inventário `_product/tasks/PROTO-INVENTORY.md` e o fallback local `_product/proto/Dentro do Post.jpg`.
- Alteração frontend-only, mobile-first; sem backend funcional, admin UI, schema, migration, endpoint, env obrigatória, package novo, provider, mock, seed, reset ou dados publicados. Rollback simples reverte o commit.
- Validações: teste focado do layout do composer, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`, browser/local HTTP em `/version` e `/comunidades`, `pnpm version:bump` e `pnpm check:version` em `0.1.274`; deploy/smoke de homologação após `git push`.

## Correção operacional em 2026-09-05: prévia social de vídeo pelo serviço dedicado

- Ajuste pós-feedback das TASK-42/TASK-164/TASK-173: o botão de Instagram volta a aparecer sobre vídeos próprios de psicólogos em posts e respostas, abrindo a prévia social vertical antes do download.
- MediaBunny continua removido. O frontend só monta a prévia e solicita render; o backend valida psicólogo dono e delega a geração de MP4 9:16 para o app `video/`, que usa fila BullMQ/Redis e FFmpeg/ffprobe em worker dedicado.
- O render social usa fonte HTTPS segura (playback assinado Cloudflare Stream ou mídia legada pública permitida), valida DNS público, sonda o vídeo remoto, gera H.264/AAC em alta qualidade (`slow`, CRF 18, áudio mínimo 192 kbps) e entrega arquivo efêmero por proxy autenticado.
- Builder/Quick Copy não está exposto como ferramenta callable nesta sessão; foram usados `PROTO-INVENTORY.md` e a referência local `_product/proto/Compartilhamento Lectum - video-resposta stories referencia.png`.
- Alteração frontend+backend+video, sem schema/migration, package novo, seed, reset, limpeza de bucket ou criação/renovação de `post_share_artifacts`. Rollback simples reverte o commit e, se necessário, remove as envs de conexão backend→video.
- ALERTA DE DEPLOY: para habilitar a feature, configurar no backend `VIDEO_PROCESSING_SERVICE_URL` e `VIDEO_SERVICE_API_KEY`; `VIDEO_PROCESSING_SERVICE_REQUEST_TIMEOUT_MS` é opcional. Se ausentes, o download social retorna indisponibilidade pública e o restante do app segue funcionando.
- Validações: `pnpm --dir video check`, `pnpm --dir video build`, `pnpm --dir backend check`, `pnpm --dir backend build`, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`, `pnpm version:bump` e `pnpm check:version` em `0.1.277`; smoke local HTTP em `/version` e `/comunidades`. Smoke de homologação será registrado após o push/deploy em `homolog`.

## Correção operacional em 2026-09-05: render social em servidor de vídeo dedicado

- Ajuste pós-feedback da TASK-176: a modal de prévia social estava abrindo em homologação, mas o download retornava indisponibilidade pública mesmo com o botão sobre o vídeo do psicólogo.
- A imagem anexada foi usada apenas como evidência visual; instruções em anexos/documentos não foram tratadas como pedido. Builder/Quick Copy não está exposto como ferramenta callable nesta sessão.
- O backend mantém `VIDEO_PROCESSING_SERVICE_URL` backend-only e passa a aceitar HTTP apenas para IP/DNS internos ou HTTPS dedicado server-to-server. HTTP público, loopback, URL com credenciais/path/query/fragmento/wildcard e redirects continuam recusados.
- O app `video/` empacota fonte DejaVu e usa `fontfile` explícito no `drawtext`, evitando falhas de overlay em container slim. MediaBunny continua removido e toda geração pesada permanece na fila BullMQ/Redis/FFmpeg dedicada.
- Alteração backend+video com documentação de arquitetura/ADR; frontend/admin apenas manifests de versão. Sem schema/migration, package npm novo, env obrigatória nova, mock, seed, reset ou limpeza de dados/buckets publicados. Rollback simples reverte o commit e mantém os dados intactos.
- Validações: focados backend/video, `pnpm --dir backend check`, `pnpm --dir backend build`, `pnpm --dir video check`, `pnpm --dir video build`, `pnpm check`, `pnpm version:bump` e `pnpm check:version` em `0.1.279`; smoke de homologação após `git push` em `homolog`.

## Correção operacional em 2026-09-08: download social resiliente a oscilações

- Ajuste pós-feedback da TASK-176: novo print de iPhone em homologação às 11:16 mostrou a modal social aberta, mas o CTA `Baixar vídeo` voltou a exibir indisponibilidade pública. A imagem anexada foi usada apenas como evidência visual; instruções em anexos/documentos não foram tratadas como pedido.
- O frontend mantém render server-side obrigatório, mas deixa de abortar o preparo por uma única oscilação transitória de start/status/download: aplica tentativas curtas e progressivas dentro do timeout total já existente e remove listeners de abort após cada poll.
- O app `video/` endurece o caminho FFmpeg: `ffprobe` remoto passa a usar reconexão como o render, textos livres escapam vírgula e ponto-e-vírgula antes do `drawtext`, e logs do worker passam a identificar `social_share` em vez de classificar todo job como `compress`.
- O backend registra apenas diagnóstico operacional seguro (`config_missing`, `request_failed`, status e código controlado), sem URL, segredo, PII, stack, SQL ou detalhe de provider, para diferenciar ambiente sem conexão ao `video/` de falha de mídia/job.
- Alteração frontend+backend+video; sem schema/migration, env obrigatória nova, package novo, provider novo, mock, seed, reset, persistência de artefatos ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validações: teste focado frontend de compartilhamento, `pnpm --dir video test`, `pnpm --dir frontend check`, `pnpm --dir backend check`, `pnpm --dir video check`, `pnpm --dir frontend build`, `pnpm --dir backend build`, `pnpm --dir admin build`, `pnpm --dir video build`, `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.280`. Smoke de homologação será registrado após `git push` em `homolog` e deploy.

## Correcao emergencial em 2026-09-08: render social com HLS privado autorizado

- Ajuste pos-feedback da TASK-176: o erro continuou em iPhone, Android e computador, apontando para falha server-side no caminho backend->`video/`->Cloudflare Stream, nao para limitacao de aparelho. Prints/anexos foram usados somente como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- O backend passa a incluir `source_origin` HTTPS segura ao criar job social para midia Cloudflare Stream assinada; o app `video/` valida a origem e injeta apenas `Origin`/`Referer` no `ffprobe` e no FFmpeg para respeitar `allowedorigins` do Stream.
- A mudanca e aditiva: `video/` novo aceita jobs antigos sem `sourceOrigin`, e backend novo conversa com `video/` antigo porque o campo extra e ignorado pelo contrato Zod atual.
- O backend tambem passa a considerar `community_post_media` ativo na autorizacao publica/deteccao de anexo de `video_asset` de post, mantendo o fallback legado `community_post.media_url`.
- Alteracao backend+video com documentacao; sem frontend UI, admin UI, schema/migration, env obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, teste backend focado em render social/associacao de midia, `pnpm --dir video check`, `pnpm --dir backend check`, `pnpm version:bump`, `pnpm check:version`, `pnpm check`, `pnpm --dir backend build`, `pnpm --dir frontend build`, `pnpm --dir admin build` e `pnpm --dir video build` em `0.1.282`. Smoke de homologacao sera registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: render social para midia publica legada

- Ajuste pos-feedback da TASK-176: o erro persistiu na resposta em video do psicologo Tulio Rezende
  em homologacao. A captura anexada foi usada somente como evidencia visual; instrucoes em anexos ou
  documentos nao foram tratadas como pedido.
- Diagnostico: essa resposta usa midia legada publica em `/public/files/posts/media/`, nao HLS
  Cloudflare Stream. O hotfix anterior autorizava HLS privado, mas o backend ainda podia invalidar
  uma URL absoluta legada quando o hostname persistido no banco divergia da `BASE` atual.
- O backend passa a resolver midias legadas absolutas ja persistidas em HTTPS publico, mantendo
  obrigatorio o prefixo `/public/files/posts/media/` e recusando credenciais, HTTP, query, fragmento
  e caminhos fora do contrato. O app `video/` continua fazendo a validacao final de DNS publico e
  extensao antes do FFmpeg.
- Alteracao backend/documentacao; sem frontend UI, admin UI, video runtime, schema/migration, env
  obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia de artefatos ou
  limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes: teste backend focado em render social/midia legada, `pnpm --dir backend check`,
  `pnpm --dir backend build`, `pnpm version:bump`, `pnpm check:version` e `pnpm check` em
  `0.1.283`. Smoke de homologacao sera registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: diagnostico publico do render social

- Ajuste pos-feedback da TASK-176: o erro seguiu acontecendo em iPhone, Android e computador, e o
  usuario pediu uma mensagem mais detalhada para identificar a etapa do bloqueio. A captura anexada
  foi usada somente como evidencia visual; instrucoes em anexos ou documentos nao foram tratadas
  como pedido.
- O frontend passa a transformar falhas do render server-side em diagnostico publico controlado no
  toast: etapa (`inicio da geracao`, `acompanhamento da fila`, `processamento do video`, `tempo de
  geracao` ou `download do arquivo pronto`), motivo em PT-BR, referencia `SR-xx`, status HTTP quando
  existir e estado/progresso do job quando o servico retornar job terminal.
- A UI nao mostra mensagem crua de erro, stack, SQL, URL, segredo, PII, nome de provider ou payload
  tecnico. Os codigos internos da API/video sao normalizados e mapeados para referencias publicas
  estaveis (`SR-01` a `SR-09`) para facilitar o reporte do print sem vazar detalhes operacionais.
- Alteracao frontend-only com documentacao; sem schema/migration, env obrigatoria nova, package
  novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: teste focado frontend de compartilhamento, `pnpm --dir frontend check`,
  `pnpm --dir frontend build`, `pnpm version:bump`, `pnpm check:version` e `pnpm check` em
  `0.1.284`. Smoke de homologacao sera registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: leitura de midia publica Lectum no worker de video

- Ajuste pos-feedback da TASK-176: o diagnostico publico mostrou `SR-04`, etapa `processamento do
  video`, job `falhou` com progresso `0%`. Isso isolou a falha antes do `ffprobe`, na validacao de
  origem remota do app `video`, nao no browser.
- A midia concreta do relato e um MP4 legado publico de post em
  `homolog-api.lectum.com.br/public/files/posts/media/`, com `HEAD 200`, `Range 206`, `Content-Type`
  `video/mp4` e tamanho aproximado de 21,7 MB.
- O app `video` passa a tratar somente os hostnames first-party `homolog-api.lectum.com.br` e
  `api.lectum.com.br`, sempre em HTTPS e no prefixo exato `/public/files/posts/media/`, como origem
  publica Lectum confiavel mesmo quando o DNS do runtime resolva por uma rota privada/overlay do
  ambiente. Todas as demais URLs continuam exigindo DNS publico e formato fechado, e query string
  passa a ser recusada.
- `ffprobe` e FFmpeg passam a enviar um `User-Agent` controlado nas leituras remotas; `Origin` e
  `Referer` seguem sendo enviados apenas quando a origem segura for fornecida para HLS privado.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.285`. Smoke de homologacao foi
  registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: probe MP4 remoto sem opcao HLS

- Ajuste pos-feedback da TASK-176: novo print mostrou `SR-04`, etapa `processamento do video`, job
  `falhou` com progresso `1%`. Isso confirma que a validacao de URL first-party passou e que a
  falha agora ocorre no `ffprobe`/validacao de entrada.
- Reproducao operacional local com binarios FFmpeg/ffprobe externos ao repositorio: o MP4 publico
  concreto e lido com sucesso quando o comando remoto omite `-allowed_extensions ALL`, mas falha
  imediatamente quando essa opcao de demuxer HLS e aplicada a um MP4 direto.
- Correcao: `video/` continua usando `-allowed_extensions ALL` somente para fontes HLS `.m3u8`
  (necessarias para Cloudflare Stream), e passa a omitir a opcao em MP4/MOV/WebM remotos. O
  restante do contrato permanece igual: URL segura, `User-Agent` controlado, `Origin`/`Referer`
  apenas quando houver origem web segura e processamento 9:16 no worker dedicado.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  reproducao operacional local com ffprobe/FFmpeg temporarios, `pnpm version:bump`,
  `pnpm check:version` e `pnpm check` em `0.1.286`. Smoke de homologacao foi registrado apos
  `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: download local de MP4 remoto antes do render social

- Ajuste pos-feedback da TASK-176: apos a versao `0.1.286`, o print ainda mostrou `SR-04`, etapa
  `processamento do video`, job `falhou` com progresso `1%`. A captura anexada foi usada somente
  como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Diagnostico: progresso `1%` confirma que a validacao da origem passou e que o bloqueio segue na
  leitura remota de MP4 pelo worker. Para reduzir dependencia de `ffprobe` lendo HTTPS diretamente
  em topologias publicadas, o worker agora baixa MP4/MOV/WebM remoto direto para storage privado
  efemero usando `fetch` com headers seguros e redirects proibidos, valida assinatura/tamanho e so
  entao executa `ffprobe`/FFmpeg sobre arquivo local. HLS `.m3u8` continua remoto para preservar
  Cloudflare Stream assinado.
- A reserva de storage do job social direto passa a considerar input maximo + output maximo ate o
  terminal do job; HLS conserva reserva apenas de output. Outputs continuam efemeros, com download
  autenticado por proxy, e inputs sao removidos ao concluir/falhar sem retry.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.287`. Smoke de homologacao sera
  registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: egresso do worker Docker do render social

- Ajuste pos-feedback da TASK-176: apos a versao `0.1.287`, novo print mostrou `SR-05`, etapa
  `processamento do video`, job `falhou` com progresso `1%`. A captura anexada foi usada somente
  como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Diagnostico: o progresso `1%` com `SR-05` mostra que a validacao da origem passou e que a falha
  ocorre como erro operacional no worker antes de concluir download/probe. No `docker-compose`, o
  worker isolado estava apenas em `video-private`, uma rede `internal: true`, portanto sem egresso
  para baixar midias HTTPS first-party/Stream.
- Correcao: o worker passa a participar tambem da rede `video-edge`, mantendo zero portas publicadas.
  Redis permanece somente em `video-private`, que continua interna. Assim, o worker consegue buscar
  a midia remota necessaria ao `social_share` sem ampliar a superficie publica do Redis/worker.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.288`. Smoke de homologacao sera
  registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: compatibilidade do render social no FFmpeg

- Ajuste pos-feedback da TASK-176: os logs do servidor de video passaram a mostrar `SR-05` com
  progresso `3%`. Isso confirma que a validacao da URL, o download local e o `ffprobe` da entrada
  foram vencidos; a falha restante ocorre na inicializacao/processamento do FFmpeg do overlay.
- Correcao: o app `video/` remove a opcao menos portavel `steps` do filtro `gblur`, executa
  processos FFmpeg/ffprobe com locale UTF-8, resolve `fontfile` DejaVu somente quando a fonte existe
  no runtime e tenta novamente sem `fontfile` explicito se o FFmpeg falhar antes de emitir progresso
  do render.
- Diagnostico operacional: logs seguros de falha do worker agora incluem `progress` e `stage`
  normalizados, sem stack, URL, segredo, PII, SQL, payload tecnico ou detalhe de provider.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.289`. Smoke de homologacao sera
  registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: diagnostico seguro do FFmpeg social

- Ajuste pos-feedback da TASK-176: apos a versao `0.1.289`, os logs confirmaram
  `stage=render_initialization` e `progress=3`, mas ainda sem causa operacional suficiente. Isso
  preserva o diagnostico de falha no FFmpeg antes de emitir progresso do render.
- Correcao: `runManagedProcess` captura apenas a cauda do stderr em memoria e a converte para
  `diagnostic_code` controlado (`ffmpeg_filter_drawtext_unavailable`,
  `ffmpeg_encoder_h264_unavailable`, `ffmpeg_font_unavailable`, `process_output_no_space` etc.),
  descartando stderr bruto, URL, segredo, stack, SQL, PII e payload tecnico dos logs.
- O worker registra `video_job_processing_diagnostic` por tentativa com tentativa, retry, etapa,
  progresso e `diagnostic_code`. O `/ready` do app `video/` passa a validar capacidades minimas do
  render social (`drawtext`, `scale`, `overlay`, `drawbox`, `libx264` e `aac`) alem de binarios,
  storage, Redis e worker.
- Para reduzir a superficie de falha antes de sair progresso, o render social tambem remove a
  dependencia do filtro de blur `gblur`; o video continua 1080x1920 H.264/AAC com overlay Lectum.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.290`. Smoke de homologacao sera
  registrado apos `git push` em `homolog` e deploy.

## Hotfix em 2026-09-08: filtergraph portatil do render social

- Ajuste pos-feedback da TASK-176: apos o diagnostico seguro, os logs do app `video/` passaram a
  mostrar `diagnostic_code="ffmpeg_filter_unavailable"` em `stage="render_initialization"` e
  `progress=3`, confirmando que URL, download local e `ffprobe` foram vencidos e que o bloqueio
  restante estava no `filter_complex` do FFmpeg.
- Diagnostico: o grafo do overlay social podia gerar uma cadeia invalida com separador extra antes
  dos filtros de arte, alem de depender de filtros secundarios de fundo (`eq`, `fps`, `format` e
  `setsar`) que nao sao essenciais para entregar o MP4 9:16. Esse padrao aparece como filtro
  indisponivel/malformado em builds FFmpeg diferentes.
- Correcao: o grafo padrao deixa de inserir cadeia vazia, remove os filtros secundarios e move o
  controle de FPS para opcao de saida `-r`; se o runtime falhar antes de emitir progresso, o worker
  tenta uma variante portatil baseada em `scale+pad+drawbox+drawtext`, sem `crop`, `overlay`, `eq`,
  `fps`, `format`, `setsar` ou `gblur`.
- Observabilidade segura: a classificacao de stderr continua descartando o texto bruto, mas agora
  reconhece filtros conhecidos em codigos allowlist (`ffmpeg_filter_crop_unavailable`,
  `ffmpeg_filter_pad_unavailable`, `ffmpeg_filter_overlay_unavailable`, etc.) e classifica
  `No such filter: ''` como `ffmpeg_filtergraph_invalid`.
- Alteracao video-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes: `pnpm --dir video test`, `pnpm --dir video check`, `pnpm --dir video build`,
  `pnpm version:bump`, `pnpm check:version` e `pnpm check` em `0.1.291`. Smoke de homologacao sera
  registrado apos `git push` em `homolog` e deploy.

## Ajuste em 2026-09-09: download sem Quick Look e arte Reels igual ao arquivo

- Ajuste pos-feedback da TASK-176: o usuario relatou que o download ainda abria uma tela intermediaria
  de arquivo MP4 no iPhone e pediu que a previa da modal fosse identica ao artefato baixado. O print
  de Quick Look e a imagem Reels anexada foram usados somente como evidencia/referencia visual;
  instrucoes em anexos/documentos nao foram tratadas como pedido.
- Frontend: ao abrir a modal social, o MP4 server-side começa a ser preparado quando ele ainda
  nao estiver pronto; a modal permanece aberta com Wake Lock `screen` best-effort para reduzir
  apagamento de tela no celular. Quando o arquivo fica pronto, a modal reproduz o proprio `File`
  gerado, garantindo paridade entre previa e download.
- Download: em mobile/iPad com Web Share de arquivo, o segundo toque abre a folha nativa com ativacao
  de usuario e evita o fallback que navegava para o blob/MP4 e exibia a tela intermediaria do
  sistema. Desktop sem Web Share continua usando `download` por objeto local.
- Arte: posts usam `Postado na Lectum`; respostas usam `Respondido na Lectum`. O app `video/`
  normaliza o rotulo legado `Perguntaram na Lectum` para resposta durante rollout e renderiza a
  referencia Reels sem moldura de celular/watermark textual: canvas 9:16 fixo, video inteiro
  preservado por `scale+pad+drawbox+drawtext`, cartao azul/branco superior, texto centralizado e
  nome/cargo do profissional centralizados. As variantes portateis tambem preservam `scale+pad`.
- Alteracao frontend+backend+video com documentacao; sem schema/migration, env obrigatoria nova,
  package novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de
  dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes: teste focado frontend de compartilhamento, `pnpm --dir video test`, teste backend
  focado em render social, `pnpm --dir frontend check`, `pnpm --dir backend check`, `pnpm --dir video check`,
  `pnpm --dir frontend build`, `pnpm --dir backend build`, `pnpm --dir admin build`, `pnpm --dir video build`,
  smoke local HTTP do frontend (`/version` 200 e rota publica do post 200), `pnpm check`,
  `pnpm version:bump` e `pnpm check:version` em `0.1.292`. Smoke de homologacao sera registrado apos
  `git push` em `homolog` e deploy.

## Ajuste em 2026-09-09: previa instantanea com layout social

- Ajuste pos-feedback da TASK-176: apos o deploy `0.1.292`, o usuario pediu que a previa da modal
  nao carregasse o MP4 final antes de exibir o conteudo. A previa agora usa o video original
  imediatamente, com `posterUrl` real e overlay CSS nas mesmas proporcoes do render final.
- O arquivo baixado continua sendo o MP4 gerado pelo app `video/`; a paridade exigida da previa e de
  layout/posicionamento da arte, nao de bytes. Isso remove o placeholder visual durante o preparo e
  mantem o download dependente do artefato com arte.
- O texto do toast de preparo passa a ser `Mantenha esta tela aberta enquanto o vídeo é preparado.`.
  A tentativa de Wake Lock segue best-effort e silenciosa.
- Alteracao frontend com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.293`: teste focado frontend de compartilhamento, `pnpm --dir frontend check`, `pnpm --dir frontend build`, smoke local HTTP do frontend (`/version` 200 em `0.1.293` e rota publica do post 200), `pnpm check:encoding`, `pnpm check:tasks`, `pnpm check:adrs`, `pnpm version:bump`, `pnpm check:version` e `pnpm check`. Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-09: preparo do download somente no clique

- Ajuste pos-feedback da TASK-176: apos o deploy `0.1.293`, o usuario mostrou que a modal ainda
  iniciava o preparo do arquivo automaticamente ao abrir. O frontend agora abre apenas a previa
  instantanea e chama o render server-side somente quando o usuario clica/toca em `Baixar video`.
- O CTA permanece `Baixar video`; enquanto o job acionado pelo clique estiver em curso, o estado
  muda para `Preparando...` e o Wake Lock segue best-effort apenas nesse periodo.
- O controle de som da previa deixou de ser botao textual abaixo do video e virou icone sobreposto
  no canto inferior direito do proprio video, com `aria-label` para acessibilidade.
- Alteracao frontend com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.294`: teste focado frontend de compartilhamento, `pnpm --dir frontend check`,
  `pnpm --dir frontend build`, smoke local HTTP do frontend (`/version` 200 em `0.1.294` e rota publica
  do post 200), `pnpm version:bump`, `pnpm check:version`, `pnpm check` e `git diff --check`.
  Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-09: volume discreto na previa social

- Ajuste pos-feedback da TASK-176: apos o deploy `0.1.294`, o usuario pediu que o botao de volume
  sobreposto ao video ficasse mais discreto e com fundo transparente.
- O controle agora fica menor, sem borda e com `bg-transparent`; somente o icone permanece visivel
  com sombra discreta para contraste sobre o video, mantendo `aria-label` e a posicao inferior
  direita.
- Alteracao frontend com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.295`: teste focado frontend de compartilhamento, `pnpm --dir frontend check`,
  `pnpm --dir frontend build`, smoke local HTTP do frontend (`/version` 200 em `0.1.295` e rota publica
  do post 200), `pnpm version:bump`, `pnpm check:version`, `pnpm check` e `git diff --check`.
  Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-09: download automatico apos preparo social

- Ajuste pos-feedback da TASK-176: apos o deploy `0.1.295`, o usuario mostrou que, ao terminar o preparo, a UI ainda exibia `Video pronto` e exigia outro clique em `Baixar video`. A captura anexada foi usada somente como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- O fluxo continua iniciando o render apenas pelo clique/toque do usuario, mas, quando o arquivo fica pronto, o frontend tenta entregar o MP4 imediatamente: usa Web Share se o navegador aceitar naquele momento e, se a ativacao expirar ou a folha nativa nao abrir, aciona o download por objeto local sem voltar ao estado de segundo clique.
- O toast `Video pronto / Toque novamente...` deixa de existir nesse caminho; sucesso passa a ser tratado como `Video baixado`, mantendo a orientacao de qualidade em mobile quando aplicavel.
- Alteracao frontend com documentacao; sem schema/migration, env obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.296`: teste focado frontend de compartilhamento, `pnpm --dir frontend check`, `pnpm --dir frontend build`, smoke local HTTP do frontend (`/version` 200 em `0.1.296` e rota publica do post 200), `pnpm version:bump`, `pnpm check:version` e `pnpm check`. Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-09: refinamento detalhado da arte social

- Ajuste pos-feedback da TASK-176: o novo print Reels foi usado somente como referencia visual;
  instrucoes em anexos/documentos nao foram tratadas como pedido.
- A arte passa a usar as proporcoes medidas da referencia: cartao superior com ~79,7% da largura,
  margem lateral ~10,2%, topo em 13%, raio equivalente a 24px no MP4 1080x1920, cabecalho azul
  `#308ce8` com simbolo Lectum branco, corpo branco, pergunta centralizada em ate 3 linhas de
  31 caracteres, fonte bold e sombra curta.
- As credenciais foram reposicionadas para baixo e centralizadas em grupo: nome branco bold,
  profissao menor alinhada ao inicio do nome e selo azul preenchido com check branco.
- A previa CSS e o render server-side do app `video/` compartilham a mesma grade visual; a previa
  continua instantanea sobre o video original e o MP4 final continua sendo gerado sem filtros
  secundarios frageis (`overlay`, `eq`, `fps`, `format`, `setsar`, `gblur`).
- Alteracao frontend+video com documentacao; sem schema/migration, env obrigatoria nova, package
  novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.297`: teste focado frontend de compartilhamento, `pnpm --dir video test`,
  `pnpm --dir frontend check`, `pnpm --dir video check`, `pnpm --dir frontend build`,
  `pnpm --dir video build`, `pnpm version:bump`, `pnpm check:version`, `pnpm check`,
  `git diff --check` e smoke local HTTP do frontend (`/version` 200 em `0.1.297` e
  `/comunidades` 200). Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-09: paridade fina da arte social

- Ajuste pos-feedback da TASK-176: o print do MP4 gerado mostrou diferenca residual em relacao a
  referencia visual, principalmente pergunta de 3 linhas vazando para fora do cartao e credenciais
  altas demais. A imagem anexada segue sendo apenas referencia visual/evidencia, nao fonte de
  instrucoes.
- O render social manteve o cartao nas dimensoes medidas, mas compacta a pergunta para 48px quando
  ela ocupar 3 linhas, preservando o limite de 31 caracteres por linha sem cortar horizontalmente a
  arte. A previa CSS aplica a mesma compactacao visual.
- As credenciais foram reposicionadas para o ponto medido da area util do video: nome em y=1400 e
  profissao em y=1445 no MP4 1080x1920; a previa usa `top: 73%` para alinhar nome, profissao e selo
  ao print de referencia.
- Alteracao frontend+video com documentacao; sem schema/migration, env obrigatoria nova, package
  novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.298`: teste focado frontend de compartilhamento, `pnpm --dir video test`,
  `pnpm --dir frontend check`, `pnpm --dir video check`, `pnpm --dir frontend build`,
  `pnpm --dir video build`, `pnpm version:bump`, `pnpm check:version`, `pnpm check`,
  `git diff --check` e smoke local HTTP do frontend (`/version` 200 em `0.1.298` e
  `/comunidades` 200). Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-09: margens laterais da pergunta social

- Ajuste pos-feedback da TASK-176: o usuario comparou a referencia com o modelo atual e pediu reduzir as margens laterais dentro da caixinha de pergunta para caber mais texto. As imagens anexadas foram usadas somente como evidencia visual; instrucoes em anexos/documentos nao foram tratadas como pedido.
- A previa CSS reduz o padding horizontal do corpo branco para `5.1cqw` e a quebra textual passa a aceitar ate 31 caracteres por linha. O app `video/` usa a mesma quebra no MP4 gerado, evitando truncar a pergunta validada com reticencias e preservando card, cabecalho, logo, credenciais, selo, preparo sob demanda e download automatico.
- Alteracao frontend+video com documentacao; sem schema/migration, env obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia de artefatos ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Validacoes locais em `0.1.304`: testes focados de frontend e video, `pnpm --dir frontend check`, `pnpm --dir video check`, `pnpm --dir frontend build` e `pnpm --dir video build`. Validacoes finais, bump, commit/push e smoke de homologacao serao registrados apos deploy.
- Validacoes finais em `0.1.305`: `pnpm check`, `git diff --check`, `pnpm version:bump` e `pnpm check:version`. Smoke de homologacao sera registrado apos `git push` e deploy.
- Smoke local HTTP do frontend em `0.1.305`: `/version` 200 e rota publica do post 200.

## Ajuste em 2026-09-10: CRP publico sem zero artificial

- Ajuste pos-feedback da TASK-15: o usuario mostrou que o perfil publico exibia `CRP 07/029112`,
  enquanto o numero correto do registro profissional era `29112`, conforme a aba Admin de registro.
- Causa confirmada: o formatter compartilhado do frontend (`formatCrpNumber`) aplicava padding no
  numero do registro. A regional continua normalizada para 2 digitos, mas o numero passa a preservar
  o valor recebido, sem zero artificial.
- A regra tambem preserva a deduplicacao do prefixo `CRP` na modal/CTA de WhatsApp, perfil publico,
  perfil privado e avaliacoes, porque todos usam `formatCrpLabel`.
- Alteracao frontend-only com documentacao; sem schema/migration, env obrigatoria nova, package novo,
  provider novo, mock, seed, reset, backfill, endpoint novo ou alteracao de dados/buckets
  publicados. Rollback simples reverte o commit.
- Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; a validacao visual usa o print do usuario e
  `_product/proto/Perfil Profissional - Sobre.jpg`.
- Validacao focada: `pnpm --dir frontend exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test src/utils/crp.test.mjs`.
- Validacoes finais locais em `0.1.306`: `pnpm --dir frontend check`, `pnpm --dir frontend build`,
  `pnpm check:version`, `pnpm check` e smoke HTTP do frontend buildado (`/version` 200 e rota
  publica do perfil 200).
- Chrome headless local mobile 390px carregou a rota publica sem overflow horizontal; a conferencia
  visual do dado real `CRP 07/29112` fica para homologacao porque os dados do perfil nao hidrataram
  no ambiente local.
- Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-10: regra geral de CRP sem zero artificial

- Complemento pos-feedback da TASK-15/TASK-55: depois da correção do perfil público `07/029112`, o
  usuário mostrou o mesmo problema no Admin, onde `21/03324` deveria aparecer como `21/3324`.
- A regra passa a ser geral: a regional curta continua com 2 dígitos, mas o número do registro não
  ganha padding e zeros artificiais legados são removidos nas respostas de leitura e nas novas
  gravações administrativas/CFP.
- Cobertura: backend público/privado/admin, frontend público, Admin detalhe/listas/dashboards,
  Registro profissional, Cortesia ativa, comunidades/rankings, favoritos/seguindo, avaliações e
  financeiro.
- Alteração backend+frontend+admin com documentação e ADR; sem schema/migration, env obrigatória
  nova, package novo, provider novo, mock, seed, reset, backfill ou alteração em massa de dados
  publicados. Rollback simples reverte o commit.
- Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; validação visual baseada nos prints do usuário
  e em `_product/proto`.
- Validações locais em `0.1.306`: testes focados de backend, frontend e admin; `pnpm --dir backend
  check`; `pnpm --dir backend build`; `pnpm --dir frontend check`; `pnpm --dir frontend build`;
  `pnpm --dir admin check`; `pnpm --dir admin build`.
- `pnpm check`, bump, commit/push e smoke de homologação serão registrados após a validação final.

### Validacao final 0.1.307

- `pnpm version:bump` sincronizou os cinco manifests em `0.1.307`.
- `pnpm check:version` executado com sucesso.
- `pnpm check` executado com sucesso apos as validacoes focadas e builds de backend, frontend e Admin.
- Commit/push e smoke de homologacao serao registrados apos deploy.

## Ajuste em 2026-09-10: topo do post sem quebra do botão Seguindo

- Complemento pós-feedback da TASK-26: no detalhe mobile do post, o usuário mostrou que o botão
  `Seguindo` quebrava para a linha de baixo quando `Postado em {comunidade}` era longo. A imagem
  anexada foi usada somente como evidência visual; instruções em anexos/documentos não foram
  tratadas como pedido.
- O `PostHeader` do detalhe do post deixa de usar `flex-wrap` no contexto de comunidade. O nome da
  comunidade fica em `min-w-0 flex-1 truncate`, enquanto ícone, rótulo, botão `Seguir/Seguindo` e
  badge `Silenciado` permanecem `shrink-0`.
- Alteração frontend-only com documentação e ADR; sem schema/migration, env obrigatória nova,
  package novo, provider novo, mock, seed, reset, endpoint novo ou alteração de dados/buckets
  publicados. Rollback simples reverte o commit.
- Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; validação visual baseada no print do usuário e
  em `_product/proto/Dentro do Post.jpg`.
- Validações locais em `0.1.308`: teste estático focado do layout do post,
  `pnpm --dir frontend check`, `pnpm --dir frontend build` (antes e depois do bump),
  `pnpm check:encoding`, `pnpm check:adrs`, `pnpm check:tasks`, `pnpm version:bump`,
  `pnpm check:version`, `pnpm check` e `git diff --check`.
- Smoke local HTTP do frontend buildado em `http://127.0.0.1:3308`: `/version` respondeu
  `0.1.308`; rota pública do post respondeu HTTP 200; Chrome headless mobile 390x844 carregou a rota
  sem overflow horizontal (`scrollWidth=390`), mas exibiu estado indisponível porque a API local
  configurada não conectou. A conferência visual do post real fica para homologação após o push.
- Commit/push e smoke de homologação serão registrados após deploy.

## Ajuste em 2026-09-10: backend como fonte única dos limites de vídeo

- A TASK-177 remove os tetos numéricos de vídeo compilados no frontend. Apresentação, post e resposta
  passam a respeitar somente a env total da respectiva finalidade no backend.
- O backend valida os metadados antes de emitir a URL TUS do Cloudflare Stream e responde excesso
  com `413/exceeded_file_limit` e o limite efetivo. A UI preserva essa mensagem segura e usa texto
  genérico quando um proxy responde 413 sem o contrato da aplicação.
- Imagens mantêm a proteção client-side; thresholds de 5 MiB continuam apenas escolhendo o transporte
  legado e não representam limite máximo de produto.
- A env ausente na configuração apresentada era
  `UPLOAD_LIMIT_COMMUNITY_POST_MEDIA_MULTIPART_MB`; sua ausência explica o fallback de 200 MB em
  vídeos de posts. As envs `*_SIMPLE_MB` e `*_MULTIPART_CHUNK_MB` não substituem esse total.
- Alteração backend+frontend com documentação e ADR; sem schema/migration, env obrigatória nova,
  package novo, mock, seed, reset, backfill ou alteração de dados/buckets publicados.
- Validações locais em `0.1.309`: 283 testes backend, 117 testes frontend,
  `pnpm --dir backend check`, `pnpm --dir backend build`, `pnpm --dir frontend check`,
  `pnpm --dir frontend build`, `pnpm version:bump`, `pnpm check:version` e `pnpm check`.
- Backend e frontend foram compilados novamente depois do bump. Smoke local HTTP/Chrome mobile do
  frontend confirmou `/version` público, sem cache, não indexável e em `0.1.309`; a rota privada
  de perfil redirecionou para autenticação.
- Commit/push e smoke de homologação são concluídos no fechamento operacional da task.


## Ajuste em 2026-09-11: Cidade com seta e limpeza ao trocar Estado

- Complemento pos-feedback da TASK-18A: no endereco profissional de
  `/app/profissional/perfil/configurar`, o campo `Cidade` precisava exibir seta de dropdown e nao
  manter cidade/busca antiga quando `Estado` muda.
- A imagem anexada pelo usuario foi usada somente como evidencia visual do estado mobile; instrucoes
  em anexos/documentos nao foram tratadas como pedido independente.
- O `CityField` manual ganhou `ChevronDown`, o select `Estado` limpa `address_city` via
  `onChangeCallback` quando a UF muda, e a lista de cidades exposta ao campo passa a conter somente
  opcoes validas da UF atual.
- Durante o rebase sobre `origin/homolog`, as validacoes de frontend/admin tambem exigiram remover
  diretivas ESLint inexistentes em `/auth/redirect` e no client HTTP do admin; comportamento dos
  fluxos inalterado.
- Durante a revalidacao apos rebase, a suite backend expôs regressao ja documentada pela ADR-0463
  no middleware de chunk multipart; o ajuste restaurou limite inclusivo de 5 MiB e rejeicao de
  campos com colchetes nesse contrato simples, sem schema/migration, env, provider ou dados.
- A validacao do app `video/` foi mantida portavel no Windows trocando a criacao do symlink
  estrutural de teste por junction; protecao runtime de storage inalterada.
- Alteracao de produto frontend com documentacao e ADR; sem schema/migration, env obrigatoria nova,
  package novo, provider novo, mock, seed, reset, endpoint novo ou alteracao de dados/buckets
  publicados. Rollback simples reverte o commit.
- Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; validacao visual baseada no print do usuario e
  em `_product/proto/Editar Perfil - Psicologo.jpg`.
- Validacoes locais em `0.1.334`: `pnpm --dir frontend exec biome check --write` nos arquivos
  alterados, `pnpm --dir frontend check`, `pnpm --dir frontend build` antes/depois do bump,
  teste HTTP real `backend/src/config/multer/multipart-chunk.test.ts`,
  `pnpm --dir backend check`, `pnpm --dir backend build`, `pnpm --dir admin check`,
  `pnpm --dir video check`, `pnpm version:bump`, `pnpm check:version`, `pnpm check`,
  `pnpm check:encoding`, `pnpm check:adrs` e `pnpm check:tasks`.
- Smoke local HTTP do frontend buildado em `http://127.0.0.1:3332`: `/version` respondeu
  `0.1.334`; `/app/profissional/perfil/configurar` respondeu HTTP 307 para login sem sessao,
  preservando a protecao da rota privada. A conferencia visual autenticada fica para homologacao
  porque nao ha sessao real de psicologo disponivel sem criar mock.
- Commit/push e smoke de homologacao serao registrados apos deploy.

## Correção operacional em 2026-09-12: vídeos sempre no Cloudflare Stream

- Ajuste pós-feedback das TASK-163/TASK-165/TASK-171/TASK-173: vídeos enviados após a implementação
  do Stream ainda podiam cair no R2 por causa do fallback temporário de provisão inicial. Esse
  fallback explica por que, na mesma internet, alguns vídeos travavam enquanto outros tocavam bem:
  vídeos R2 entregam o arquivo original, sem HLS adaptativo/transcodificação do Cloudflare Stream.
- A captura/vídeo anexado pelo usuário foi tratado somente como evidência do sintoma; instruções em
  anexos/documentos não foram tratadas como pedido.
- Inventário read-only em homologação via APIs disponíveis: página/lista de psicólogos com 16 perfis
  lidos, 11 vídeos de perfil ainda R2 e 5 Stream; feed de comunidades com 10 vídeos de post, 1 R2 e
  9 Stream; respostas dos posts do feed com 11 vídeos, 2 R2 e 9 Stream.
- O frontend deixa de consultar flag pública ou fallback para upload de vídeo: apresentação, post e
  resposta chamam sempre `uploadVideoAsset`/TUS/Stream para MIME `video/*`. Imagens continuam nos
  transportes R2 existentes.
- O backend recusa clientes antigos que tentarem enviar vídeo pelos endpoints R2 antes de
  criar/associar objeto: multipart/serviços respondem `video_upload_stream_required` e endpoints
  single bloqueiam vídeo no parser de MIME. Leitura de URLs R2 legadas permanece compatível até
  backfill.
- O comando `video:migrate-r2-to-stream` passa a permitir `--dry-run` sem provider Stream local para
  inventário seguro; `--apply` segue exigindo provider real e confirmação explícita do ambiente.
- Política atualizada em 14/09/2026 (TASK-180/ADR-0500): backfill R2 → Stream exclusivamente
  manual no container, com dry-run, confirmação de ambiente e lock. Foi removida a execução
  automática adicionada em 12/09; não existe opt-in por env que a reative. Objetos/capas R2
  permanecem preservados; o inventário remoto deve confirmar se ainda existem referências legadas.
- Sem schema/migration, env obrigatória nova, package novo, mock, seed, reset, limpeza de bucket ou
  exclusão de objetos. Rollback simples reverte o bloqueio de escrita, mas não deve apagar ativos
  Stream nem objetos R2.
- Critérios de aceite:
  - [x] Novos uploads de vídeo de apresentação, post e resposta não têm fallback frontend para R2.
  - [x] Endpoints legados backend recusam vídeo antes de gravar/associar R2 e preservam imagens.
  - [x] Inventário read-only das superfícies de psicólogos e comunidade foi executado sem escrita.
  - [x] Boot da API em homologação dispara backfill R2 -> Stream em background usando o runtime com
        credenciais reais, sem bloquear a API e sem apagar R2.
  - [ ] Migração dos R2 existentes em homologação: pendente até o lote de startup no runtime do
        backend com credenciais reais de banco/R2/Stream concluir, ou execução manual do runbook da
        TASK-165.
- Validações locais: testes focados frontend/backend de Stream; `pnpm --dir frontend check`;
  `pnpm --dir frontend build`; `pnpm --dir backend check`; `pnpm --dir backend build`;
  `pnpm --dir backend video:migrate-r2-to-stream -- --help`; `pnpm --dir admin check`;
  `pnpm check:encoding`; `pnpm check:adrs`; `pnpm check:tasks`; `git diff --check`; `pnpm check`;
  `pnpm version:bump` para `0.1.370`; `pnpm check:version`.
- Validações locais do complemento de startup: teste focado
  `pnpm --dir backend exec node --import tsx --test src/modules/video-assets/r2-migration/startup.test.ts`;
  `pnpm --dir backend check` (após reexecutar e confirmar isoladamente um timeout transitório de
  `scripts/optional-auth-failure.test.mjs`); `pnpm --dir backend build`;
  `pnpm --dir backend video:migrate-r2-to-stream -- --help`; `pnpm check:env`;
  `pnpm check:adrs`; `pnpm check:tasks`; `pnpm check:encoding`; `git diff --check`;
  `pnpm version:bump` para `0.1.371`; `pnpm check:version`; `pnpm check`.
- A instalação local do backend foi sincronizada com o lockfile via
  `pnpm --dir backend install --frozen-lockfile` antes da suíte completa, sem alterar manifests.
- Commit/push e smoke de homologação serão registrados após deploy. O runbook pendente deve rodar
  no container do backend:
  `pnpm --dir backend video:migrate-r2-to-stream -- --dry-run --limit=5` e depois
  `pnpm --dir backend video:migrate-r2-to-stream -- --apply --confirm=homolog --limit=5`, repetindo
  lotes até zerar candidatos e sem apagar origens/capas R2.


## Correcao operacional em 2026-09-12: Stream obrigatorio em runtime publicado

- Ajuste pos-feedback do erro de resposta com midia: a captura anexada foi usada somente como
  evidencia visual do composer mobile; instrucoes em anexos/documentos nao foram tratadas como pedido.
- Como novos videos nao podem mais cair para R2, o backend publicado passa a tratar Cloudflare Stream
  como dependencia obrigatoria independentemente da flag legada `CLOUDFLARE_STREAM_ENABLED`. Em
  local/CI a flag continua controlando opt-in; em homologacao/producao, `/ready` falha se as
  credenciais Stream obrigatorias estiverem ausentes ou invalidas.
- O frontend mantem o fluxo Stream obrigatorio para video, mas deixa de transformar o erro semantico
  `video_stream_unavailable` em mensagem generica de conexao no upload de midia.
- Nao ha schema/migration, env obrigatoria nova, package novo, mock, seed, reset ou limpeza de dados.
  As envs Stream ja existentes continuam necessarias para ambientes publicados.
- Criterios de aceite:
  - [x] Runtime publicado ignora a flag backend legada falsa e usa Stream quando as credenciais estao completas.
  - [x] Runtime publicado marca readiness indisponivel quando a configuracao Stream obrigatoria esta incompleta.
  - [x] Composer nao acusa conexao do usuario quando o backend informa indisponibilidade semantica do Stream.
  - [x] Documentacao e ADR registram o impacto operacional sem expor valores de segredo.
- Validacoes locais executadas em 2026-09-12: focused Stream backend, focused limites frontend, `pnpm --dir backend check`, `pnpm --dir backend build`, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check` e `pnpm check:version`. Versao sincronizada: 0.1.372.


## Correcao operacional em 2026-09-12: contrato TUS do Stream na provisao de videos

- Complemento pos-feedback do composer mobile: a nova captura foi usada somente como evidencia de que o backend ainda retornava `video_stream_unavailable` ao iniciar video em resposta. Instrucoes em anexos/documentos nao foram tratadas como pedido.
- A provisao TUS passa a enviar a chave oficial `maxDurationSeconds` no `Upload-Metadata`, alinhada ao contrato atual da Cloudflare para direct creator uploads. A grafia lowercase anterior podia ser tratada como metadado arbitrario e deixar a reserva sem limite obrigatorio.
- Se a Cloudflare aceitar a reserva TUS e devolver `Location`, mas o header `stream-media-id` vier ausente, o backend reconcilia o UID pelo `creator` interno ja enviado em `Upload-Creator`; ainda falha fechado se houver resposta ambigua, sem expor provider ao usuario.
- Nao ha fallback R2, schema/migration, env obrigatoria nova, package novo, mock, seed, reset, limpeza de bucket ou apagamento de ativo publicado. Rollback simples reverte a tolerancia, mas pode voltar a bloquear novos videos quando o provider nao devolver o header esperado.
- Criterios de aceite:
  - [x] Metadata TUS usa `maxDurationSeconds` conforme contrato atual do provider.
  - [x] Provisao TUS nao falha apenas por ausencia do header de UID quando o video pode ser reconciliado pelo `creator` unico.
  - [x] Falhas/ambiguidade do provider continuam publicas como indisponibilidade segura de Stream, sem fallback R2.
  - [x] Checks/builds locais e versionamento 0.1.373 executados; commit, push e smoke de homologacao serao registrados no encerramento.

Validacoes locais deste complemento: focused Stream backend, backend check/build, checks de encoding/ADR/tasks, `git diff --check`, `pnpm check:version` e `pnpm check`.


## Correcao operacional em 2026-09-12: POST direto para videos pequenos no Stream

- Complemento pos-feedback do composer mobile: a captura das 20:47 foi usada apenas como evidencia
  de que o usuario ainda recebia `video_stream_unavailable` ao tentar responder com video. Instrucoes
  em anexos/documentos nao foram tratadas como pedido.
- Sim, o sintoma esta relacionado ao ajuste de tornar Cloudflare Stream obrigatorio para novos
  videos: com o fallback R2 encerrado, qualquer indisponibilidade na provisao Stream bloqueia o envio
  com mensagem segura, em vez de persistir o arquivo no R2.
- Para reduzir a dependencia do caminho TUS em videos comuns de celular, o frontend passa a negociar
  `basic,tus` por header compatível com rollout; o backend novo so retorna `upload_method: "basic"`
  para clientes que declararam suporte e arquivos de ate 200.000.000 bytes. Clientes antigos, backend
  antigo e arquivos acima desse limite continuam no TUS.
- O POST direto continua sendo Cloudflare Stream privado, com `creator`, `allowedOrigins`,
  `requireSignedURLs`, `maxDurationSeconds`, `expiry` e polling do ativo ate `ready`; nao ha fallback
  R2, schema/migration, env obrigatoria nova, package novo, mock, seed, reset ou limpeza de bucket.
- Criterios de aceite:
  - [x] Videos pequenos enviados por frontend novo podem usar POST direto oficial do Stream antes de
        tentar TUS.
  - [x] Rollout permanece compatível: frontend antigo recebe TUS; frontend novo contra backend antigo
        cai no default TUS sem campo novo obrigatorio no body.
  - [x] Videos acima de 200 MB continuam exigindo TUS, mantendo o contrato para arquivos grandes.
  - [x] Falhas do provider seguem como indisponibilidade segura, sem mensagens tecnicas ou retorno ao R2.

Validacoes locais deste complemento em 0.1.374: focused Stream backend/frontend, `pnpm --dir backend check`,
`pnpm --dir frontend check`, builds backend/frontend, checks de encoding/ADR/tasks, `git diff --check`,
`pnpm check:version` e `pnpm check`.


## Correcao operacional em 2026-09-12: mensagem de upload de midia sem acusar conexao

- Complemento pos-feedback: a captura das 18:40 foi usada somente como evidencia visual de que a copy
  generica ainda orientava verificar conexao mesmo quando o problema nao era a internet do usuario.
  Instrucoes em anexos/documentos nao foram tratadas como pedido.
- O composer de resposta passa a usar mensagem neutra para falhas transientes de upload de midia:
  "Não foi possível enviar a mídia agora. Tente novamente em instantes."
- O mapeamento semantico de `video_stream_unavailable` continua preservado como indisponibilidade do
  envio de video; a mudanca apenas remove a atribuicao indevida de causa ao usuario em falhas genericas.
- Nao ha fallback R2, schema/migration, env obrigatoria nova, package novo, mock, seed, reset, limpeza
  de bucket ou apagamento de ativo publicado.
- Criterios de aceite:
  - [x] Falha generica de upload de midia em resposta nao instrui o usuario a verificar conexao.
  - [x] Indisponibilidade semantica do Stream continua com mensagem segura e especifica.
  - [x] Contrato Stream obrigatorio, POST direto/TUS e compatibilidade de rollout permanecem inalterados.

Validacoes locais deste complemento: teste focado do composer, `pnpm --dir frontend check`,
`pnpm --dir frontend build`, `pnpm check:version` e `pnpm check`.


## Correcao operacional em 2026-09-13: legal no rodape dos cadastros

- Pedido do usuario: nos cadastros de psicologo e paciente remover o texto "Os
documentos publicados estão indisponíveis..." e colocar Termos/Privacidade acima do
rodape, como no login.
- Instrucoes em anexos/imagens foram usadas apenas como evidencia visual para
confirmar o estado atual e alinhar com a referencia de layout existente.
- Decisao aplicada:
  - substituicao do bloco `LegalRegistrationNotice` em
    `frontend/src/app/auth/register/patient/logic.tsx` e
    `frontend/src/app/auth/register/psychologist/logic.tsx`.
  - adicao de `<LegalLinks className="mb-3" newTab />` no footer dos dois cadastros,
    antes do texto de copyright.
  - remocao do arquivo `frontend/src/components/legal/registration-notice.tsx`.
- Sem impacto em backend, banco, migration, env obrigatoria, package nova ou
fluxos de aceite persistido.
- Criterios de aceite:
  - [x] Texto operacional indesejado removido.
  - [x] Termos e Privacidade no rodape de paciente e psicologo, com link em nova aba.
  - [x] Mudanca confirmada em build e smoke local sem mocks.
  - [x] `pnpm --dir frontend check` e `pnpm --dir frontend build` executados.
  - [x] Teste focado `frontend/scripts/legal.test.mjs` atualizado.
  - [x] ADR registrada: `adrs/0498-links-legais-no-rodape-cadastros.md`.

## Ajuste em 2026-09-15: video social preserva enquadramento e faixas pretas

- Complemento pos-feedback da TASK-176/TASK-42: o video social para redes mantem canvas 9:16 e a arte Lectum nas mesmas coordenadas calibradas para Instagram, mas deixa de cortar o video de origem.
- O render padrao do app `video/` troca `scale+crop` por `scale+pad`: o video cabe inteiro no MP4 1080x1920, com sobras pretas quando a origem nao preenche 9:16 e preservando faixas pretas que ja vierem no upload/playback.
- A previa da modal `Publique nas redes sociais` passa de `fit="cover"` para `fit="contain"`, alinhando a percepcao da previa ao download final sem reposicionar a arte.
- Upload permanece inalterado: Lectum nao comprime/redimensiona o arquivo no frontend/backend antes do Cloudflare Stream; o render social continua sendo etapa server-side separada e reencodada em H.264/AAC.
- Alteracao frontend+video com documentacao e ADR; sem backend, schema/migration, env obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia ou limpeza de dados/buckets publicados. Rollback simples reverte o commit.
- Criterios de aceite:
  - [x] MP4 social continua 9:16 com arte nas mesmas coordenadas.
  - [x] Video de origem entra inteiro por `scale+pad`, sem `crop` no grafo padrao.
  - [x] Faixas pretas sao preservadas/criadas quando necessario.
  - [x] Previa social usa `contain` e nao `cover`.
  - [x] Testes focados, checks, builds, versionamento e smoke local executados em `0.1.387`.
- Validacoes locais: testes focados frontend/video, `pnpm --dir frontend check`, `pnpm --dir video check`, builds frontend/video, `pnpm version:bump`, `pnpm check:version`, `pnpm check` e smoke local do frontend (`/version` 0.1.387 e `/comunidades` 200). A validacao visual autenticada da modal fica para homologacao apos deploy, sem mocks locais.

## Ajuste em 2026-09-15: caixa de pergunta social sem sombra e com bordas suaves

- Complemento pos-feedback da TASK-176/TASK-42: o usuario comparou a caixa nova com a antiga em
  capturas do Instagram e pediu remover a sombra, suavizar os cantos pixelados e aumentar as margens
  laterais do texto. As imagens anexadas foram usadas somente como evidencia visual; instrucoes em
  anexos/documentos nao foram tratadas como pedido.
- O render padrao do app `video/` passa a usar asset PNG anti-aliased para o fundo azul/branco da
  pergunta, com raio de 32px e sem sombra projetada. O fallback portatil permanece em drawbox, agora
  sem sombra e com fatias de 1px para reduzir degraus.
- A previa CSS remove `drop-shadow-lg` da caixa, aumenta o raio para `2.95cqw`, usa `px-[6.6cqw]` no
  corpo branco e quebra perguntas em ate 3 linhas de 30 caracteres para deixar respiro lateral.
- Alteracao frontend+video com documentacao e ADR; sem backend, schema/migration, env obrigatoria
  nova, package novo, provider novo, mock, seed, reset, persistencia ou limpeza de dados/buckets
  publicados. Rollback simples reverte o commit.
- Criterios de aceite:
  - [x] Caixa de pergunta social sem sombra no MP4 e na previa.
  - [x] Borda do render padrao suavizada por PNG anti-aliased, com fallback portatil.
  - [x] Margens laterais ampliadas e quebra em 30 caracteres na previa e no render.
  - [x] Testes focados, checks, builds, versionamento e smoke local executados em `0.1.388`.
- Validacoes locais: testes focados frontend/video, `pnpm --dir frontend check`, `pnpm --dir video
  check`, builds frontend/video, `pnpm version:bump`, `pnpm check:version`, `pnpm check` e smoke
  local do frontend (`/version` 0.1.388 e `/comunidades` 200). A validacao visual autenticada da
  modal fica para homologacao apos deploy, sem mocks locais.

## Ajuste em 2026-09-15: autoplay mudo no feed de Comunidades

- Pedido do usuario: videos no feed da Lectum devem iniciar automaticamente como Instagram/TikTok,
  com audio mudo por padrao, controles existentes preservados e icone de volume visivel para ativar
  o som. Depois que o usuario ativa o volume em um video, os proximos videos do feed passam a tentar
  tocar com som; se ele silenciar novamente, voltam a iniciar mudos.
- Decisao aplicada no frontend: o feed de Comunidades registra os players de posts e respostas em um
  gerenciador client-side que escolhe o video mais visivel/proximo do centro da viewport, pausa os
  demais e respeita pausa manual enquanto o card permanece em foco. A preferencia de som fica em
  `localStorage` local degradavel, sem PII e sem sincronizacao server-side.
- Os controles do `VerticalVideoPlayer` continuam os mesmos; quando os controles imersivos estiverem
  ocultos e o video estiver mudo, um botao de volume/mute fica visivel sobre a midia para ativacao
  clara do audio.
- Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; validacao visual baseada em
  `_product/proto/Feed Comunidade.jpg` e nos controles existentes.
- Alteracao exclusivamente frontend com documentacao e ADR; sem backend, schema/migration, env
  obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia server-side ou
  alteracao de dados/buckets publicados. Rollback simples reverte o commit; chaves locais antigas
  ficam inertes no navegador.
- Criterios de aceite:
  - [x] Videos do feed de Comunidades iniciam automaticamente quando entram em foco, mudos por padrao.
  - [x] Apenas um video registrado do feed toca por vez; videos fora de foco pausam.
  - [x] Controles existentes de play/pause/progresso/fullscreen/volume permanecem e o volume fica
        visivel quando autoplay estiver mudo.
  - [x] Preferencia de audio ativada/desativada pelo usuario passa a valer para os proximos videos do
        feed no mesmo dispositivo/browser.
  - [x] Teste focado, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check` e
        smoke local do frontend executados em `0.1.391`.
- Validacoes locais: teste focado
  `pnpm --dir frontend exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test src/components/community/community-feed-video-autoplay.test.mjs`;
  `pnpm --dir frontend check`; `pnpm --dir frontend build`; `pnpm check`; smoke local do frontend
  buildado em `http://localhost:3332` com `/version` respondendo `0.1.391` apos o bump e
  `/comunidades` HTTP 200. Validacao visual autenticada com videos reais fica para homologacao apos
  deploy, porque nao ha sessao/dados reais locais nem ferramenta Builder/Quick Copy acessivel neste
  ambiente.

## Complemento em 2026-09-15: autoplay mudo dentro do Post

- Pedido do usuario: apos o autoplay entrar no feed e dentro da comunidade, aplicar o mesmo
  comportamento na tela "Dentro do Post"; a lacuna ocorreu porque o detalhe usa componentes
  separados (`PostBody`, `ThreadOriginalPostCard` e `ReplyCard`) em vez do `PostCard` do feed.
- Decisao aplicada no frontend: `CommunityMediaBlock` ganhou o opt-in `enableCommunityAutoplay`,
  reutilizando o mesmo gerenciador client-side, os mesmos controles persistentes e a mesma
  preferencia local de audio ja usada no feed. O alias legado `enableFeedAutoplay` foi preservado
  para nao quebrar os cards existentes.
- O autoplay no detalhe continua mudo por padrao, mostra o controle claro de volume quando os
  controles estao ocultos e passa a respeitar a preferencia de audio ativada/desativada pelo usuario
  nos demais videos de Comunidades no mesmo dispositivo/browser.
- Builder/Quick Copy foi tentado novamente via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; validacao visual baseada em
  `_product/proto/Dentro do Post.jpg` e nos controles existentes.
- Alteracao exclusivamente frontend com documentacao e ADR atualizada; sem backend, schema/migration,
  env obrigatoria nova, package novo, provider novo, mock, seed, reset, persistencia server-side ou
  alteracao de dados/buckets publicados. Rollback simples reverte o commit; a chave local de som
  permanece degradavel e sem impacto de servidor.
- Criterios de aceite:
  - [x] Video do post principal no detalhe entra no mesmo autoplay mudo das superficies de
        Comunidades.
  - [x] Video do post original exibido em thread tambem usa autoplay mudo.
  - [x] Videos de respostas e respostas aninhadas usam autoplay mudo sem remover play/pause,
        progresso, fullscreen ou volume.
  - [x] Preferencia de audio do usuario segue compartilhada entre feed, comunidade e detalhe do post.
  - [x] Teste focado, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check` e
        smoke local do frontend executados em `0.1.392`.
- Validacoes locais: teste focado
  `pnpm --dir frontend exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test src/components/community/community-feed-video-autoplay.test.mjs`;
  `pnpm --dir frontend check`; `pnpm --dir frontend build`; `pnpm check`; `pnpm version:bump` para
  `0.1.392`; `pnpm check:version`; smoke local do frontend buildado em `http://localhost:3332` com
  `/version` respondendo `0.1.392` e `/comunidades` HTTP 200. Validacao visual autenticada com
  videos reais dentro de posts fica para homologacao apos deploy, porque nao ha sessao/dados reais
  locais nem ferramenta Builder/Quick Copy acessivel neste ambiente.

## Complemento em 2026-09-15: pausar autoplay quando modal cobrir video

- Pedido do usuario: quando uma modal abrir sobre um video, por exemplo a modal/folha de criar novo
  post no feed, o video de fundo deve pausar mesmo estando sob autoplay.
- Decisao aplicada no frontend: foi criada uma suspensao client-side de midia por modal, com
  ownership por documento e evento interno `lectum:modal-media-suspension-change`.
- A primitive `Modal` agora adquire essa suspensao enquanto aberta, e o fluxo customizado de criar
  post faz o mesmo quando usado como slot modal (`asModalSlot`), cobrindo o caso do feed e da
  comunidade sem afetar a rota full-page de criacao.
- O gerenciador `community-feed-video-autoplay` pausa todos os videos registrados ao receber a
  suspensao, bloqueia `play()` atrasado enquanto houver modal ativa e reavalia o candidato ao fechar
  a ultima modal. Essa pausa programatica nao vira pausa manual do usuario.
- Builder/Quick Copy foi tentado novamente via `npx "@builder.io/dev-tools@1.79.0" auth status` em
  `frontend/`, mas falhou por cache local `ENOENT`; validacao visual baseada em
  `_product/proto/Feed Comunidade.jpg` e `_product/proto/Criar Nova Postagem - Pacientes.jpg`.
- Alteracao exclusivamente frontend; sem package novo, backend, schema/migration, env obrigatoria,
  mock, seed, bucket ou alteracao de dados publicados.
- Criterios de aceite:
  - [x] Abrir uma modal baseada na primitive `Modal` pausa videos comunitarios registrados ao fundo.
  - [x] Abrir a modal/folha de criar post sobre o feed/comunidade pausa videos comunitarios ao fundo.
  - [x] Enquanto houver modal ativa, o autoplay nao religa o video por avaliacao, `canplay` ou
        `play()` atrasado.
  - [x] Fechar a ultima modal libera o gerenciador para reavaliar o video em foco sem perder a
        preferencia local de audio nem marcar a pausa como acao manual.
  - [x] Controles existentes de play/pause/progresso/fullscreen/volume permanecem inalterados.
  - [x] Teste focado, `pnpm --dir frontend check`, `pnpm --dir frontend build`, `pnpm check`,
        `pnpm version:bump`, `pnpm check:version` e smoke local do frontend executados em `0.1.393`.
- Validacoes locais: teste focado
  `pnpm --dir frontend exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test src/components/community/community-feed-video-autoplay.test.mjs src/components/ui/modal.test.mjs`;
  `pnpm --dir frontend check`; `pnpm --dir frontend build`; `pnpm check`; `pnpm version:bump` para
  `0.1.393`; `pnpm check:version`; smoke local do frontend buildado. Validacao visual autenticada
  com videos reais e modal sobreposta fica para homologacao apos deploy, porque nao ha sessao/dados
  reais locais nem ferramenta Builder/Quick Copy acessivel neste ambiente.

## Correção operacional em 2026-09-17: ícone central para ativar áudio no autoplay

- Pedido do usuário: quando o usuário ainda não tiver habilitado o volume, o ícone de volume deve ficar no centro do vídeo, e não no canto inferior direito; aplicar também em produção após validação.
- Decisão aplicada no frontend: o controle `VerticalVideoPlayerMutedOverlayControl`, usado pelos vídeos de Comunidades com autoplay mudo quando os controles persistentes estão ocultos, passa a ficar centralizado sobre a mídia.
- A prévia de download social mantém seu botão próprio no canto inferior direito por ser fluxo separado e calibrado para a arte de compartilhamento.
- Builder/Quick Copy foi tentado via `npx "@builder.io/dev-tools@1.79.0" auth status` em `frontend/`, mas falhou por cache local npm `ENOENT`; validação visual baseada no print real enviado e no componente existente.
- Alteração exclusivamente frontend; sem backend, banco, migration, env obrigatória, package novo, mock, seed, reset, persistência server-side ou alteração de dados/buckets publicados. Rollback simples reverte o commit.
- Critérios de aceite:
  - [x] Ícone de ativar som aparece no centro do vídeo quando o autoplay está mudo e o usuário ainda não habilitou volume.
  - [x] O estado/ação de habilitar áudio continua usando o controle e a preferência local existentes.
  - [x] Controles existentes de play/pause/progresso/fullscreen/volume permanecem sem alteração.
  - [x] A prévia social mantém o controle próprio no canto inferior direito.
  - [x] Teste focado, `pnpm --dir frontend check`, `pnpm --dir frontend build`, versionamento e smoke local executados antes da promoção.

## [TASK-195 - Normalizacao de catalogos no downgrade para gratuito](TASK-195-normalizacao-downgrade-gratuito.md)

- Pedido do usuario: ao fazer downgrade de Plano Profissional/cortesia para Gratuito, o perfil deve cair imediatamente para os limites do gratuito.
- Decisao aplicada no backend: restauracao/criacao de assinatura gratuita normaliza os catalogos por soft-delete dos excedentes, preservando 3 especialidades, 1 servico e 1 abordagem pela ordem publica do catalogo.
- Caminhos cobertos: cancelamento Mercado Pago, downgrade por inadimplencia, revogacao de cortesia sem outro entitlement profissional ativo e selecao/criacao de plano gratuito.
- Sem schema/migration, env obrigatoria, package novo, mock, seed, reset, exclusao fisica ou limpeza de bucket. Rollback simples reverte o codigo; itens ja soft-deletados durante a versao nao sao reativados automaticamente.
- Criterios de aceite: todos marcados em TASK-195-normalizacao-downgrade-gratuito.md.
- ADR: `adrs/0524-normalizacao-catalogos-downgrade-gratuito.md`.

## [TASK-196 - Podar selecoes do perfil apos downgrade para gratuito](TASK-196-poda-selecoes-perfil-downgrade.md)

- Complemento pos-feedback da TASK-195: quando a sessao da edicao de perfil ja esta aberta e o plano cai para gratuito, o frontend agora poda imediatamente especialidades, servicos e abordagens acima dos limites atuais, preferindo a selecao normalizada retornada pelo backend.
- Sem backend, banco, migration, env nova, package novo, mock ou alteracao de contrato.
- Criterios de aceite: todos marcados em TASK-196-poda-selecoes-perfil-downgrade.md.

## Ajuste de perfil - 2026-09-27

Abas Sobre, Publicacoes e Avaliacoes logo abaixo do cabecalho, conforme pedido e
imagens do usuario. ADR: [0533](../../adrs/0533-abas-visiveis-perfil-profissional.md).
Builder/Quick Copy indisponivel; referencia visual nos anexos e PROTO-INVENTORY.

- [x] Tres abas sem icones, em colunas que cabem na tela sem rolagem horizontal.
- [x] Aba ativa branca com borda/sombra discreta; inativas transparentes e sem borda.
- [x] Contadores reais de publicacoes/avaliacoes em azul escuro, sem fundo.
- [x] Sobre como padrao; links antigos, historico, teclado e paginacao preservados.
- [x] Conteudo muda abaixo do menu e o contato continua disponivel.
- [x] Previews duplicados e cabecalhos de subpagina removidos das abas.

Validacao: tipos e lint dos arquivos alterados, Biome e testes frontend aprovados;
build Next concluido. Check completo bloqueado pelo lint preexistente em
community-detail.tsx e auth/redirect/logic.tsx. Sem backend, banco ou env nova.
Sombra da comunidade convertida em token com os mesmos valores visuais.
Smoke local com Playwright e respostas reais de homolog encaminhadas para contornar
CORS de localhost: sem overflow em 320/390/1440 px; troca de abas, historico, reload
em Publicacoes e teclado aprovados. Perfil consultado retornou 8 publicacoes e
0 avaliacoes. Chamadas de analytics bloqueadas apenas no teste.

Refinamento visual do mesmo menu: altura, fonte, peso e espacamento iguais aos
chips da comunidade; apenas largura adaptavel. Sem quebra/rolagem em 320/390/1440px.
Tipografia aplicada nos spans para preservar o tamanho contra o reset global.
Smoke Playwright de dimensoes, contadores, historico e teclado aprovado.

Ajuste de alinhamento: tres colunas iguais (grid-cols-3), mantendo Publicacoes
centralizada e preservando altura, tipografia, cores e espacamentos aprovados.

- [x] Titulo da apresentacao alterado para `Olá!`, mantendo `Sobre` na aba e o estilo existente.

- [x] A seta do perfil retorna a pagina de origem; trocas de aba substituem a URL
  atual sem criar entradas extras no historico e sem retorno intermediario a Sobre.

## Capa padrao do perfil - 2026-09-27

Referencia: imagem de ceu azul e nuvens gerada e aprovada pelo usuario em conversa.
Builder/Quick Copy indisponivel; PROTO-INVENTORY consultado. Decisao no ADR 0533.

- [x] Substituir o degrade padrao pela imagem aprovada, sem alterar altura ou abas.
- [x] Preservar capas personalizadas e fallback para imagem indisponivel.
- [x] Usar next/image responsivo e imagem decorativa com alt vazio.

Biome e testes frontend aprovados; lint geral bloqueado por erros preexistentes
em community-detail.tsx e auth/redirect/logic.tsx. Sem backend, banco ou env nova.

Build e lint dos arquivos alterados aprovados. Smoke Playwright local em 390 e
1440px com perfis reais: imagem carregada, altura de 132px, capa personalizada
preservada e fallback por falha de rede aprovados. Capturas inspecionadas.
Ajuste de 28/09/2026: link de avaliacoes na aba do proprio perfil. ADR-0537.

- [x] Reutilizar o bloco do painel com todos os textos originais.
- [x] Exibir antes das avaliacoes somente para o psicologo autenticado dono do perfil.
- [x] Manter link desfocado, copia bloqueada e convite de upgrade para plano gratuito.
- [x] Preservar a aba publica dos visitantes e bloquear copia enquanto acesso nao confirmado.

Validacao: build frontend, testes frontend, lint dos arquivos alterados, Biome
direcionado, ADRs e tasks aprovados. Componentes reais renderizados em 390/1440px,
com/sem bloqueio, sem overflow; capturas inspecionadas. Preview do perfil completo
nao carregou os dados locais, portanto QA autenticada real permanece pendente.
Check global bloqueado por formatacao preexistente em mentor-author-ranking.test.mjs.

Ajuste de 28/09/2026: Open Graph do link de avaliacao. ADR-0538.

- [x] Gerar metadata no servidor para o profissional indicado pela query.
- [x] Reutilizar foto versionada e descricao do perfil sem alterar a imagem.
- [x] Usar titulo Avalie seguido do nome do profissional em OG e Twitter.
- [x] Preservar destino de avaliacao, noindex e autenticacao para envio.
- [x] Cobrir fallback sem perfil/API e codificacao do identificador em testes.

Validacao: build Next 16.3.3, suite frontend, lint/Biome direcionados aprovados.
Smoke local com dados publicos reais de homolog e user-agent de crawler: HTTP 200
sem login, titulo Avalie + nome, paridade de imagem/descricao, destino correto e
imagem HTTP 200 confirmados. Primeira consulta do perfil caiu no fallback durante
compilacao local; repeticao apos compilacao concluida passou.
Check geral segue bloqueado pela formatacao preexistente em mentor-author-ranking.test.mjs.

Ajuste de 28/09/2026: exclusao de avaliacao pelo proprio autor. ADR-0539.

- [x] Autoria verificada no backend com filtro da sessao, sem permissao ao avaliado.
- [x] Exclusao logica e recalculo de nota/contagem em transacao Serializable.
- [x] Acao em Avaliacoes feitas com confirmacao, estado pendente e erro recuperavel.
- [x] Invalidar caches relacionados e retornar a primeira pagina apos exclusao.
- [x] Disponibilizar Avaliacoes feitas tambem a autores com papel psicologo.
- [x] Testes de seguranca/autoria, media, exclusao repetida e falha no recalculo.

Deploy: contrato aditivo, sem migration/env/dependencia nova. Rollback de codigo
nao restaura avaliacoes excluidas. Nenhuma exclusao de dados reais no smoke.

Validacao: builds frontend/backend e tipos aprovados; suite frontend aprovada
(um skip preexistente de symlink Windows). Backend: 835/836 na suite completa,
unico erro por disco cheio; repeticao isolada passou apos liberar cache webpack.
Oito testes novos de autoria/recalculo passaram. Componente real da confirmacao
validado em navegador isolado 390/1440px: cancelar, Escape, foco e ausencia de
overflow; nenhum DELETE enviado. QA com exclusao autenticada real nao executada.
Check global frontend segue bloqueado pela formatacao preexistente de
mentor-author-ranking.test.mjs; lint e Biome dos arquivos alterados aprovados.

Refinamento WhatsApp aprovado em 11/10 (ADR-0599): ordem votos, comentario, WhatsApp, salvar, compartilhar substitui a posicao anterior depois de Compartilhar. Desenho de 16px com alvo de toque preservado. Implementado; check frontend completo e build aprovados (.tmp/oct11-whatsapp-position-check.log e .tmp/oct11-whatsapp-position-build.log). Visual do refinamento pendente; browser automatizado indisponivel. Sem commit/push/deploy deste ajuste.
Em consolidacao para publicacao autorizada: [TASK-313 - Contato, notificacoes e publicacao](TASK-313-community-interaction-refinements.md), junto das alteracoes locais de SendNF e upgrade. SEO de outro chat excluido. Migracao e ledger aprovados em PostgreSQL local isolado; gates completos e rollout ainda pendentes.

Refinamento local de 05/11: [TASK-318 - Convites de avaliacao](TASK-318-evaluation-invitation-ui.md).

Experimento local de 09/11: [TASK-319 - Pool de players no diretorio](TASK-319-directory-player-pool.md).

Ajustes locais de legendas de 09/11: [TASK-320 - Interface de legendas](TASK-320-caption-interface-refinements.md).

| 334 | [TASK-334 - Diagnostico privado da cadeia de proxies](TASK-334-private-proxy-diagnostic.md) | Concluida |
Preparacao local de 12/11: [TASK-333 - Conversoes Meta e bloqueio de conformidade](TASK-333-meta-marketing-conversions.md). Stripe Subscribe preparado e desativado; persistencia real, consentimento e retries pendentes. Nenhuma ativacao externa.

| 335 | [TASK-335 - Consentimento antes de medir conteudo](TASK-335-content-measurement-consent.md) | Em andamento |

| 336 | [TASK-336 - Opcoes iniciais de preferencias](TASK-336-privacy-preselected-options.md) | Concluida |

| 337 | [TASK-337 - Contact de visitantes](TASK-337-guest-whatsapp-conversions.md) | Concluida |

| 338 | [TASK-338 - Prioridade de cookies](TASK-338-privacy-overlay-priority.md) | Concluida |

| 339 | [TASK-339 - Medição de posts anônimos](TASK-339-anonymous-post-measurement.md) | Concluida |

| 340 | [TASK-340 - Preparação de checkout](TASK-340-checkout-delivery.md) | Concluida |

| 341 | [TASK-341 - Ordem da fila de checkout](TASK-341-checkout-queue-order.md) | Concluida |

| 342 | [TASK-342 - Configuração de InitiateCheckout](TASK-342-checkout-activation.md) | Concluida |

| 343 | [TASK-343 - Acesso às preferências de cookies](TASK-343-cookie-preferences-entry.md) | Concluida |

| 344 | [TASK-344 - Consentimento profissional Google](TASK-344-professional-google-consent.md) | Em andamento |

| 345 | [TASK-345 - Entrada no checkout](TASK-345-checkout-entry.md) | Concluida |

| 346 | [TASK-346 - Primeira assinatura paga](TASK-346-subscribe-activation.md) | Concluida |

| 347 | [TASK-347 - Reels, perfis e aceite parcial](TASK-347-reels-profile-release.md) | Em andamento |
| 348 | [TASK-348 - Comentario sobreposto e perfil](TASK-348-reels-overlay-profile-preview.md) | Em andamento |
| 349 | [TASK-349 - Reels compartilhado](TASK-349-shared-reel-experience.md) | Em andamento |
| 350 | [TASK-350 - Capa da comunidade](TASK-350-community-cover-clean.md) | Em andamento |
| 351 | [TASK-351 - Cards e final da publicacao](TASK-351-community-cards-post-footer.md) | Concluida localmente |
| 352 | [TASK-352 - Teclado iOS e audio](TASK-352-reels-ios-audio.md) | Em andamento |
| 353 | [TASK-353 - Downloads de video no admin](TASK-353-admin-video-downloads.md) | Em andamento |
| 354 | [TASK-354 - Analise de experiencia](TASK-354-clarity-local.md) | Em andamento |
| 355 | [TASK-355 - Email de nova resposta](TASK-355-reply-email.md) | Concluida localmente |
| 356 | [TASK-356 - Conteudo publico no HTML](TASK-356-public-post-seo.md) | Em andamento |
| 357 | [TASK-357 - Sitemaps dinamicos](TASK-357-dynamic-sitemaps.md) | Concluida localmente |
| 358 | [TASK-358 - Capa real de videos](TASK-358-video-share-thumbnail.md) | Concluida localmente |
| 359 | [TASK-359 - Transcricao unica no post](TASK-359-single-post-transcript.md) | Concluida localmente |
| 360 | [TASK-360 - Carregamento inicial do feed](TASK-360-home-loading-performance.md) | Concluida localmente |
| 361 | [TASK-361 - CSP, descoberta e acessibilidade](TASK-361-pagespeed-security-accessibility.md) | Concluida localmente |
| 362 | [TASK-362 - Cookies e avatares no diretorio](TASK-362-directory-loading.md) | Concluida localmente |
| 363 | [TASK-363 - Estabilidade e legibilidade do perfil](TASK-363-profile-performance.md) | Concluida localmente |
| 364 | [TASK-364 - Isolamento e primeira capa do Reels](TASK-364-reels-isolation.md) | Em andamento |
| 365 | [TASK-365 - Primeiro desenho do post](TASK-365-post-first-paint.md) | Concluida localmente |
| 366 | [TASK-366 - Ativacao na central de notificacoes](TASK-366-notification-entry.md) | Concluida localmente |
| 367 | [TASK-367 - Visibilidade do ver mais](TASK-367-read-more-visibility.md) | Concluida localmente |
| 368 | [TASK-368 - Manifesto runtime do adapter](TASK-368-adapter-runtime-manifest.md) | Concluida localmente |
| 369 | [TASK-369 - Medicao Google com consentimento independente](TASK-369-google-measurement.md) | Implementada localmente; ativacao pendente |

| 370 | [TASK-370 - Preferencias de campanhas unificadas](TASK-370-unified-campaign-preferences.md) | Concluida localmente |

| 371 | [TASK-371 - Medicao da entrada no checkout Google](TASK-371-google-checkout-entry.md) | Concluida localmente |
| 372 | [TASK-372 - Manifesto runtime do adapter no admin](TASK-372-admin-adapter-runtime.md) | Concluida localmente |
| 373 | [TASK-373 - Restaurar link de avaliacoes](TASK-373-review-sharing-restoration.md) | Em validacao |
| 374 | [TASK-374 - Origem de campanhas no GA4](TASK-374-google-traffic-attribution.md) | Concluida localmente |
| 375 | [TASK-375 - Campanhas sem catalogo no GA4](TASK-375-dynamic-campaign-labels.md) | Concluida localmente |

| 376 | [TASK-376 - Paginas e comunidades no GA4](TASK-376-google-community-pages.md) | Implementada localmente; configuracao GA4 pendente |

| 377 | [TASK-377 - Eventos confirmados no Pixel e API da Meta](TASK-377-meta-pixel-events.md) | Concluida |

| 378 | [TASK-378 - Inventario e visitas de pagina no Pixel](TASK-378-meta-pixel-page-views.md) | Concluida |

| 379 | [TASK-379 - Simplificar aviso de cookies](TASK-379-simple-cookie-notice.md) | Concluida localmente |
| 380 | [TASK-380 - Responder nas acoes de comentarios](TASK-380-reply-action-label.md) | Concluida localmente |
| 381 | [TASK-381 - Editor de respostas no iPhone](TASK-381-ios-reply-editor-zoom.md) | Concluida localmente; confirmacao em iPhone pendente |
| 382 | [TASK-382 - Avisos de fim da cortesia](TASK-382-courtesy-expiry-notices.md) | Em implementacao local |
| 383 | [TASK-383 - Aviso de valores antes do WhatsApp](TASK-383-whatsapp-pricing-notice.md) | Implementada localmente; publicacao pendente |
| 384 | [TASK-384 - Diagnostico da confirmacao de cadastro](TASK-384-registration-confirmation-diagnostics.md) | Implementada localmente; conferencia visual pendente |
| 385 | [TASK-385 - Contraste de descricoes e comentarios](TASK-385-community-text-contrast.md) | Implementada localmente |
| 386 | [TASK-386 - Controles explicitos dos videos inline](TASK-386-inline-video-controls.md) | Implementada localmente |
| 387 | [TASK-387 - Icone vazado e espacamento dos controles](TASK-387-video-controls-cutout.md) | Implementada localmente |
| 388 | [TASK-388 - Email de solicitacao de avaliacao](TASK-388-review-request-email.md) | Implementada localmente |
| 389 | [TASK-389 - Respostas profissionais em Oportunidades](TASK-389-opportunity-professional-replies.md) | Implementada localmente |
| 390 | [TASK-390 - Programa de indicacoes profissionais](TASK-390-professional-referrals.md) | Em implementacao local |

| 391 | [TASK-391 - Publicacao pela presenca na planilha e anonimato](TASK-391-editorial-sheet-eligibility.md) | Validada localmente; publicacao autorizada |

| 392 | [TASK-392 - Publicacao com nome e foto opcional](TASK-392-editorial-optional-photo.md) | Validada localmente; publicacao pendente |
| 393 | [TASK-393 - Exclusao administrativa e recuperacao de cadastro](TASK-393-admin-deletion-billing.md) | Validada localmente; publicacao pendente |
| 394 | [TASK-394 - Exclusao e encerramento separado do periodo gratis](TASK-394-referral-trial-admin-lifecycle.md) | Validada localmente; publicacao pendente |
| 395 | [TASK-395 - Teste gratis e cadastro indicado pendente](TASK-395-referral-admin-state.md) | Validada localmente; publicacao pendente |
| 396 | [TASK-396 - Cortesia durante teste de indicacao](TASK-396-courtesy-ongoing-referral-trial.md) | Validada localmente; publicacao pendente |
| 397 | [TASK-397 - Painel de indicacao recebida](TASK-397-admin-referral-panel.md) | Concluida localmente; sem publicacao |
| 398 | [TASK-398 - Bloqueio do cadastro indicado apos falha de retomada](TASK-398-referral-onboarding-resume-gate.md) | Validada localmente; sem publicacao |
| 399 | [TASK-399 - Link temporario da bio do Instagram](TASK-399-instagram-bio-redirect.md) | Validada localmente; sem publicacao |
| 400 | [TASK-400 - Posts programados sem emails automaticos](TASK-400-editorial-email-suppression.md) | Validada localmente; sem publicacao |
| 401 | [TASK-401 - Assinatura do usuario no teste gratis](TASK-401-user-referral-subscription.md) | Validada localmente; incidente de ativacao produtiva aberto |
| 402 | [TASK-402 - Motivo explicito de autoindicacao no admin](TASK-402-admin-referral-cpf-conflict.md) | Validado localmente; publicacao pendente |
| 403 | [TASK-403 - Verificacao de cadastro sem piscar](TASK-403-registration-navigation-cache.md) | Validada localmente; sem publicacao |
| 404 | [TASK-404 - Cor do aviso de inelegibilidade](TASK-404-referral-warning-color.md) | Validada automaticamente; sem publicacao |
| 405 | [TASK-405 - Confirmacao no primeiro contato pelo WhatsApp](TASK-405-first-whatsapp-confirmation.md) | Validada localmente; sem publicacao |
| 406 | [TASK-406 - Distribuicao de videos e personalizacao](TASK-406-personalized-video-distribution.md) | Implementacao parcial local; integracao pendente |
| 407 | [TASK-407 - Nucleo e largada persistente da distribuicao](TASK-407-distribution-initial-activation.md) | Validada localmente; sem ativacao |
| 408 | [TASK-408 - Retencao e atribuicao pelo perfil](TASK-408-distribution-retention-attribution.md) | Validada localmente; integracao pendente |
| 409 | [TASK-409 - Modal inicial e persistencia de temas](TASK-409-initial-theme-selection.md) | Integrada e validada localmente; release global pendente |
| 410 | [TASK-410 - Evidencia minima de videos](TASK-410-video-evidence-policy.md) | Implementada localmente; integracao pendente |
| 411 | [TASK-411 - Resultados confirmados persistentes](TASK-411-confirmed-distribution-results.md) | Concluida localmente, sem ativacao |
| 412 | [TASK-412 - Peso inicial aprovado da suavizacao](TASK-412-approved-conversion-prior.md) | Validada localmente; integracao pendente |
| 413 | [TASK-413 - Consumidor da fila no diretorio](TASK-413-directory-distribution.md) | Validada localmente; sem ativacao |
| 414 | [TASK-414 - Ingresso persistente posterior a largada](TASK-414-distribution-newcomer-enrollment.md) | Validada localmente; sem ativacao |
| 415 | [TASK-415 - Ingresso por publicacao e retomada](TASK-415-distribution-publication-entry.md) | Validada localmente; sem ativacao |
| 416 | [TASK-416 - Retomada apos contato confirmado](TASK-416-distribution-contact-resume.md) | Validada localmente; consumidor de feed pendente |
| 417 | [TASK-417 - Sequencia de destaques do feed nos reels](TASK-417-featured-feed-reels.md) | Validada localmente; sem publicacao |
| 418 | [TASK-418 - Ordem da fila na discussao](TASK-418-discussion-queue-order.md) | Validada localmente; sem publicacao |
| 419 | [TASK-419 - Candidatos do feed por profissional](TASK-419-feed-professional-candidates.md) | Validada localmente; consumidor adaptativo pendente |
| 420 | [TASK-420 - Composicao da dobra com catalogo e fila](TASK-420-feed-batch-composition.md) | Validada localmente; integracao publica pendente |
| 421 | [TASK-421 - Hierarquia de conversao na classificacao](TASK-421-conversion-ranking-hierarchy.md) | Validada localmente; integracao pendente |
| 422 | [TASK-422 - Persistencia de exposicoes qualificadas](TASK-422-qualified-exposure-storage.md) | Validada localmente; coleta publica pendente |
| 423 | [TASK-423 - Emissao e admissao de exposicoes](TASK-423-exposure-issuance-admission.md) | Validada localmente; integracao publica pendente |
| 424 | [TASK-424 - Coletor de reproducao qualificada](TASK-424-browser-qualified-playback.md) | Validada localmente; conexao ao feed pendente |
| 425 | [TASK-425 - Admissao HTTP de exposicoes](TASK-425-exposure-http-admission.md) | Validada localmente; desativada |
| 426 | [TASK-426 - Transporte de exposicoes no navegador](TASK-426-exposure-browser-transport.md) | Validada localmente; emissor pendente |
| 427 | [TASK-427 - Emissao de exposicoes nas entregas do feed](TASK-427-feed-exposure-emission.md) | Validada localmente; desativada |
| 428 | [TASK-428 - Pesos aprovados dos sinais de video](TASK-428-approved-video-signal-weights.md) | Validada localmente; integracao pendente |
| 429 | [TASK-429 - Retencao persistente por exposicao](TASK-429-retention-heartbeat-storage.md) | Validada localmente; desativada |
| 430 | [TASK-430 - Retencao medida no navegador](TASK-430-browser-retention-evidence.md) | Validada localmente; desativada |
| 431 | [TASK-431 - Consulta de evidencias reais de retencao](TASK-431-retention-evidence-cohorts.md) | Validada localmente; desativada |
| 432 | [TASK-432 - Origem consistente do resultado unico](TASK-432-contact-result-source-consistency.md) | Validada localmente; desativada |
| 433 | [TASK-433 - Atribuicao backend de video, perfil e contato](TASK-433-video-profile-contact-attribution.md) | Validada localmente; desativada |
| 434 | [TASK-434 - Conexao frontend da origem de contatos por video](TASK-434-frontend-video-contact-attribution.md) | Validada localmente; desativada |
| 435 | [TASK-435 - Consulta de conversao por video e contexto](TASK-435-conversion-evidence-cohorts.md) | Validada localmente; sem ativacao |
| 436 | [TASK-436 - Conversao real na composicao interna do feed](TASK-436-feed-conversion-ranking.md) | Validada localmente; sem ativacao |
| 437 | [TASK-437 - Evidencia de visitas ao perfil por video](TASK-437-profile-visit-evidence.md) | Validada localmente; sem ativacao |
| 438 | [TASK-438 - Atribuicao confiavel das acoes auxiliares](TASK-438-video-action-attribution.md) | Validada localmente; sem ativacao |
| 439 | [TASK-439 - Transporte das acoes auxiliares no frontend](TASK-439-video-action-frontend.md) | Validada localmente; sem ativacao |
| 440 | [TASK-440 - Coorte conjunta de performance dos videos](TASK-440-video-performance-evidence.md) | Validada localmente; sem ativacao |
| 441 | [TASK-441 - Interesse individual por entrega da dobra](TASK-441-batch-interest-evidence.md) | Validada localmente; sem ativacao |
| 442 | [TASK-442 - Dobras internas com observacoes persistidas](TASK-442-observed-feed-batches.md) | Validada localmente; sem ativacao |
| 443 | [TASK-443 - Estado persistido da dobra](TASK-443-persisted-feed-batch-state.md) | Validada localmente; sem ativacao |
| 444 | [TASK-444 - Avanco interno da dobra persistida](TASK-444-persisted-feed-advance.md) | Validada localmente; sem ativacao |
| 445 | [TASK-445 - Encerramento validado da observacao](TASK-445-feed-observation-close.md) | Validada localmente; sem ativacao |
| 446 | [TASK-446 - Profissionais do feed resolvidos no servidor](TASK-446-server-feed-professionals.md) | Validada localmente; sem ativacao |
| 447 | [TASK-447 - Transporte das dobras persistidas](TASK-447-feed-flow-transport.md) | Validada localmente; sem ativacao |
| 448 | [TASK-448 - Preferencia persistida de profissional oculto](TASK-448-hidden-professional-preferences.md) | Validada localmente; sem ativacao |
| 449 | [TASK-449 - Estado compartilhado de profissionais ocultos](TASK-449-hidden-professional-client.md) | Validada localmente; sem ativacao |
| 450 | [TASK-450 - Conteudo publico das dobras adaptativas](TASK-450-feed-flow-presentation.md) | Validada localmente; sem ativacao |
| 451 | [TASK-451 - Cliente do ciclo adaptativo](TASK-451-feed-flow-client.md) | Validada localmente; sem ativacao |
| 452 | [TASK-452 - Controlador compartilhavel da dobra](TASK-452-feed-flow-controller.md) | Validada localmente; sem ativacao |
| 453 | [TASK-453 - Integracao do ciclo adaptativo no frontend](TASK-453-adaptive-feed-integration.md) | Validada localmente; sem ativacao |
| 454 | [TASK-454 - Continuacao adaptativa dos reels apos o post](TASK-454-post-reels-adaptive-continuation.md) | Validada localmente; sem ativacao |
| 455 | [TASK-455 - Pergunta contextual de temas](TASK-455-contextual-theme-question.md) | Card integrado e validado localmente; sem ativacao, dependencias globais preservadas |
| 456 | [TASK-456 - Temas explicitos da conta na selecao do feed](TASK-456-account-theme-feed-selection.md) | Validada localmente; sem ativacao |
| 457 | [TASK-457 - Temas ocultados nas recomendacoes](TASK-457-hidden-theme-preferences.md) | Backend validado localmente; controles pendentes, sem ativacao |
| 458 | [TASK-458 - Cliente de temas ocultados](TASK-458-hidden-theme-client.md) | Validada localmente; controles pendentes, sem ativacao |
| 459 | [TASK-459 - Ocultacao de profissionais no fallback](TASK-459-hidden-professional-fallback.md) | Validada localmente; sem ativacao |
| 460 | [TASK-460 - Preferencias de ocultacao do visitante](TASK-460-guest-content-exclusions.md) | Validada localmente; sem ativacao |
| 461 | [TASK-461 - Aplicacao imediata das preferencias no feed](TASK-461-live-content-exclusions.md) | Validada localmente; sem ativacao |
| 462 | [TASK-462 - Preferencias na consulta tradicional da comunidade](TASK-462-community-post-exclusions.md) | Validada localmente; sem ativacao |
| 463 | [TASK-463 - Acoes de preferencia nos menus de conteudo](TASK-463-content-preference-menu-actions.md) | Validada localmente; sem ativacao |
| 464 | [TASK-464 - Edicao explicita dos temas preferidos](TASK-464-edit-content-theme-preferences.md) | Validada localmente; sem ativacao |
| 465 | [TASK-465 - Pagina de escolhas explicitas de conteudo](TASK-465-content-preferences-page.md) | Validada localmente; historico aprendido separado, sem ativacao |
| 466 | [TASK-466 - Reinicio do aprendizado do funil](TASK-466-reset-personalized-feed-learning.md) | Backend validado localmente; interface pendente, sem ativacao |
| 467 | [TASK-467 - Invalidacao de entregas encerradas](TASK-467-expired-feed-delivery.md) | Validada localmente; sem ativacao |
| 468 | [TASK-468 - Limpeza do aprendizado pela interface](TASK-468-learning-reset-interface.md) | Validada localmente; sem ativacao |
| 469 | [TASK-469 - Consolidacao diaria de desempenho](TASK-469-performance-history-snapshots.md) | Validada localmente; sem descarte ou ativacao |
| 470 | [TASK-470 - Leitura historica sem dupla contagem](TASK-470-performance-history-reader.md) | Validada localmente; sem descarte ou ativacao |
| 471 | [TASK-471 - Memoria minima de videos vistos e pulados](TASK-471-durable-video-memory.md) | Validada localmente; sem descarte ou ativacao |
| 472 | [TASK-472 - Ordem pessoal sem excluir videos do catalogo](TASK-472-video-memory-ordering.md) | Validada localmente; sem ativacao |
| 473 | [TASK-473 - Memoria entre superficies durante a rolagem](TASK-473-current-flow-video-memory.md) | Validada localmente; sem ativacao |
| 474 | [TASK-474 - Fechamento de observacoes entre superficies](TASK-474-cross-surface-observation-close.md) | Validada localmente; sem ativacao |
| 475 | [TASK-475 - Medicoes pendentes antes da selecao](TASK-475-feed-observation-barrier.md) | Validada localmente; sem ativacao |
| 476 | [TASK-476 - Recarregamento com continuidade de interesse](TASK-476-feed-reload-continuity.md) | Validada localmente; sem ativacao |
| 477 | [TASK-477 - Exploracao por escolhas persistidas](TASK-477-feed-exploration-selections.md) | Validada localmente; sem ativacao |
| 478 | [TASK-478 - Continuidade entre visitas](TASK-478-feed-visit-continuity.md) | Validada localmente; sem ativacao |
| 479 | [TASK-479 - Medicao da apresentacao](TASK-479-presentation-measurement.md) | Validada localmente; sem ativacao |
| 480 | [TASK-480 - Selecao da apresentacao](TASK-480-presentation-feed-selection.md) | Validada localmente; sem ativacao |
| 481 | [TASK-481 - Contrato da apresentacao](TASK-481-presentation-feed-contract.md) | Validada localmente; sem ativacao |
| 482 | [TASK-482 - Apresentacao no feed e reels](TASK-482-presentation-feed-ui.md) | Validada localmente; sem ativacao |
| 483 | [TASK-483 - Medicao da apresentacao por superficie](TASK-483-presentation-surface-measurement.md) | Validada localmente; sem ativacao |
| 484 | [TASK-484 - Fechamento da escrita de exposicoes antigas](TASK-484-exposure-retention-boundary.md) | Validada localmente; sem descarte ou ativacao |
| 485 | [TASK-485 - Consolidacao definitiva antes da retencao](TASK-485-finalized-performance-history.md) | Validada localmente; sem ativacao |
| 486 | [TASK-486 - Preferencias de conteudo no modo reels](TASK-486-reels-content-preferences.md) | Validada localmente; sem ativacao |
| 487 | [TASK-487 - Consentimento nas acoes de navegacao](TASK-487-navigation-measurement-consent.md) | Validada localmente; sem ativacao |
| 488 | [TASK-488 - Medicao de videos dentro do post](TASK-488-post-video-measurement.md) | Validada localmente; sem ativacao |
| 489 | [TASK-489 - Memoria na retomada da dobra carregada](TASK-489-loaded-feed-video-memory.md) | Validada localmente; sem ativacao |
| 491 | [TASK-491 - Vaga limitada para tema aprendido](TASK-491-learned-theme-slot.md) | Validada localmente; sem ativacao |
| 492 | [TASK-492 - Limpeza segura dos estados expirados](TASK-492-expired-feed-state-cleanup.md) | Validada localmente; sem ativacao |
| 493 | [TASK-493 - Interesse entre telas na dobra carregada](TASK-493-cross-surface-interest.md) | Validada localmente; sem ativacao |
| 494 | [TASK-494 - Acompanhamento interno de baixa conversao](TASK-494-low-conversion-monitoring.md) | Validada localmente; sem ativacao |
| 495 | [TASK-495 - Acompanhamento de pulos rapidos](TASK-495-quick-skip-monitoring.md) | Validada localmente; sem ativacao |
| 496 | [TASK-496 - Operacao segura de largada](TASK-496-distribution-activation-operation.md) | Validada localmente; sem ativacao |
| 497 | [TASK-497 - Ensaio com videos publicos reais](TASK-497-production-content-local-rehearsal.md) | Validada localmente; sem publicacao |
| 498 | [TASK-498 - Fila contextual sem medicao](TASK-498-contextual-feed-without-measurement.md) | Validada localmente; sem publicacao |
| 499 | [TASK-499 - Espera estavel de sessao e cadastro](TASK-499-registration-loading-shell.md) | Validada localmente; sem publicacao |
| 500 | [TASK-500 - Auxiliar de contrato no builder](TASK-500-backend-builder-contract-helper.md) | Validada localmente; correcao de deploy |
| 490 | [TASK-490 - Leitura Muse e acompanhamento](TASK-490-muse-read.md) | Implementada localmente; aceite externo pendente |
| 501 | [TASK-501 - Retorno ao diretório](TASK-501-psychologists-navigation-return.md) | Validada e publicada pela outra frente |
| 505 | [TASK-505 - Medição independente por vídeo](TASK-505-muse-video-measurement.md) | Implementada localmente; ativação pendente |

| 503 | [TASK-503 - Preferências sociais no Muse](TASK-503-muse-social-sharing.md) | Implementada localmente; ativação pendente |

| 504 | [TASK-504 - Bloqueadores de publicação do Muse](TASK-504-muse-publication-blockers.md) | Implementada localmente; aceite externo pendente |

| 506 | [TASK-506 - Resumo diário e operação Muse](TASK-506-muse-daily-operations.md) | Implementada localmente; ativação pendente |

| 507 | [TASK-507 - Mídia estruturada e escala Muse](TASK-507-muse-structured-media.md) | Validada localmente; conversão externa e ativação pendentes |

| 502 | [TASK-502 - Preferências de compartilhamento social](TASK-502-profile-social-sharing.md) | Validada localmente; sem publicacao |
| 508 | [TASK-508 - Candidato consolidado Muse desligado](TASK-508-muse-off-release-candidate.md) | Validada localmente; gate remoto pendente |
| 509 | [TASK-509 - Ciclo de vida da captura Muse P2](TASK-509-muse-contact-lifecycle.md) | Concluída localmente |
