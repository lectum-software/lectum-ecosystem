# TASK-406 - Distribuicao de videos e personalizacao

Status: implementacao e validacao local concluidas; publicacao/ativacao pendem de autorizacao.
Data: 2026-12-19.

## Escopo

Consolidar e implementar em etapas a [especificacao unica](VIDEO-DISTRIBUTION-SPEC.md),
substituindo propostas antigas explicitamente superadas na conversa.
Reutilizar a TASK-405 para confirmacao de WhatsApp, sem duplicar sua responsabilidade.

## Criterios de aceite

- [x] Consolidar regras finais, conflitos superados e referencias visuais.
- [x] Separar decisoes aprovadas de parametros ainda nao fechados.
- [x] Inventariar pontos iniciais reais de contato, retencao, feed e UI.
- [x] Concluir auditoria de identidade, privacidade e todas as entradas de contato.
- [x] Fechar os parametros pendentes antes da ativacao.
- [x] Implementar contratos/migracoes aditivos com validacao em banco local.
- [x] Implementar medicao e deduplicacao idempotentes.
- [x] Implementar fila global, lancamento e dobras adaptativas.
- [x] Integrar feed, reels, diretorio e persistencia por visitante.
- [x] Integrar interfaces aprovadas e apresentacao contextual.
- [x] Validar checks/builds, concorrencia, privacidade e browser real.
- [x] Registrar commits locais por etapa validada, sem push automatico.

## Riscos e operacao

As primeiras etapas abaixo sao historicas, nao retratam isoladamente o estado
atual. HTTP, banco e telas foram conectados nas tasks posteriores registradas
neste documento. Validacao usa PostgreSQL isolado e flags temporarias locais;
flags produtivas continuam desligadas. Conclusao do conjunto exige auditoria
final das superficies, privacidade, aprendizado por tema e relatorios.
Nao disparar emails, jobs, alteracoes de filas ou testes de contato reais.
Publicacao depende de nova autorizacao; aprovar preview nao publica sistema.

## Resultado desta etapa

Especificacao e ADR salvos no repositorio. Codigo atual auditado parcialmente.
Regras de retencao atuais dependem de escopo de medicao; nao remover gates para
satisfazer personalizacao automatica sem definir o contrato.
Layouts HTML locais sao referencia visual; as integracoes posteriores usam
componentes reais do produto. Consultar o progresso das tasks mais recentes.

## Verificacao desta etapa

- Teste existente whatsapp-pricing.test.mjs com Chrome/Playwright: 2 aprovados,
  nenhum ignorado. Cobre gates compartilhados e provider real (modal responsiva,
  cancelamento, recibos, troca de identidade e navegacao).
- O teste usa isolamento de rede; nao houve contato real nem escrita produtiva.
- Este resultado nao comprova deduplicacao vitalicia, atribuicao entre videos,
  motor de fila ou cobertura integral dos CTAs: esses pontos continuam pendentes.
- git diff --check: aprovado.
- Sem alteracoes em manifests ou schema nesta etapa.

## Nucleo de dominio local

- Politica de resultados: contatos confirmados, identidade canonica, exclusao
  de autocontato e deduplicacao vitalicia por visitante/profissional na projecao.
- Rodadas de tres resultados e prioridade inicial encerrada no quinto resultado.
- Selecao de cinco profissionais, continuidade de interesse, segunda chance,
  apresentacao contextual e exclusao de videos indisponiveis/vistos/pulados.
- Reserva aprovada de no maximo uma vaga nova; nao desloca interesse existente.
- A projecao nao substitui constraints, transacoes ou conciliacao de identidade.
  Persistencia, concorrencia e integracao com as telas continuam pendentes.
- TypeScript inicial aprovado. A falta de DATABASE_URL foi resolvida para os
  testes com PostgreSQL local isolado; nenhum banco produtivo acessado.
- Sorteio e marco de ativacao persistidos na etapa TASK-407. Integracao pendente.

## Progresso posterior (2026-12-20)

- TASK-411 concluiu ledger persistente, deduplicacao concorrente, conciliacao de
  identidade e retomada de contatos confirmados. A contagem permanece opt-in.
- TASK-412 aplicou peso inicial aprovado de 30 oportunidades na suavizacao.
- TASK-413 conecta a fila ao diretorio apos filtros e antes da paginacao,
  com validacao de assets e fallback. Ainda nao habilitado.
- TASK-414 adiciona ingresso idempotente posterior a largada no diretorio;
  TASK-415 conecta publicacao de apresentacao, posts e respostas, com reconciliacao
  de ingressos perdidos e validacao independente das tres superficies.
- TASK-416 prepara retomada do lote apos contato; TASK-417 transporta o destaque
  exato do feed aos reels; TASK-418 compartilha a ordem da fila dentro do post.
  TASK-419 prepara candidatos por profissional, sem ranking por votos do post.
- TASK-420 compoe fila, catalogo paginado e retomada de contatos em servico
  interno testado; o classificador com evidencias ainda precisa ser conectado.
- TASK-421 implementa a precedencia aprovada da conversao suavizada sobre a
  ordem auxiliar. Repositorio de evidencias e composicao auxiliar ainda pendentes;
  essa politica isolada nao representa ranking publico ativado.
- TASK-422 adiciona persistencia idempotente de exposicoes qualificadas e consulta
  por contexto/video, sem habilitar coleta. Emissao de exposicoes, validacao de
  heartbeat HTTP e consolidacao historica continuam pendentes.
- TASK-423 liga emissao interna ao catalogo pontual e admite snapshots estritos
  por ID persistido, com identidade de midia e revalidacao de disponibilidade.
  A rota HTTP e o tracker publico ainda nao estao conectados.
- TASK-424 implementa coletor de reproducao visivel no navegador, separado da
  analytics legada. Testado com video real no Chrome; binding de entrega e
  transporte continuam pendentes, sem coleta publica habilitada.
- TASK-425 monta admissao HTTP desativada por padrao, revalidando permissao e
  sessao existente, sem criar exposicoes. Transporte frontend e emissor no feed
  ainda precisam ser conectados e validados juntos.
- TASK-426 conecta o coletor a transporte limitado e binding opcional de entrega;
  emissao publica confiavel e validacao ponta a ponta continuam pendentes.
- TASK-427 conecta emissao confiavel nas paginas de home/comunidade e compartilha
  IDs entre card e reels, com retomada do player inline e testes HTTP/PostgreSQL.
  Coleta segue desativada; outras superficies e ranking adaptativo pendentes.
- TASK-428 registra os pesos enviados pelo usuario e implementa avaliacao auxiliar
  por oportunidade, com faixas exclusivas de retencao e conversao primaria.
  Coleta/consolidacao desses sinais e conexao ao feed publico seguem pendentes.
- TASK-429 prepara admissao e persistencia de retencao por exposicao, com
  duracao confiavel do asset e compatibilidade com heartbeats antigos.
  Frontend ainda nao envia os trechos de midia; coleta permanece desativada.
- TASK-430 conecta trechos medidos no navegador ao heartbeat, negociando suporte
  com o backend antes de ampliar o contrato. Validacao local concluida;
  nao ativa coleta nem altera a fila.
- TASK-431 prepara consulta consistente de retencao por video/contexto/periodo,
  separando desconhecido de faixa zero e excluindo candidatos da referencia.
  Validacao local concluida com PostgreSQL real; ainda sem classificador publico conectado.
- TASK-432 corrige a origem do primeiro resultado em conciliacao fora de ordem
  e uniao visitante/conta; validada em PostgreSQL real, sem atribuicao por video.
- TASK-433 implementa persistencia e API de entrada no perfil a partir do video,
  com atribuicao de contato direto ou via perfil por 24h. Validada com 28 testes
  reais PostgreSQL/HTTP; base para a conexao frontend da TASK-434.
- TASK-434 conecta origem de perfil/contato no frontend compartilhado e
  post original; validada contra rotas reais, sem ativacao. Nova aba e
  superficies sem entrega emitida permanecem sem nova atribuicao.
- TASK-435 adiciona consulta interna de conversao por video/contexto sobre
  exposicoes e origens canonicas do ledger; nao substitui consolidacao duravel.
- TASK-436 conecta conversao real ao compositor interno de catalogo/fila/dobra,
  preservando contexto e identidade da midia. Ainda sem ligacao ao feed publico.
- TASK-437 prepara contagens de visita ao perfil por video/contexto, sem confundir
  visita precoce com exposicao qualificada ou resultado de WhatsApp.
- TASK-438 persiste acoes auxiliares somente com exposicao confiavel e mutacao
  real autenticada, com deduplicacao concorrente. Transporte frontend e consulta
  conjunta de performance permanecem pendentes; API segue desligada por padrao.
- TASK-439 conecta confirmacoes de util/salvar/compartilhar/favoritar no frontend
  quando existe entrega emitida. Sem ativacao; a consulta conjunta dos sinais
  e o ranking adaptativo publico continuam pendentes.
- TASK-440 une conversao canonica, acoes, visitas e retencao por entrega no
  compositor interno, com denominador comum e pesos aprovados. Validada com
  PostgreSQL/HTTP reais; sem ativacao publica ou limpeza de eventos.
- TASK-441 prepara leitura individual de retencao e visita ao perfil por entrega,
  sem transformar ausencia de medicao em rejeicao. Orquestracao publica pendente.
- TASK-442 conecta a evidencia individual ao compositor interno: retencao/perfil,
  observacao pendente, segunda chance e exclusao de contato confirmado.
  Estado de encerramento precisa vir do servidor; persistencia e rota pendentes.
- TASK-443 persiste os membros e contadores da dobra com identidade, contexto,
  revisao concorrente e validade de 90 dias. Orquestracao publica, fechamento
  automatico e historicos de paginacao ainda precisam ser conectados.
- TASK-444 conecta inicio, retomada e avanco internos ao snapshot com CAS e ao
  historico persistido de entregas; ainda sem transporte publico.
- TASK-445 admite encerramento de observacao por HTTP com identidade, revisao e
  entrega atual, sem aceitar progresso do navegador nem inferir rejeicao sem
  medicao. Ligacao da emissao ao frontend depende do transporte publico da dobra.
- TASK-446 retira a lista de profissionais do contrato do ciclo persistido e
  resolve o pool pelo banco/catalogo, sem alterar fila nem ativar feed publico.
- TASK-447 prepara transporte HTTP do ciclo persistido, inicio idempotente e
  DTO minimo, com nova flag desativada. Hidratacao/frontend continuam pendentes.
- TASK-448 conecta preferencias explicitas de profissionais ocultos da conta
  ao transporte; visitantes, temas e interfaces ainda pendentes.
- TASK-449 prepara o cliente autenticado e o cache compartilhado de ocultacao/
  restauracao, com isolamento de conta e confirmacao do servidor. Controles nao
  sao montados enquanto o feed adaptativo ainda nao esta conectado.
- TASK-450 acrescenta posts publicos a entrega persistida, conservando ordem,
  video selecionado e exposicao, com revalidacao de disponibilidade e anonimato.
- TASK-451 prepara contrato e transporte frontend de inicio/retomada/avanco,
  com isolamento de identidade/permissao e validacao da midia selecionada.
- Continuam pendentes integracao adaptativa home/comunidade/
  reels, telemetria qualificada e consolidacao/retencao, controles visuais restantes
  e validacao integrada. Os criterios globais acima nao estao concluidos.

## Integracao em andamento (TASK-453)

O consumidor adaptativo agora esta ligado a home/comunidade em destaque e aos
reels abertos pelo feed, condicionado aos gates existentes. Compartilha entregas
do servidor, encerramento com evidencia pendente, passagem neutra e retomada
individual apos contato. Busca e filtros conservam o caminho legado.

Isto ainda nao encerra o escopo global: apresentacao contextual, preferencias
de temas consumidas pelo ranking, controles aprovados, continuacao adaptativa
apos os videos de um post, ordenacao no reload e consolidacao antes de exclusao
de eventos precisam de integracao e verificacao. Nao ativar a release com base
somente nos testes de contrato das etapas anteriores.

## Continuidade posterior

- TASK-405 auditou as entradas do WhatsApp e protegeu tentativas concorrentes,
  respostas tardias e timers de transicao. Commit local 0.1.995, sem publicacao.
- TASK-454 conecta a continuacao adaptativa apos a discussao inicial. Retorno
  ao aplicativo conserva o viewer; retorno do perfil para um destaque externo
  conserva o modo de fila, sem expandir indevidamente o post seguinte.
- TASK-456 conecta temas explicitos da conta e do visitante ao seletor da home,
  preservando interessados e usando outros temas somente quando necessario.
  TASK-409 monta a modal inicial e oferece consumo explicito sem medicao no
  fallback. TASK-455 integra a pergunta contextual e arbitragem das dicas.
  Ambas validadas localmente; controles de personalizacao restantes pendentes.
- Apresentacao contextual, montagem dos controles aprovados, ordenacao no reload
  e consolidacao historica permanecem
  pendentes. Limites da pergunta contextual aprovados em 21/12/2026: uma por
  sessao, desde a terceira dobra e cinco conteudos de distancia do carrossel
  e outras dicas, imediatamente depois de conteudo do mesmo tema.
- TASK-457 persiste ocultacao de temas por conta e aplica ao seletor adaptativo,
  retomada e fallback da home, preservando acesso direto a comunidade. Backend
  validado em PostgreSQL real, sem montagem dos controles ou ativacao.
- TASK-458 conecta o cliente autenticado de temas ocultados e protege a pergunta
  contextual contra sugestoes explicitamente rejeitadas. Validada localmente;
  controles do menu/perfil e persistencia de ocultacoes de visitantes pendentes.
- TASK-459 respeita profissionais ocultados no fallback sem medicao e nos
  avatares auxiliares do feed adaptativo, com restauracao e isolamento validados.
  Nao substitui montagem dos controles nem armazenamento de visitantes.
- TASK-460 liga ocultacoes explicitas do visitante ao fallback, fluxo adaptativo
  e pergunta contextual, sem importar preferencias no login. Controles de menu
  e pagina de preferencias ainda dependem de montagem; nao ha ativacao publica.
## Progresso local TASK-461

Preferencias explicitas passam a atualizar itens e avatares ja carregados,
incluindo a fonte compartilhada com reels. Ha testes de resposta atrasada,
troca de conta, visitante, restauracao e ausencia de observacoes sinteticas.
Checks afetados e build frontend concluidos localmente. Sem ativacao ou publicacao.

Pendencia identificada para a proxima etapa: aplicar o filtro tambem antes
da paginacao no endpoint tradicional dedicado aos posts de uma comunidade.
Nao confundir esse endpoint com o feed da home filtrado por comunidade.
Os controles de ocultacao e a pagina de preferencias continuam pendentes.

## Progresso local TASK-462

Filtro antes da paginacao implementado no endpoint tradicional da comunidade.
Teste PostgreSQL/HTTP cobre conta, visitante, restauracao, busca, troca de
destaque e contagem. Cliente testa isolamento durante autenticacao e fallback.
Check raiz completo, build backend e smoke local aprovados. Controles visuais
e pagina permanecem pendentes. Sem ativacao ou publicacao.

## Progresso local TASK-463

Acoes de ocultar profissional/tema conectadas aos menus de posts e respostas,
com desfazer e protecao de identidade. Chrome mobile/desktop e tipografia real
validados em teste de componente, incluindo modo escuro e permissao de legendas.
Build frontend aprovado; verificacoes e recuperacao da assercao antiga de
legendas documentadas na TASK-463. Nenhuma publicacao ou ativacao.
Pagina de preferencias e controle no player reels ainda nao concluidos.

## Progresso local TASK-464

Edicao explicita de temas preparada no backend e cliente, separada de Pular.
Lista vazia conclui onboarding sem apagar exclusoes, seguir comunidades ou
alterar permissao. Testes reais PostgreSQL/HTTP e estados de conta/visitante
aprovados; check raiz integral, build backend e smoke local aprovados.
Pagina ainda pendente. Sem ativacao, push ou deploy.

## Progresso local TASK-465

Pagina com temas escolhidos, temas ocultados e profissionais ocultados,
edicao/restauracao reais e acessos por perfil/menu. Testes Chrome 320/390/1280
aprovados, incluindo falha de salvamento, retorno de foco e troca de conta.
Build e check raiz integral aprovados. Historico aprendido e limpeza ainda pendentes;
nao se declara concluida a pagina completa nem toda a distribuicao.

## Progresso local TASK-466

Contrato de reinicio do funil pessoal validado localmente, preservando evidencias,
preferencias e deduplicacao. Validacao PostgreSQL/HTTP inclui propriedade,
credenciais invalidas, aliases, ausencia de consentimento e concorrencia.
Botao de limpeza e reinicio dos controladores ainda nao conectados.
Check raiz integral, build backend e smoke compilado aprovados; sem publicacao.

## Progresso local TASK-467

Contrato distingue entrega encerrada de indisponibilidade temporaria.
Controlador e sessao descartam os snapshots antigos no resume/advance encerrado,
sem fabricar observacoes. 53 testes do cliente e 68 integracoes PostgreSQL/HTTP
passaram. Check raiz integral, build backend e smoke compilado aprovados;
conexao do botao ainda pendente. Sem push ou deploy.

## Progresso local TASK-468

Bloco de limpeza conectado ao contrato real, com confirmacao e geracao por
titular. Feed e historico de reels descartam continuacoes anteriores ao reset;
preferencias explicitas, identidade de analytics e contatos permanecem.
Browser real incluiu duas abas, Back, foco, falha/retry e troca de conta.
Build frontend e check raiz integral aprovados. Consolidacao de 90 dias,
apresentacao contextual e conclusao global ainda nao declaradas.

## Progresso local TASK-469

Snapshots diarios persistidos por ativacao, video, profissional e contexto,
sem IDs de visitantes. Reprocessamento substitui totais, preservando fonte e
contatos. 17 testes PostgreSQL, check raiz, build backend e smoke compilado
aprovados. Migration aditiva aplicada somente em banco isolado. Descarte de
90 dias continua desligado: integrar leitores e fechar eventos tardios/estado
pessoal antes de qualquer exclusao. Sem push ou deploy.

## Progresso local TASK-470

Leitor historico exige cobertura diaria explicita e valida formato/totais,
sem somar eventos brutos sobre snapshots. Baseline independente e tempo bruto/
percentual preservados. 24 testes PostgreSQL, check raiz, build e smoke compilado
aprovados. Resumos permanecem provisorios; nenhuma exclusao automatica, alteracao
da fila ou ativacao de producao. Memoria pessoal e fechamento ainda pendentes.

## Progresso local TASK-471

Memoria minima vista/pulada separada dos eventos detalhados, com consentimento,
titularidade e fronteira de limpeza. Claims posteriores ao reset nao restauram
marcacoes antigas; cliques canonicos e preferencias explicitas permanecem.
185 testes PostgreSQL, check raiz, build backend e smoke compilado aprovados.
Migracoes aditivas somente no banco isolado. Reordenacao entre visitas,
fechamento de retencao e apresentacao contextual ainda nao concluidos.

## Progresso local TASK-472

Selecao real consulta memoria por midia e ordena ineditos, pulados e vistos,
sem excluir catalogo nem multiplicar a reserva de lancamento. 304 testes do
modulo, rodada adicional com 37 testes de catalogo, check raiz, build e smoke
compilado aprovados. Reset, visitante distinto e midia substituida testados.
Transicao de reload e exclusao entre superficies na mesma rolagem ainda pendem
de integracao do ciclo. Sem nova migration, ativacao ou publicacao.

## Progresso local TASK-473

Inicio persistido do fluxo conecta memorias recentes entre superficies sem
retirar videos do catalogo. Transferencia de identidade preserva horario da
observacao. Testes reais cobrem esgotamento na rolagem e disponibilidade em
novo fluxo, isolamento, permissao e estabilidade nas revisoes. Check raiz,
build backend e smoke compilado aprovados. Fechamento generico de observacoes
fora do feed e transicao explicita de reload continuam pendentes.

## Progresso local TASK-474

Passagem real e fim de video fecham observacoes entre superficies depois das
medicoes, com identidade, permissao e reset revalidados. Sem evidencia continua
neutro; modal, pausa e troca de player nao fabricam pulo. 306 testes do modulo
com PostgreSQL, 38 testes do cliente, Chrome real, check integral, builds dos
dois apps e smoke backend aprovados. Sem ativacao ou publicacao. Sincronizacao
na retomada, ciclo de reload e demais integracoes permanecem em andamento.

## Progresso local TASK-475

Consultas de inicio, retomada e avanco aguardam medicoes e fechamentos ja
iniciados, com limite de 1500ms e nova validacao de identidade. Falha libera
navegacao e nao cancela transporte nem cria penalidade. 43 testes de transporte,
56 de fluxo, check integral e build frontend aprovados. Rede indisponivel ainda
pode atrasar evidencia; nao ha garantia offline. Reload segue pendente.

## Progresso local TASK-476

Novo documento pode iniciar sucessor do fluxo anterior, mantendo interesse e
segunda chance sem copiar historico de entregas. Remount/retorno preservam ID;
vistos e pulados voltam somente ordenados depois dos ineditos no novo ciclo.
Origem e revisao revalidadas sob lock pessoal; reset impede ressuscitar progresso.
313 testes PostgreSQL, 62 testes do cliente, Chrome real 390/1440, check integral,
builds e smoke backend aprovados. Sem push/deploy ou ativacao.

Persistencia entre novas sessoes/abas sem ID anterior foi conectada na TASK-478.
Apresentacao contextual e fechamento da consolidacao de 90 dias continuam pendentes.

## Progresso local TASK-477

Exploracao conectada ao catalogo e fluxo persistido; ate 20% das escolhas por
profissional, com protecao das tres primeiras posicoes e cold-start preservado.
Contadores atomicos compartilhados entre visitantes, sem cobrar retries,
retomadas ou concorrentes perdedores. Pular nao devolve escolha nem cria
exposicao qualificada, interesse ou clique. 324 testes do modulo, check raiz,
build backend e smoke compilado 0.1.1023 aprovados. Migration aplicada somente
no PostgreSQL isolado. Sem push/deploy ou ativacao.

## Progresso local TASK-478

Novas visitas sem ID anterior recuperam o snapshot valido mais recente do mesmo
titular, contexto e ativacao. Interesse e segunda chance sobrevivem; contatos,
ocultacoes, validade da midia, consentimento e reset continuam revalidados.
IDs explicitos nao importam outro contexto, e IDs reservados nao sao reutilizados.
325 testes do modulo, check raiz, build backend e smoke 0.1.1024 aprovados.
Sem schema novo, push/deploy ou ativacao. Apresentacao contextual e fechamento
da consolidacao permanecem em andamento.

## Progresso local TASK-479

Catalogo e identidade versionada da apresentacao real, sem post/comunidade
artificiais. Medicao, memoria, visita ao perfil e atribuicao de contato revalidam
midia, titularidade e consentimento. 332 testes do modulo, check raiz, build e
smoke backend 0.1.1025 aprovados. Sem migration, push/deploy ou ativacao.
Selecao contextual da apresentacao e entrega visual continuam pendentes.

## Progresso local TASK-480

Apresentacao selecionada na propria vaga apos duas dobras com interesse,
sem consumir exploracao de respostas ou inventar post/comunidade. Persistencia
e retomada aceitam o novo tipo; contrato publico anterior ainda o omite.
335 testes PostgreSQL, check raiz, build e smoke 0.1.1026 aprovados. Primeiro
check teve timeout isolado em autenticacao opcional; rerun isolado e integral
passaram sem mudar o teste. Migration aplicada apenas no banco isolado.
Sem push/deploy ou ativacao. DTO publico, player e fechamento da consolidacao
continuam pendentes.

## Progresso local TASK-481

DTO publico da apresentacao com capacidade explicita presentation=v1; clientes
anteriores preservam o contrato de posts. Midia e perfil revalidados antes da
entrega. 87 testes focados e 336 testes do modulo PostgreSQL passaram; check
raiz, build e smoke compilado 0.1.1027 aprovados. Sem push/deploy ou ativacao.
Player e entrega visual em andamento na TASK-482; consolidacao ainda pendente.

## Progresso local TASK-482

Apresentacao integrada ao parser, card real, lista mista e reels, preservando
ordem, perfil/favorito/WhatsApp e consentimento. Historico antigo nao restaura
midia fora da entrega atual. Chrome real 390/1440 com API e PostgreSQL isolados
validou terceira dobra, reproducao e fechamento. Check raiz integral e build
frontend 0.1.1028 aprovados; build local precisou de heap de 4096 MB.
Sem push/deploy ou ativacao. Medicao das superficies de diretorio/perfil segue
na TASK-483; fechamento da consolidacao de 90 dias continua pendente.

## Progresso local TASK-483

Diretorio (players individual/compartilhado) e perfil usam entrega emitida e
revalidada pelo servidor. Medicao chega sem reiniciar o player; atribuicao
indireta anterior e preservada. Sete testes HTTP/PG, cinco contratos cliente,
cinco testes React/Chrome e seis cenarios reais 390/1440px passaram. Check raiz,
builds backend/frontend e smoke 0.1.1029 aprovados. Sem push/deploy ou ativacao.
Fechamento de escrita antiga e consolidacao continuam pendentes; TASK-484
delimita a janela de escrita antes de qualquer descarte.

## Progresso local TASK-484

Escrita de exposicoes fecha aos 90 dias, incluindo revalidacao apos espera por
locks. Visita, acao, atribuicao e fechamento de fluxo nao recriam evidencias
vencidas. Contato sem origem valida continua funcionando e contando somente
uma vez. 350 testes PostgreSQL, check raiz, build e smoke 0.1.1030 aprovados.
Sem descarte, push/deploy ou ativacao. Consolidacao atomica continua na TASK-485.

## Progresso local TASK-485

Fechamento por dia UTC salva resumo validado e remove detalhes na mesma transacao,
apos a janela de 90 dias. Barreira comum impede escritores tardios e leitura de
brutos arquivados como zeros. Flags permanecem desligadas e o inventario e somente
leitura. Historico congelado e separado do saldo vitalicio vivo da fila.
359 testes reais de distribuicao, check completo, build e health/ready/ping locais
aprovados em 0.1.1031. Sem limpeza produtiva, push ou deploy.
Auditoria final identificou lacunas ainda abertas: consentimento de navegacao,
medicao dentro do post, preferencias no reels, aprendizado tematico e segmentos.

## Fechamento local TASK-486 a TASK-489

Preferencias no reels, gate de navegacao, emissao de exposicoes dentro do post
e memoria da dobra carregada foram implementados e passaram nos testes focados.
Check raiz completo e builds backend/frontend passaram; health/ready/ping locais
retornaram 200 em 0.1.1031. Regressao completa PostgreSQL: 367 testes sem skips.
Bumps posteriores identificam commits locais, nao artefatos publicados.
Revisao encontrou e corrigiu protecao de player que permanecia ativa apos passagem
no reels, bloqueando a proxima dobra. Nao houve ativacao ou contato produtivo.

TASK-491 implementou a ampliacao aprovada da home por tema aprendido, com uma
vaga nova no maximo, continuidade/ocultacoes/consentimento preservados. Resumo
minimo transacional, reset e claim protegidos, inclusive reset por versao anterior.
Migration isolada, check raiz, check/build backend e smoke passaram. Regressao
PostgreSQL: 382 testes sem skips; 24 focados apos a protecao final de rollback.

Pendencias da auditoria global, sem declarar o conjunto concluido:

- TASK-494 implementa acompanhamento interno de baixa conversao por oportunidades
  e contexto, sem penalidade ou mensagens. TASK-495 conclui acompanhamento de
  pulos rapidos com criterio aprovado, excluindo falhas de reproducao e evidencia
  antiga desconhecida. Nao reintroduz a antiga quarentena de 24 horas.
- Limpeza programada dos snapshots expirados conectada na TASK-492, preservando
  tombstones e contratos de reset; 384 testes locais de distribuicao aprovados.
- TASK-493 conecta evidencia positiva mais recente de outra entrega ao mesmo
  profissional, sem atribuir a acao ao video original nem renovar dobras futuras.
- Validacao integrada final, revisao de migracoes e plano de ativacao continuam
  obrigatorios. Todos os flags produtivos permanecem desligados.

## Fechamento local - 2026-12-25

Este fechamento supera pendencias historicas descritas nas etapas acima; nao
afirma que o algoritmo esteja publicado nem comprova aumento de conversao.

- Identidade/contato: TASK-405/411/432/433, testes de source/results/profile-entry.
  Mesma identidade provada e deduplicada; anonimos entre dispositivos desconhecidos
  nao podem ser reconhecidos com certeza. Nenhum contato real enviado nos testes.
- Fila/dobras: queue/batch/exploration/observed-feed-batch, retomada apos contato,
  continuidade entre telas/visitas e falta de medicao cobertas em PostgreSQL.
- Elegibilidade: feed-candidates/publication-entry/directory/post/presentation,
  originais, respostas e apresentacao independentes; assets indisponiveis excluidos.
- Preferencias e privacidade: TASK-463/465/468/486/487/491, menus/pagina/reels,
  gates existentes, reset sem apagar estatisticas ou liberar coleta indevida.
- Historico: performance-finalization/history/video-memory/cleanup, consolidacao
  antes do descarte e memoria minima separada. Migrations de distribuicao revistas:
  nao apagam posts/videos. Operacao produtiva exige inspecao do estado destino.
- Segmentos: TASK-494/495, acompanhamento interno somente leitura, sem penalidade.
- Operacao: TASK-496 fecha inventario/largada unica com concorrencia testada;
  roteiro VIDEO-DISTRIBUTION-RELEASE.md descreve gates, publicacao e rollback.

Check raiz das quatro aplicacoes passou; builds backend/frontend passaram.
412 testes PostgreSQL de distribuicao sem skips, 47 testes de playback com
Playwright disponivel, health/ready/ping 200. Chrome real: seis cenarios de
diretorio/perfil e feed/reels em 390/1440px passaram; capturas inspecionadas.
Validacoes anteriores de controles incluem 320px, teclado/foco e tema escuro.
Nao foi realizada nesta rodada uma auditoria manual completa com leitor de tela,
teste de carga produtiva ou experimento de conversao. Testes de outros subsistemas
mantem skips opt-in; nao sao evidencia de funcionamento de provedores externos.

Proxima etapa exige autorizacao de publicacao, verificacao dos gatilhos remotos,
PR revisado e conferencia de saude/flags no ambiente destino. Nenhum push, deploy,
limpeza produtiva ou ativacao executado neste fechamento. Defaults seguem off.
