# Distribuicao de videos e personalizacao da Lectum

Data: 2026-12-19.
Status: especificacao consolidada para implementacao; nao descreve funcionalidade ja entregue.
Task principal: [TASK-406](TASK-406-personalized-video-distribution.md).
Confirmacao de contato: [TASK-405](TASK-405-first-whatsapp-confirmation.md).
Decisao tecnica: [ADR-0767](../../adrs/0767-personalized-video-distribution.md).

## 1. Objetivo e limites

Gerar encaminhamentos qualificados ao WhatsApp, distribuindo resultados entre
psicologos, sem perder a relevancia para cada visitante. Clique nao comprova
mensagem enviada, consulta marcada ou paciente convertido. Tres cliques nao
garantem um contato efetivado.

O profissional e a unidade da distribuicao; o video e a unidade da escolha de
conteudo. Mais videos oferecem variedade e oportunidades de encontrar conteudo
melhor, mas nao multiplicam automaticamente a cota do profissional.
Nao avaliar qualidade clinica nem inferir diagnosticos.

Esta consolidacao prioriza as ultimas decisoes explicitas da conversa.
Respostas isoladas como "sim" sem a pergunta correspondente nao comprovam
valores numericos. Parametros sem evidencia ficam indicados como pendentes.

## 2. Elegibilidade

- Aplicar primeiro disponibilidade real, publicacao, moderacao, acesso e contexto.
- Video removido, bloqueado ou indisponivel nao entra no feed, reels ou conjunto
  elegivel do profissional. Revalidar tambem na entrega e na abertura.
- Nao excluir video apenas por ser antigo. Nao ha corte automatico de 45 dias.
- Profissional sem video elegivel em uma superficie e pulado nela, sem perder
  prioridade nas superficies em que tem video.
- Apresentacao e respostas possuem elegibilidades independentes. Um profissional
  pode ter somente uma delas.
- Preservar regras atuais de verificacao e direito de publicacao. Nao inventar
  novo direito de acesso em funcao de um video antigo.
- Na comunidade, o tema limita os candidatos. Na home, contexto e preferencias
  orientam a mistura de temas.
- Mistura aprovada em 21/12/2026: preservar interessados e alternar os temas
  escolhidos nas vagas novas, respeitando a fila dentro do tema. Ampliacao aprovada
  em 22/12/2026: ate uma vaga nova por dobra da home pode usar tema aprendido pela
  navegacao, sem deslocar continuacoes de interesse nem incluir temas ocultados.
  Alem dessa vaga, o fallback para outros temas permanece quando faltar conteudo
  elegivel nos escolhidos. Nao ampliar o contexto dentro de uma comunidade.
- Exclusao explicita de tema/profissional prevalece sobre recomendacao automatica.
  Indisponibilidade e ocultacao explicita nao se confundem com "ja assistido".

## 3. Fila global e resultado

- Uma prioridade comercial compartilhada entre home, comunidades, reels,
  perfil e diretorio de psicologos. Nao criar saldos independentes por feed.
- Resultado novo: primeiro encaminhamento confirmado identificavel do par
  visitante/profissional, sem janela recorrente de 30 dias.
- Contato pelo perfil, diretorio ou outra origem tambem movimenta o saldo.
- A cada tres resultados novos validos da rodada, o profissional vai ao fim da
  fila, mesmo se recebeu esses resultados estando fora da faixa preferencial.
- A mutacao da rodada deve ser atomica e idempotente; retries, duplo clique,
  retorno do aplicativo e eventos concorrentes nao podem contar duas vezes.
- A prioridade nao implica exclusividade nem garante clique. Ausencia de clique
  nao autoriza mostrar indefinidamente o mesmo conteudo para a mesma pessoa.
- Depois do contato, retirar aquele profissional do aprofundamento recomendado
  para esse visitante, preservando outros profissionais que despertaram interesse.
  Perfil, busca e acesso direto continuam possiveis.
- A rejeicao ou o esgotamento local de videos nao rebaixa o profissional para
  outros visitantes.
- Os campos de saldo devem distinguir total de primeiros contatos, progresso
  da rodada e exposicoes recebidas. Nao usar um contador ambiguo para tudo.

### Limites de identidade

Para autenticados, usar identidade da conta; para anonimos, identidade first-party
permitida pelo contrato de privacidade existente. Nao prometer identificar a
mesma pessoa para sempre entre navegadores, dispositivos ou limpeza de dados.
Nao usar fingerprinting para preencher essa lacuna.

Ao associar identidade anonima a uma conta, reconciliar pares ja conhecidos sem
criar resultados adicionais. Exclusao de conta/dados exige politica especifica;
a deduplicacao nao autoriza retencao ilimitada de dados pessoais.

## 4. Prioridade inicial

- Comeca no primeiro video publicado elegivel, nao na criacao da conta.
- Dura ate os primeiros cinco resultados unicos do profissional, mesmo apos 30 dias.
- O total de cinco e global: se veio so da apresentacao, encerra tambem a
  preferencia inicial nas comunidades.
- A entrada em cada superficie depende de ter video elegivel nela. Nao esperar
  resposta na comunidade para permitir prioridade no diretorio.
- A reserva de lancamento entra apenas nas vagas novas da dobra; nao desloca
  profissional que ja despertou interesse no visitante.
- Teto aprovado: no maximo uma das cinco vagas de cada nova dobra e reservada
  ao lancamento. Sem vaga nova, nao ha reserva; interesse existente nao e deslocado.
  Iniciantes continuam elegiveis pela fila normal, sem reserva adicional.
  A inicializacao de profissionais antigos exige fechamento antes da ativacao.
- Publicar, substituir ou apagar videos nao reinicia os cinco primeiros resultados.

## 5. Dobras adaptativas

Uma dobra e um grupo logico de recomendacao, nao uma pagina ou barreira visual.

1. Selecionar cinco profissionais elegiveis para o visitante/contexto, priorizando
   a frente da fila e respeitando a reserva limitada de lancamento.
2. Mostrar inicialmente um video de cada um.
3. Avaliar o comportamento na dobra anterior para preencher a proxima.
4. Manter os profissionais que despertaram interesse, com outro video elegivel.
5. Preencher as vagas restantes com novos profissionais da fila.
6. Sem interesse em nenhum dos cinco, substituir os cinco.
7. Continuar aprofundando enquanto houver interesse e conteudo elegivel.
8. Se houve interesse e o video seguinte foi fraco, dar mais uma oportunidade
   antes de substituir. Uma nova resposta positiva restabelece o interesse.
9. Sem outro video elegivel daquele profissional, passar para outro candidato.

Manter historico e interesse por visitante; nao aplicar penalidade global.
Nao usar o antigo lote fixo de oito profissionais e quatro aparicoes.

Preparar candidatos antecipadamente, mas decidir a proxima dobra com sinais
recentes antes de entrega-la. Nao embaralhar itens ja visiveis. Falta de sinais
enquanto a pessoa ainda esta assistindo nao equivale a desinteresse.
Com menos de cinco elegiveis, entregar os disponiveis sem duplicacoes artificiais.

## 6. Escolha do video e do post

- Ordem conceitual: contexto/tema -> profissional -> melhor video elegivel ->
  post original ao qual o video pertence. Engajamento do post nao comanda a fila.
- Preservar identidade do par post/video em paginacao, abertura e retorno.
- Em "Ver mais respostas", o video destacado no feed deve ser o primeiro no post,
  desde que ainda esteja disponivel.
- Conversao e retencao devem considerar amostra, exposicao, duracao e contexto.
  Um clique em duas exposicoes nao estabelece um campeao definitivo.
- Videos novos sao testados gradualmente; a exploracao usa as oportunidades do
  proprio profissional, nao gera cotas extras por upload.
- Priorizar conteudos consolidados no inicio quando houver candidatos suficientes.
  Nao impedir entrada de profissional sem historico.
- Registrar quando um segundo video perde interesse para ajustar sua ordenacao
  futura, sem concluir que todo o profissional e inadequado.
- Aprovado em 2026-12-20: proteger os tres primeiros videos com os melhores
  consolidados disponiveis. Depois, explorar em ate 20% das escolhas de video do
  proprio profissional, sem cota extra por publicacao. Sem consolidados, usar
  os videos disponiveis normalmente.
- Esclarecimento aprovado em 2026-12-21: o denominador da exploracao e a
  escolha de video, nao a exposicao qualificada. Um video novo selecionado
  consome sua vaga de teste mesmo se o visitante o pular. Essa selecao nao
  registra exposicao qualificada, interesse ou clique, nem movimenta a fila.
  Manter a medicao independente de cinco segundos com 80% visivel.
  Na integracao, contabilizar somente selecoes persistidas com sucesso;
  retries, retomadas e requisicoes concorrentes perdedoras nao podem cobrar
  novamente a mesma escolha. O limite precisa ser validado atomicamente.
- Aprovado em 2026-12-20: minimo inicial de 30 exposicoes qualificadas para
  considerar a amostra consolidada; suavizar conversao pela media do mesmo
  contexto. Consolidado nao significa alta conversao. Sem media disponivel,
  preservar estado desconhecido, sem taxa inventada. Peso inicial aprovado:
  30 oportunidades, configuravel independentemente do minimo de consolidacao.

## 7. Visualizacao, passagem e repeticao

- Medicao de exposicao vale tanto no feed quanto no modo reels.
- Exposicao qualificada aprovada: cinco segundos de reproducao efetiva com pelo
  menos 80% do video visivel. Pausa, buffering e aba oculta nao contam.
  Intervalos sobrepostos/retransmitidos nao multiplicam o tempo.
- Passagem rapida nao consome o lote de oportunidades qualificadas.
- Pulo em menos de dois segundos e sinal de desinteresse local; nao basta
  isoladamente para bloquear globalmente um profissional.
- Diferenciar tempo de reproducao, tempo visivel, trechos unicos assistidos,
  percentual assistido, som e interacao intencional.
- Aba oculta, video pausado, buffering e salto no playhead nao sao tempo assistido.
- A regra discutida de 50% assistido e um sinal inicial, nao criterio absoluto:
  comparar tambem tempo bruto, duracao e comportamento na dobra.
- Um video de sete minutos assistido pela metade nao deve ser reduzido a uma
  nota inferior automaticamente a outro de dois minutos assistido em 80%.
- O limiar de exposicao nao basta para declarar interesse. A composicao do sinal
  de interesse precisa estar versionada antes de ativar a decisao de continuidade.

### Rolagem continua versus recarregamento

- Na rolagem em andamento, nao repetir videos ja consumidos ou pulados, inclusive
  aqueles vistos dentro do post ou no reels.
- Ao recarregar, videos nao somem por terem sido vistos; mudam de prioridade:
  ineditos preferenciais -> ineditos fora da faixa -> pulados -> vistos.
- Dentro de pulados e vistos, usar a prioridade da fila como desempate, depois
  de respeitar os grupos anteriores.
- Videos sem exposicao qualificada e sem pulo podem voltar, inclusive no inicio.
- Nao usar 30 minutos como prazo para "esquecer" video assistido.
- A antiga quarentena fixa de 24 horas nao deve ser reintroduzida automaticamente.
- Repetir um post com outra resposta pode ocorrer, mas no feed deve haver cinco
  outros posts entre aparicoes do mesmo post.
- Se nao houver variedade suficiente, nao repetir o mesmo video nem quebrar
  silenciosamente a regra; entregar menos itens e indicar fim do conjunto.
- Esgotar candidatos significa esgotar os elegiveis daquele contexto/visitante,
  nao necessariamente todos os videos da Lectum.
- Ordenacao por ja visto nunca remove itens da pagina de psicologos.

## 8. Reels e diretorio

- Reels aberto pelo feed segue a sequencia de videos destacados do feed.
- Reels aberto dentro de um post comeca pelo video escolhido e prioriza as
  respostas daquele post. Depois volta a fila geral; nao expande automaticamente
  todas as respostas de cada novo post encontrado.
- Compartilhar IDs de conteudo consumido entre superficies e preservar contexto
  ao voltar ao feed.
- Diretorio: verificados antes dos gratuitos, tanto no explorar quanto na busca
  com filtros; aplicar prioridade entre os elegiveis de cada grupo.
- Filtro e compatibilidade com a demanda precedem prioridade comercial.
- Profissional visto pode reaparecer no diretorio apos filtro. Nao ocultar o
  catalogo porque houve uma impressao ou visualizacao anterior.
- Nao colocar respostas no lugar do video de apresentacao do diretorio.

## 9. Sinais de desempenho e atribuicao

Resultado primario: encaminhamento confirmado e deduplicado ao WhatsApp.
Sinais auxiliares: visita ao perfil pelo video, favorito do profissional,
retencao, compartilhamento, salvamento e voto util.

Hierarquia aprovada em 2026-12-20: priorizar conversao suavizada; em empate ou
sem referencia suficiente para estima-la, usar retencao e acoes de interesse.
Nao somar favoritos, compartilhamentos ou visitas como se fossem contatos.
Isso ordena videos dentro do contexto/profissional, nao substitui a fila.
Pesos aprovados em 2026-12-20: voto util 0,1; salvar video 0,2;
visitar perfil 0,2; compartilhar video 0,3; favoritar profissional 0,6;
clique valido no WhatsApp 1,0. A escala proposta anteriormente de 6 a 1
foi rejeitada e nao deve ser utilizada.

Retencao: 25% assistido vale 0,1; 50% vale 0,2; 75% vale 0,3;
100% vale 0,4. Creditar somente a maior faixa atingida, sem acumular marcos.
Usar conteudo efetivamente reproduzido com pelo menos 80% visivel; seeks,
pausa, buffering, aba oculta e repeticao de trechos nao ampliam a cobertura.
A pontuacao nao altera o limiar de interesse da proxima dobra.

Comparar taxas por oportunidades do mesmo contexto, com evidencia deduplicada.
Sinais auxiliares nao entram no contador de contatos; WhatsApp permanece como
criterio primario. Usar referencia comum independente e suavizacao de 30
oportunidades; sem referencia, nao inventar taxas nem resultados. A coleta e
consolidacao confiaveis continuam necessarias antes da ativacao publica.

- Voto util isolado nao basta para manter aprofundamento.
- As acoes possuem intencoes diferentes; nao soma-las como se fossem cliques.
- Registrar favoritar profissional e salvar video como eventos diferentes.
- Registrar acao de compartilhar sem afirmar que a mensagem foi entregue.
- Medir o caminho video -> perfil -> WhatsApp, atribuindo credito ao video de
  origem quando a ligacao for verificavel, sem criar dois resultados globais.
- Visitar o perfil pelo video tem peso menor que favoritar o profissional e
  nao movimenta a fila. Pesos aprovados: visita 0,2 e favorito 0,6.
- A visita ao perfil por aquele video basta para manter o profissional na
  proxima dobra, mesmo sem retencao minima. Nao reutilizar a mesma visita
  para renovar interesse em todas as dobras seguintes; vale a segunda chance
  aprovada quando o video seguinte tiver sinal fraco.
- WhatsApp confirmado pelo perfil recebe atribuicao do ultimo video daquele
  profissional que efetivamente levou ao perfil, por ate 24 horas dessa entrada.
  Retorno direto ao perfil preserva a atribuicao sem renovar o prazo; nova
  entrada por outro video do mesmo profissional substitui a origem.
- Fora da janela, o resultado continua valido para o profissional, sujeito a
  deduplicacao global, mas nenhum video recebe credito. Abertura da modal nao
  conta como confirmacao. Visita ao perfil nao vira um segundo resultado.
- Segmentar baixa conversao somente com oportunidades comparaveis e amostra
  suficiente. Nao classificar como fraco um profissional com duas exposicoes.
- Regra inicial aprovada em 2026-12-22: janela de 30 dias, minimo de 100
  oportunidades qualificadas; somente sinalizar se a referencia comparavel
  indicar pelo menos 5 cliques esperados e o resultado observado for menor
  que metade do esperado. Acompanhamento interno, sem penalidade na fila
  nem envio automatico de mensagens.
- Identificar frequencia elevada de rejeicao local; fluxo de emails e orientacoes
  e fase futura, nao acionar mensagens automaticamente nesta entrega.
- Regra inicial de pulos rapidos aprovada em 2026-12-22: ultimos 30 dias,
  pelo menos 100 passagens mensuraveis de 30 visitantes distintos, taxa de
  abandono antes de dois segundos pelo menos duas vezes a referencia do mesmo
  contexto. Excluir falhas de reproducao. Apenas acompanhamento interno.
- Aprendizado pode atualizar estimativas dentro dos limites definidos; nao pode
  alterar sozinho tres cliques por rodada, cinco iniciais, ocultacoes ou regras
  comerciais. Registrar versao e permitir rollback.

## 10. Primeiro contato pelo WhatsApp

Reutilizar a modal existente de aviso de atendimento pago em todas as origens.

- Primeiro contato global do visitante, nao primeiro contato por profissional.
- Com modal: abrir/fechar/cancelar nao conta; confirmar e prosseguir e o gatilho.
- Sem modal: contar o encaminhamento direto confirmado.
- Validar disponibilidade do profissional antes de registrar sucesso.
- Falha de consulta ou desistir antes do encaminhamento nao vira resultado.
- Persistir aceite conforme capacidade atual de conta/browser; nao forcar novo
  aceite por mudar de tela.
- Nao enviar usuario para contato real durante testes.
- Auditoria existente nao equivale a prova de cobertura de todas as entradas.

## 11. Temas e preferencias

### Selecao inicial

Layout APROVADO explicitamente em 2026-12-19: segunda revisao de theme-selection.html.
Usar nomes completos das comunidades ativas, carregados de todas as paginas do
catalogo. Novas comunidades entram automaticamente. Lista extensa tem rolagem
vertical propria, mantendo Pular e Continuar acessiveis.

- Modal somente na home, com selecao multipla e sem icones nos temas.
- "Pular" no canto superior direito.
- Salvar escolhas na conta e, quando possivel, no navegador para deslogados.
- Nao reapresentar automaticamente apos selecao; manter entrada para editar.
- Registrar separadamente exibicao, pulo e selecao vazia.
- Nao confundir escolher tema com seguir comunidade.
- Uma comunidade selecionada abre seu feed ao confirmar; duas ou mais mantem
  a home personalizada. Pular permanece na home. Redirecionar so na confirmacao,
  nunca durante hidratacao ou retornos futuros a home.

### Aprendizado e controles

- Nao criar botao de ativacao da personalizacao.
- Separar preferencia declarada, interesse aprendido e ocultacao explicita.
- Acesso pelo menu do conteudo e pela area de conta no perfil.
- "Nao mostrar este profissional" e "Nao tenho interesse neste tema" sao
  preferencias reversiveis nas configuracoes; explicito prevalece sobre inferido.
- Limpar historico aprendido mantem selecoes explicitas, ocultacoes e a integridade
  da deduplicacao de contatos, respeitando a politica de exclusao de dados.
- Nao enviar preferencias/interesses de saude mental a pixels publicitarios,
  SDKs externos de replay ou logs identificaveis.
- Aprendizado automatico nao remove as protecoes de privacidade atuais.
  A integracao precisa definir o que pode ser calculado localmente, persistido
  na conta e medido sob cada escopo existente.

### Pergunta contextual aprovada

- Apenas na home, em card branco nao bloqueante.
- Depois de conteudo sobre o mesmo tema: "Quer ver mais conteudos sobre [tema]?"
- Acoes: "Tenho interesse" e "Agora nao".
- Aceitar acrescenta o tema gradualmente, preservando profissionais com interesse.
- "Agora nao" adia; rolar sem responder nao recusa nem altera preferencias.
- Nunca sugerir tema explicitamente ocultado.
- Ficar longe do carrossel de seguir comunidades e de outras solicitacoes.
- Limites iniciais aprovados em 21/12/2026: no maximo uma pergunta por sessao,
  a partir da terceira dobra, com pelo menos cinco conteudos de distancia do
  carrossel de comunidades e de outras dicas. Continuar imediatamente apos
  um conteudo do tema. Manter os limites configuraveis.
- A pergunta complementa, nao substitui a modal inicial.
- Dica de criar post fica para a segunda/terceira dobra ou depois; nao compete
  com selecao de tema. Nao acrescentar dica redundante ao WhatsApp animado.

## 12. Apresentacao no feed

- Apos interesse no MESMO profissional em duas dobras, a apresentacao pode ocupar
  a vez dele na terceira, se elegivel e ainda nao consumida.
- Nao criar oportunidade extra, post persistido artificial ou comunidade ficticia.
- Se nao houver apresentacao elegivel, seguir com outra resposta do profissional.
- Compartilhar o historico de visualizacao com o diretorio/perfil.
- Mesmo visual do post original: foto, nome, selo e Favoritar; sem divisoria extra.
- Titulo "Ola, sou [nome]"; descricao real escrita no perfil, expansivel.
- Nao escrever "Apresentacao" no cabecalho; nao colocar "Ver mais respostas".
- Usar o video de apresentacao real, nunca o frame ilustrativo das previas.
- Verificar se a apresentacao melhora conversao em comparacao a outra resposta;
  nao tratar a hipotese como resultado comprovado.

## 13. Referencias visuais e status

Previas locais em out/content-preferences-preview:
- index.html: menus, acesso pelo perfil, preferencias com blocos brancos.
- topic-question.html: pergunta contextual.
- introduction-post.html: post com apresentacao, revisado conforme screenshot.
- Fontes Manrope do app, tokens reais e componentes existentes sao referencia.
- As previas anteriores foram aprovadas; o ultimo ajuste do cabecalho foi pedido
  pelo usuario e esta na referencia. Nao converter HTML de mockup em fonte de dados.
- theme-selection.html (segunda revisao): modal inicial aprovada, com comunidades reais.
- Implementacao responsiva mobile-first, acessibilidade, tema escuro e navegacao
  devem ser validados no produto real, nao apenas no HTML local.

## 14. Inventario inicial do codigo

Inspecao local em 2026-12-19; nao e auditoria exaustiva:

| Area | Fonte existente | Consequencia |
| --- | --- | --- |
| Aviso de preco | frontend/src/components/psychologists/whatsapp-pricing-provider.tsx | Reutilizar aceite e persistencia existentes |
| Botao de contato | frontend/src/components/psychologists/psychologist-whatsapp-redirect-button.tsx | Ja aguarda aviso antes da chamada de contato e tracking |
| CTA de comunidade | frontend/src/components/community/community-whatsapp-cta.tsx | Ja usa botao compartilhado; nao duplicar modal |
| Retencao | frontend/src/components/analytics/content-video-watch-tracker.ts | Ja mede segundos/trechos, com escopo de privacidade |
| Banco de retencao | backend/prisma/schema.prisma | Existem profile_video_watch_session e content_video_watch_session |
| Distribuicao atual | backend/src/modules/api/private/community/repositories/support/community-feed.ts | Pesos atuais nao representam automaticamente a nova politica |
| Recomendacoes | frontend/src/components/community/community-recommendations-carousel.tsx | Coordenar colocacao da pergunta com carrossel |
| Post original | frontend/src/app/app/community/[slug]/post/[id]/components/post-content.tsx | Reutilizar familia visual; sem inventar comunidade |

Nao fazer retrofit de uma politica nova mudando apenas pesos do ranking antigo.

## 15. Contratos tecnicos propostos

Proposta de arquitetura, nao schema ja implementado:
- Identidade de conteudo estavel por asset/versao, separada de URL temporaria.
- Evento com ID idempotente, instante, superficie, profissional, conteudo,
  post quando existente, sessao/dobra/posicao e versao da politica.
- Confirmacao de resultado e progresso da fila no backend, nunca contador
  confiado ao cliente. Nao coletar telefone/CPF/conteudo de mensagens para ranking.
- Estado do visitante separa historico de conteudo, preferencias e progresso da dobra.
- Cursor/snapshot mantem estabilidade de paginacao e permite revalidacao de
  disponibilidade; cliente nao decide elegibilidade comercial.
- Preparar contratos aditivos, migracao expansiva e fallback para frontend antigo.
- Falha de recomendacao nao bloqueia feed: fallback elegivel sem violar bloqueios
  explicitos nem reintroduzir conteudo moderado.
- A reserva de lancamento, exploracao e ajustes de modelos precisam de limites
  observaveis e chave de desativacao operacional.

## 16. Ordem de implementacao e validacao

1. Auditar entradas de WhatsApp e persistencia/identidade/privacidade; fechar
   semantica de evento confirmado e atribuicao.
2. Definir parametros ainda pendentes e contratos; criar migracoes aditivas.
3. Implementar eventos e testes de idempotencia/concorrrencia.
4. Implementar motor de fila e selecao como dominio testavel, separado do HTTP.
5. Integrar home/comunidade/reels/diretorio e persistencia do visitante.
6. Integrar controles aprovados e post de apresentacao sem usar dados ficticios.
7. Executar checks/builds, migracoes no banco LOCAL, testes de contrato e browser.
8. Comparar resultados e cobertura com sinais suficientes; modo sombra verifica
   decisoes, nao demonstra ganho de conversao.
9. Publicar apenas com autorizacao especifica e verificacoes do fluxo de deploy.
   Usuario quer lancamento para todos; isso nao dispensa verificacao local,
   controle operacional nem monitoramento apos ativacao.

### Casos minimos de aceite

- Dez retries do mesmo evento resultam em um unico contato contabilizado.
- Tres visitantes novos encerram uma rodada uma unica vez sob concorrencia.
- Mesmo visitante em feed, perfil e reels nao vira tres resultados.
- Quinto contato pela apresentacao encerra preferencia inicial nas comunidades.
- Sem video de resposta, profissional ainda pode aparecer no diretorio.
- Video moderado entre selecao e entrega nao aparece.
- A, B, C, D, E sem interesse viram cinco candidatos novos; interesse em A
  preserva A com outro video e substitui os demais.
- Interesse em duas dobras permite apresentacao na terceira sem slot extra.
- Pulo/retencao de A para visitante X nao altera elegibilidade para visitante Y.
- Conteudo consumido no post afeta feed e reels; reload reordena sem apagar catalogo.
- Busca preserva filtros e prioridade de verificados antes de gratuitos.
- Preferencia de tema nao segue comunidade; "Agora nao" nao cria ocultacao.
- Conta existente nao perde preferencias ao receber estado anonimo.
- Falha de storage/rede nao impede navegacao nem provoca escrita em producao.
- Revisar mobile 320/390px e desktop, teclado, leitor de tela e tema escuro.

## 17. Decisoes de ativacao e limites consolidados

Nao bloquear documentacao e auditoria por estes itens, mas nao ativar uma
implementacao com numeros inventados:
- Ordem inicial aprovada: sorteio unico dos profissionais elegiveis, salvo com o
  marco de ativacao. Recarregamento, reinicio e deploy nao refazem o sorteio.
  Depois da largada, a fila avanca pelos resultados, nao por novos sorteios.
- Cliques historicos: decisao encerrada. Contadores iniciam do zero na ativacao
  para todos os profissionais; historico anterior permanece nos relatorios.
  O marco deve ser persistido uma unica vez, sem reinicio por deploy ou processo.
  Sem marco configurado, a nova contagem permanece desativada.
- Interesse por retencao aprovado como regra inicial: 50% do conteudo com pelo
  menos 15 segundos efetivos OU 60 segundos efetivos independentemente do
  percentual, sempre com 80% visivel. Comparacao na dobra ajuda a ordenar,
  sem invalidar interesse apenas porque outro video reteve mais. Saltos nao
  contam como conteudo assistido; retransmissoes nao duplicam tempo. Minimo de
  amostra para ranking aprovado: 30 exposicoes qualificadas.
- Suavizacao aprovada: media do mesmo contexto com peso inicial equivalente a
  30 oportunidades, configuravel e independente do minimo de consolidacao.
  Ausencia de media continua desconhecida; nao usar taxa bruta como substituto.
- Pesos auxiliares aprovados conforme a secao de pontuacao; exploracao limitada
  a 20% das escolhas de video (denominador aprovado em 2026-12-21), com tres
  primeiras posicoes protegidas; atribuicao pelo perfil aprovada
  com janela de 24h e visita isolada aprovada para manter a proxima dobra.
- Descarte de eventos individuais apos 90 dias aprovado SOMENTE depois de
  confirmar a consolidacao das estatisticas por video/profissional/periodo.
  Falha de consolidacao impede exclusao. Preservar analise historica consolidada,
  preferencias explicitas e deduplicacao de contatos em estruturas separadas.
  TASK-485 implementa fechamento atomico local, desativado por padrao; ativacao
  exige inventario e autorizacao operacional. Expiracao de marcadores visto/pulado
  NAO foi aprovada; nao inferir reset desses marcadores pelo prazo dos eventos.
- Continuidade implementada nas TASK-476/478: retomar interesse do mesmo titular
  e contexto, sem usar 30 minutos para esquecer videos. Vinculos entre dispositivos
  exigem identidade comprovada; visitante anonimo desconhecido nao e unido.
  Snapshots de fluxo possuem retencao de 90 dias, separada da memoria minima de
  visto/pulado e das preferencias explicitas (TASK-471/492).
- Intervalo da pergunta e distancia do carrossel aprovados na secao 11; a
  documentacao antiga destes pontos como pendentes fica superada.
- Privacidade da primeira versao aprovada: preservar o fluxo e os gates atuais
  para visitantes novos e antigos. Com permissao valida, aprendizado automatico
  sem novo botao; sem permissao, feed contextual e fila sem gravar historico
  comportamental. Cadastro ou escolha de temas nao substituem permissao.
  Nao separar a permissao de campanhas nem criar nova modal nesta versao.

Pendencias devem ser fechadas uma por vez com o usuario quando forem decisao
de produto; detalhes estritamente tecnicos podem ser propostos com testes e ADR.
