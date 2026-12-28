# ADR-0767 - Distribuicao por profissional e personalizacao contextual

## Complemento TASK-489: memoria da dobra carregada

Capacidade negociada distingue retirada de uma exposicao de contato confirmado
ao profissional. Clientes sem a capacidade preservam o contrato anterior.
Retomada e avanco usam a mesma evidencia validada; uma entrega consumida em outra
superficie pode ser retirada sem inventar rejeicao, interesse ou segunda chance.
Interesse ja comprovado da dobra original permanece preservado.

O cliente preserva o player atual, inclusive pausa, buffer e passagem entre
inline e reels. Passagem real ou termino libera a protecao antes da deduplicacao
da observacao; replay pode readquiri-la. O historico de renderizacao nao decide
ranking nem autoriza contato. Retirar video nao equivale a excluir profissional.
Regressao especifica reproduziu bloqueio no retorno reels/inline antes da correcao;
os testes cobrem passagem, replay, menu e avanco sem fabricar evidencia.

Interesse positivo de outra exposicao ainda nao e transferido para a original;
memoria de visto nao substitui essa evidencia. Sem schema, novo layout ou flag.

## Complemento TASK-487: consentimento na navegacao

Todas as acoes internas de analytics verificam a permissao existente no servidor.
O cliente confere a permissao antes de obter identidade e novamente ao enviar.
Diretorio, perfil e instalacao PWA seguem o mesmo gate; cadastro ou escolha de
temas nao autorizam medicao. Clientes antigos sem declaracao valida continuam
navegando, mas nao geram esses eventos. Publicar backend antes do frontend.
NAVIGATION_CONSENT_DB_TEST e opt-in de teste local, default false.
O teste de cobertura do template produtivo exclui esse opt-in explicitamente;
nao configura nem habilita coleta em producao.

## Complemento TASK-488: entrega de video dentro do post

Endpoint privado aditivo emite recibo de exposicao somente depois de validar
sessao, permissao, recurso publicado, midia disponivel e autor elegivel. Abrir
um post nao conta como oportunidade. O endpoint depende das flags existentes
de exposicoes e resultados; indisponibilidade da medicao nao impede assistir.

Players inline e de discussao reutilizam o recibo valido do feed ou solicitam
um recibo do post. Recibo fica vinculado ao recurso, titular, sessao e geracao
do aprendizado; troca, revogacao e reset invalidam vinculos anteriores. Nenhuma
identidade e inferida por fingerprint. O servidor permanece autoridade final.

Recibo tardio troca apenas o observador de medicao, nao o ownership do player,
posicao ou estado de pausa. As acoes confirmadas propagam a mesma atribuicao.
Testes AST dos controles conferem props e atribuicao sem depender da ordem ou
formatacao do JSX; a regressao de player verifica o comportamento real no Chrome.
Sem schema, pacote, novo layout ou ativacao produtiva.

## Complemento TASK-486: preferencias no player de reels

Reutilizar ContentPreferenceMenuItems e ReplyMenuSurface, inclusive portal no
dialog nativo, sem nova persistencia. Menu entra no mesmo estado de painel que
suspende reproducao e bloqueia navegacao por setas. Fechamento restaura foco e
preserva pausa anterior. Apresentacao tem somente contexto de profissional.

Ocultacao atua nas recomendacoes, nao apaga o catalogo explicitamente aberto
dentro de um post nem altera a fila global. A fonte adaptativa e a fila existentes
reavaliam as exclusoes, preservando IDs de exposicao dos itens restantes.
Falha HTTP mantem menu e estado; sucesso usa a persistencia existente.

REELS_PREFERENCES_DB_TEST e somente opt-in de teste local, default false. Sem
flag funcional, schema, pacote, pixel ou nova categoria de permissao.

## Complemento TASK-485: fechamento atomico e retencao opt-in

Snapshot v1 continua revisavel; v2 fecha um dia UTC com os resultados confirmados
naquele instante. Gravar v2 e excluir suas exposicoes/acoes/entradas individuais
ocorre na mesma transacao. Falha, contato confirmado ainda nao conciliado,
versao desconhecida, mais de 100000 exposicoes ou 10000 grupos impede descarte.
Dias vazios tambem recebem recibo, sem lacunas silenciosas no relatorio.

Escritores retem lock compartilhado por ativacao/dia antes dos locks de titular
e linha; captura/fechamento usam exclusivo. ReadCommitted no fechamento substitui
o RepeatableRead da TASK-469 para enxergar escritores confirmados durante a espera.
O relogio do banco e consultado apos os locks. Fechamento exige fim do dia mais
90 dias completos: o evento mais antigo pode permanecer quase 91 dias. V2 nao
e regravado e escritas atrasadas nao recriam detalhes de dias ja fechados.

Historico e saldo vivo tem semanticas diferentes. O relatorio fechado conserva
os numeros confirmados no fechamento; conciliacoes posteriores de identidade
corrigem o ledger vitalicio da fila, nao reescrevem os dias fechados. Isso
substitui a expectativa de preservar atribuicao individual para reescrever
historico mencionada na TASK-484. Contatos e deduplicacao permanecem; suas FKs
de exposicao ficam nulas. Nenhum novo identificador de paciente e retido nos
resumos. Agregacao nao e promessa de anonimizacao irreversivel.

Leitor historico valida v1/v2 e informa provisional=false somente para cobertura
inteira fechada. Leitores brutos usam RepeatableRead e recusam janelas sobre dias
fechados, em vez de retornar zero falso. Ranking corrente usa os ultimos 90 dias,
sem sobrepor dias arquivados. A consulta bruta qualifiedCounts tambem recusa
historico fechado; relatorios devem usar DistributionPerformanceHistory.
Memoria minima, preferencias explicitas e ledger de resultados nao sao apagados.

VIDEO_DISTRIBUTION_RETENTION_ENABLED e opcional, backend-only, default false,
e exige VIDEO_DISTRIBUTION_RESULTS_ENABLED=true. Uma rodada a cada dez minutos
fecha no maximo um dia, sem concorrencia local; multiplas instancias compartilham
o lock de dia. Falha conserva o dia para nova tentativa, sem pular pendencias.
Flags sao conferidas antes de inventariar e antes de fechar. Pausa nao interrompe
uma transacao ja iniciada; shutdown aguarda sua conclusao.

Antes de ativar: publicar todos os escritores/leitores novos, sem replicas antigas;
executar o inventario somente leitura em backend:
node --enable-source-maps dist/operations/video-distribution/inspect-retention.js.
Revisar idade, volume e pendencias e so entao autorizar a flag. Ausencia da flag
nao altera startup nem requer configuracao. Nenhuma migration ou dependencia nova.
Rollback: desligar a flag e reiniciar/aguardar o job antes de reverter codigo.
Detalhes ja removidos nao podem ser reconstruidos pelos resumos; nao voltar a
leitores antigos de historico apos ativar descarte. Flags continuam desligadas
e nenhum descarte produtivo foi executado nesta implementacao.

## Complemento TASK-484: validade de escrita antes da consolidacao

Entrega admite novas medicoes por menos de 90 dias corridos desde issued_at.
O instante exato do limite fecha heartbeat, fim de observacao, visita, acao e
atribuicao ao video. Isso nao remove o video do catalogo, nao expira preferencias
ou memoria minima, nem reinicia a deduplicacao vitalicia dos contatos.

Revalidacao ocorre apos os locks: repositorio de exposicao usa o lock de entrega;
visitas, acoes e origem do contato retem a linha com FOR KEY SHARE e conferem
o relogio apos a espera. Uma origem vencida vira null, sem impedir WhatsApp ou
seu processamento normal na fila. Sem excecao publica ou dado tecnico ao usuario.

Esta etapa substitui a permissao anterior de heartbeats indefinidamente antigos.
Nao habilita descarte: o fechamento atomico dos agregados ainda precisa preservar
atribuicao minima para conciliacao de identidades e integrar leitores historicos.
Sem schema/env/dependencia nova. Rollback e de codigo, sem restauracao de dados.
Flags produtivas permanecem desligadas; testes usam somente PostgreSQL isolado.

## Complemento TASK-483: medicao da apresentacao no diretorio e perfil

Endpoint aditivo presentation-delivery recebe somente profissional, superficie
directory/profile e identidade/permissao. O servidor revalida catalogo, sessao,
midia, entitlement e ativacao e emite a exposicao; abrir uma pagina nao concede
oportunidade ou contato. Tres flags existentes continuam sendo exigidas.

Cliente compara a midia retornada com a exibida, limita o tempo de requisicao,
descarta resultados obsoletos e associa o observador ao elemento real. Retorno
do foco reutiliza entrega valida; sessao registrada pode tentar novamente uma
entrega indisponivel. Sem polling, storage novo ou bloqueio do player.

Callback de elemento permanece estavel entre respostas/consentimentos. O efeito
religando a medicao nao sinaliza outro video ao player nem reinicia autoplay.
Cinco testes React/Chrome cobrem identidade tardia, inatividade, revogacao,
nova sessao e estabilidade; seis cenarios de API/PG/browser reais passaram.

Diretorio individual e compartilhado usam a mesma entrega do profissional ativo.
Visita ao perfil, favorito confirmado e CTA WhatsApp recebem essa identidade.
O perfil mede sua apresentacao separadamente, sem fabricar uma visita ao perfil
nem sobrescrever a origem existente da comunidade/diretorio. CTAs do perfil
preservam a atribuicao indireta de 24 horas ja aprovada.

Sem schema/env/dependencia nova ou layout novo. Backend anterior retorna falha
degradavel e o video continua funcionando. Rollback desliga as flags existentes
ou remove o consumidor, sem excluir dados. Somente banco e processos isolados
foram usados para validar; nenhuma ativacao de producao.

## Complemento TASK-482: apresentacao nos consumidores reais

O frontend solicita presentation=v1 e conserva a ordem da entrega em uma lista
mista, sem converter perfis em posts. Card e reels reutilizam tipografia, autor,
favorito, WhatsApp e player existentes. A apresentacao nao recebe comunidade,
votos, comentarios ou rota de post ficticios. O menu do card permite ocultar o
profissional e acessar preferencias. A pergunta de tema conta a posicao da
apresentacao para espacamento, mas nao inventa tema para ela.

Medicao associa a exposicao real ao elemento de video sob a permissao vigente.
Visita ao perfil, favorito e contato usam os mecanismos comuns de atribuicao.
Historico do navegador guarda identidade, mas a fila resolve os dados contra a
entrega atual: uma apresentacao removida nao volta por um payload antigo.
Pruning preserva as outras respostas e nao consulta endpoint com post nulo.

Sem migration, dependencia ou env nova. Flags seguem desligadas; capacidade
nao ativa distribuicao. Backend antigo pode ignorar a query e entregar posts.
Rollback remove a capacidade do cliente sem apagar dados. Preview aprovado e
componentes reais foram usados, pois Builder nao esta disponivel neste ambiente.

## Complemento TASK-481: capacidade de apresentacao negociada

A query presentation=v1 habilita o tipo presentation tanto na selecao quanto
na resposta. Ausencia, versao desconhecida ou valores repetidos preservam o
contrato anterior. O corpo estrito e as tres flags de ativacao nao mudam;
capacidade nao substitui consentimento, identidade ou elegibilidade.

DTO separado usa somente bio, identificador de perfil, midia atual e autor
publico existente. Catalogo, publicacao, titularidade, selo e ocultacao sao
revalidados antes da entrega. Nao existem post/comunidade artificiais nem
campos de acoes inexistentes. O frontend atual nao solicita esta capacidade
ate renderizar todos os consumidores, incluindo reels. Backend anterior
ignora a query; rollback do cliente remove a capacidade. Sem schema/env novos.

## Complemento TASK-480: apresentacao na vaga do profissional

O catalogo contextual de respostas continua determinando os profissionais
elegiveis no feed. Apenas para continuacoes com duas dobras de interesse,
a selecao pode usar a apresentacao do mesmo profissional. Esta opcao interna
fica desligada por padrao e nao e exposta na rota publica antes do DTO/player.
Apresentacao ocupa a propria vaga, tem identidade/memoria compartilhada e nao
recebe tema ou post artificiais. Seu uso nao consome o orcamento de exploracao
de respostas. O posicionamento dos demais continua usando o indice real.

Migration 20261222000000_distribution_presentation_deliveries permite post_id
nulo em entregas, sem backfill ou exclusao. Aplicar antes do backend; rollback
mantem coluna anulavel e desliga selecao. Leitores antigos recusam snapshots
desconhecidos, sem inventar posts. A superficie publica antiga filtra o novo tipo.
Validacao ocorre no PostgreSQL isolado, sem ativar coleta ou producao.

## Complemento TASK-479: apresentacao sem post artificial

Catalogo separado valida perfil publicado/verificado, entitlement atual e arquivo
pronto com dono, finalidade e contexto de perfil corretos. A identidade v2 de
apresentacao contem perfil e fingerprint de midia, sem post ou comunidade;
v1 original/resposta permanece identica. Substituicao ou moderacao invalida a
entrega anterior. Memoria usa a mesma chave entre superficies; metricas mantem
contexto de superficie separado, sem atribuir tema clinico ao perfil.

Tracking revalida o catalogo antes de emitir/aceitar evidencia. Visita ao perfil,
origem de contato e favorito real reutilizam os servicos existentes; acoes
util/salvar/compartilhar de post nao sao fabricadas para apresentacoes. Nenhuma
rota recebe localizador de midia do cliente. Esta expansao interna nao habilita
coleta nem insere apresentacoes no feed; DTO/player e selecao seguem separados.
Sem migration; rollback anterior ignora chaves v2 e preserva os registros.

## Complemento TASK-478: recuperacao sem armazenamento do navegador

Na ausencia de previousStateId, start recupera o snapshot valido mais recente
do mesmo titular, ativacao e contexto. Ordenacao por criacao e ID desempata;
um ID explicito nunca cai implicitamente em outro contexto. Conta autenticada
usa identidade da conta com consentimento vivo; visitante usa somente a chave
conhecida. Nao inferir identidade entre dispositivos.

O sucessor usa o reinicio existente, revalida origem/revisao sob lock pessoal,
filtra contatos/ocultacoes/catalogo e preserva interesse sem nova observacao.
Expiracao e reset impedem recuperacao. IDs reservados nao sao reutilizados,
inclusive expirados, e retornam o mesmo estado publico indisponivel. Nenhum
contrato, schema, layout ou permissao novo. Rollback aceita os snapshots atuais.

## Complemento TASK-477: exploracao por escolhas persistidas

Os 20% usam escolhas persistidas, conforme aprovacao de 2026-12-21, nao
reproducoes qualificadas. Classificacao consolidada usa 30 exposicoes
qualificadas no contexto. A politica escolhe dentro do tema e faixa de memoria
ja elegiveis, protegendo as tres primeiras posicoes do fluxo. Sem consolidado
elegivel, cold-start continua disponivel sem acumular credito de exploracao.

Contadores agregados por ativacao/profissional sao compartilhados entre home
e comunidade. Posicoes protegidas ficam fora da contagem posterior de testes.
O servidor le o saldo e valida-o novamente sob locks ordenados ao gravar a
dobra. Estado, historico de entrega e contadores confirmam na mesma transacao;
retries, retomadas e requisicoes perdedoras nao gastam outra escolha. Conflito
de saldo reexecuta a selecao ate duas vezes; nao troca por video arbitrario.
Pular nao estorna selecao e selecao nao escreve exposicao qualificada ou clique.

Tabela expansiva sem visitante, com restricao SQL de proporcao. Nao altera
o contrato publico, flags, pesos ou fila. Migration precede backend; rollback
preserva a tabela. Consolidacao historica de evidencia permanece tarefa separada.

## Complemento TASK-476: novo documento, novo ciclo de ordenacao

Start pode receber ID opaco do fluxo anterior. O servidor revalida dono,
contexto, validade e revisao da origem sob o lock pessoal antes de persistir
o sucessor. Historico de entregas nao e herdado, mas interesse confirmado e
segunda chance sao preservados. Sem nova observacao, reload e neutro.
Memoria de vistos/pulados apenas reordena no novo ciclo; contatos e ocultacoes
continuam excluindo profissionais. Remount/focus/pageshow nao rotacionam ID.
Nenhum contador, score ou membro e recebido do cliente.

## Complemento TASK-475: sincronizacao limitada antes da selecao

O cliente aguarda snapshots acumulados e fechamentos ja iniciados antes de
consultar o fluxo. Nao fecha videos apenas por navegar. A espera tem teto
tecnico de 1500ms e respeita abort/identidade; transporte continua independente
apos timeout. Falha de telemetria nao bloqueia feed nem fabrica evidencia.
Nao constitui garantia de entrega offline e nao altera a fila no cliente.

## Complemento TASK-474: fechamento fora da dobra

Passagem/fim de video pode notificar /distribution-exposure/finish sem vinculo
com uma dobra. O contrato aceita somente identidade e ID de exposicao emitido
pelo servidor; nao aceita score, interesse ou pulo. Revalida catalogo, dono,
consentimento, sessao e fronteira de reset. Serializa com heartbeat antes de
derivar memoria. Sem medicao confiavel nao produz desinteresse.
O cliente aguarda o snapshot acumulado, revalida permissao e deduplica sucesso.
Falhas ou backend antigo nao criam loop nem interrompem a navegacao. Pausa,
unmount e transferencia inline/reels nao geram fechamento por si mesmos.
Nao altera revisao do fluxo, contabilizacao de contatos ou fila global.

## Complemento TASK-473: observacoes durante o fluxo

O inicio persistido do fluxo delimita quais memorias novas tambem impedem
repeticao na rolagem atual. Esse horario nao vem de parametros publicos.
Memorias anteriores apenas ordenam ineditos, pulados e vistos; nao retiram
videos do catalogo. Qualificacao em outras superficies usa a mesma identidade
da midia. A transferencia de visitante para conta preserva o horario da
memoria: vincular identidade nao equivale a assistir de novo.
Sem alteracao da fila global, contagem de contatos, schema ou ativacao.
Reload e fechamento generico fora do feed seguem como integracoes separadas.

Data: 2026-12-19.
Status: proposta tecnica baseada em requisitos aprovados; ativacao pendente.
Relacionados: TASK-406, TASK-405, VIDEO-DISTRIBUTION-SPEC.

## Contexto

O destaque por votos e a ordenacao atual nao atendem a distribuicao comercial por
resultados nem a continuidade entre feed, reels e diretorio.
A conversa substituiu varias propostas de lotes, pesos e exclusao por idade.
E necessario manter uma fonte unica sem transformar parametros nao confirmados
em regras aprovadas.

## Decisao

Usar a [especificacao consolidada](../_product/tasks/VIDEO-DISTRIBUTION-SPEC.md).
Separar:
1. fila comercial global do profissional e registro idempotente de resultados;
2. selecao contextual de conteudo elegivel;
3. interesse/historico/preferencias do visitante;
4. apresentacao visual e continuidade da navegacao.

A fila global nao depende de apagar conteudo consumido. Ocultacao explicita e
moderacao sao filtros diferentes de uma penalidade de ordenacao.
Apresentacao no feed e uma unidade de recomendacao, nao um post ficticio gravado.
Modelos de conversao/retencao nao determinam diagnostico clinico.

## Reuso e limites

Reutilizar os componentes de contato/aviso e os eventos existentes quando
compativeis. Auditar antes de criar um tracking paralelo.
O aprendizado automatico solicitado nao autoriza remover gates atuais de
privacidade nem exportar interesses sensiveis a plataformas publicitarias.
Identidade anonima nao equivale a pessoa identificavel eternamente.

## Consequencias

Motor testavel fora de rotas/componentes; migracoes expansivas; eventos
idempotentes; compartilhamento de estado entre superficies; snapshots estaveis;
parametros versionados e observaveis; fallback sem quebra de ocultacoes.
Mais complexidade que um score unico, mas responsabilidades auditaveis.
Nao ha pacote novo nem ativacao automatica. A etapa local adiciona tabelas
distribution_activations e distribution_initial_positions, sem alterar tabelas
de contatos nem importar resultados historicos. A data e as posicoes sao
gravadas atomicamente: insert unico concorrente escolhe um vencedor, e as demais
tentativas leem a mesma ordem. Falha na insercao das posicoes reverte a ativacao.
Profissionais excluidos removem sua posicao por FK; os demais nao sao renumerados.
O repositorio e interno e recebe candidatos ja validados pelo futuro integrador.
Nao existe rota publica ou chamada no startup para ativar o algoritmo.

## Implantacao e rollback

### Selecao inicial de comunidades (TASK-409)

Aprovacao visual recebida para a segunda revisao de theme-selection.html. Usar catalogo paginado,
nomes completos, selecao multipla sem icones e rolagem vertical.
Uma escolha redireciona a comunidade somente apos confirmar e gravar; varias
mantem a home. Seguir comunidades e consentir medicao sao acoes independentes.
Reutilizar user_backgrounds com tipo content_theme_preferences_v1 e chave
deterministica por conta, como os recibos privados existentes. Pulo nao apaga
selecao; nao existe identidade recebida do cliente. Falha no catalogo nao pode
gravar IDs invalidos; falha de leitura da conta nao pode abrir como usuario novo.
Anonimos usam armazenamento local com fallback em memoria. Nao transferir
interesses sensiveis entre guest e conta automaticamente em browser compartilhado.
Sem schema novo, tracking, campanha, job ou ativacao produtiva. O consumidor
de onboarding aguarda a integracao do feed para ser montado em pagina publica.

As politicas de retencao e atribuicao permanecem puras e separadas do saldo:
15s efetivos com metade do conteudo ou 60s efetivos qualificam interesse,
com 80% visivel. Tempo de sessao e trechos unicos de midia sao medidas distintas.
Intervalos precisam ser admitidos pelo servidor e separados em seeks/pausas;
a politica nao torna confiavel um payload arbitrario do navegador.
Contato pelo perfil usa a ultima entrada verificavel por video em ate 24h.
Visita ao perfil pelo video tambem qualifica interesse na observacao atual,
independentemente de retencao. Nao reutilizar essa visita nas dobras seguintes:
a janela de atribuicao de conversao e diferente da observacao de interesse.
Expirar atribuicao nao descarta o resultado comercial. Identidades e propriedade
do video devem ser validadas na integracao; ainda nao ha consumidor HTTP dessas
politicas. Mesmo timestamp usa ID de evento como desempate deterministico.

Backend aditivo precede consumidores novos. Validar localmente, sem dados
produtivos. Manter desativacao operacional do ranking novo sem apagar preferencias
nem saldos. Configuracao e migracoes concretas serao documentadas nas etapas
de implementacao. Nenhum deploy autorizado por esta consolidacao.
Aplicar a migration expansiva antes de integrar consumidores. Rollback do codigo
mantem as tabelas e dados, sem apagar a largada ou sortear novamente.

## Adendo 2026-12-20: exploracao aprovada

Proteger os tres primeiros videos com consolidados disponiveis; depois limitar
exploracao a 20% das oportunidades do proprio profissional. O dominio puro
exploration-policy valida os contadores e permite cold start sem criar cota extra.
O consumidor deve filtrar contexto/disponibilidade e reservar oportunidades
atomicamente; esta politica nao ativa o feed nem define amostra minima.

## TASK-411: contatos confirmados persistentes

O CTA compartilhado e a pagina legada de contato enviam contact_confirmed apenas
apos o aviso de preco. O servidor valida perfil publicado, telefone e permissao
de medicao antes de admitir o resultado. Video de apresentacao nao e requisito
de contato: respostas e posts originais possuem elegibilidade independente.

contact_requests guarda confirmacao e processamento para retomar falhas sem
bloquear encaminhamento. O ledger minimo separado guarda primeiro instante por
ativacao/profissional/identidade e referencia do contato; nao guarda telefone,
CPF, mensagem ou tema. A referencia nao e FK para permitir retencao independente.

Lock transacional PostgreSQL serializa deduplicacao e associacao de identidade.
O primeiro vinculo do visitante com conta prevalece; outra conta no navegador
nao e fundida. Conflitos conservam o primeiro contato, sem credito duplo.
Exclusao fisica remove vinculos; conta logicamente excluida sai da projecao.
Identidade first-party nao reconhece pessoas entre browsers ou apos limpar dados.

VIDEO_DISTRIBUTION_RESULTS_ENABLED=false por padrao exige tambem ativacao
persistente, nunca criada no boot. Scheduler retoma contatos confirmados novos;
falhas mantem pendencia e logs genericos. Lock global conservador para o volume
inicial; observar latencia antes de particionar reconciliacao de identidades.

Migration expansiva 20261220120000 precede backend e frontend novos. Clientes
antigos continuam funcionais sem entrar na contagem. Rollback desliga opt-in,
sem remover tabelas. Sem push, deploy ou ativacao remota nesta etapa.

## TASK-410: evidencia minima aprovada

Em 2026-12-20 foi aprovado o minimo de 30 exposicoes qualificadas e a suavizacao
pela media contextual. Separar consolidacao da amostra da qualidade de conversao.
Media ausente e desconhecida, nao zero. O contrato puro exige peso explicito,
contextos iguais e coortes sem sobreposicao; nao estabelece peso de producao.
Contatos precoces integram oportunidades de conversao sem aumentar artificialmente
as exposicoes qualificadas. Agregacao e ranking HTTP ainda pendem de integracao.

## TASK-412: peso inicial da suavizacao

Aprovacao posterior em 2026-12-20: 30 oportunidades equivalentes como prior
inicial. A politica usa constante nomeada como default e permite override
explicito validado. Este numero nao aumenta a amostra observada nem torna um
video consolidado. Media contextual ausente permanece desconhecida. Nao altera
a contagem de resultados ou ativa consumidores ainda nao integrados.

## TASK-413: diretorio

O consumidor aplica a fila global depois dos filtros de busca e antes de paginar.
Verificados permanecem antes de gratuitos. Uma vaga por cinco antecipa um membro
com menos de cinco resultados; os demais seguem a fila ordinaria. Video visto nao
exclui perfil. Assets de apresentacao exigem estado ready, finalidade e dono corretos;
URLs legadas ficam limitadas ao prefixo publico ja usado pelo produto.

Flag opcional VIDEO_DISTRIBUTION_DIRECTORY_ENABLED=false exige contagem ligada e
ativacao persistente. Falhas retornam a ordem anterior, sem travar busca. Snapshot
sem algum elegivel preserva ordem anterior ate completar ingresso de novatos.
Nao ativar enquanto essa integracao e os demais consumidores estiverem pendentes.
Sem migration; rollback pela flag. A resposta HTTP conserva seu contrato.

## TASK-414: ingresso posterior a largada

Coluna nullable entered_at em distribution_initial_positions preserva compatibilidade:
NULL continua significando instante da ativacao para o sorteio original. Novatos
recebem instante proprio e posicao sequencial, sem alterar nenhuma linha existente.
Migration 20261220140000 precede backend novo; nao exige backfill destrutivo.

O contrato de ingresso e interno, recebe snapshot elegivel validado pelo consumidor
e revalida conta ativa de psicologo. Lock transacional compartilhado com conciliacao
serializa inscricoes concorrentes. Nao ha endpoint publico nem ativacao automatica.
Diretorio invoca ingresso apos validar disponibilidade, propriedade e verificacao.
Nao requer respostas na comunidade. Contextos nao removem posicoes persistidas.

Resultados globais podem anteceder a primeira observacao elegivel: conservam credito
e encerram prioridade inicial no quinto contato, mas nao retrocedem a entrada.
Turno usa max(instante do ingresso, ultimo trio completo). Usuarios da largada
conservam comportamento anterior. A consulta nao depende de provedor externo.

Nesta etapa o instante e da primeira observacao pelo diretorio, nao uma afirmacao
de data historica de publicacao. Hooks de publicacao e reconciliacao dos outros
contextos ainda sao requisito de ativacao global. Flags permanecem desligadas.
Rollback desliga flags e conserva coluna/dados. Sem alteracao visual ou deploy.

## TASK-415: ingresso nos caminhos de publicacao

Hooks posteriores a persistencia reconsultam elegibilidade em apresentacao pronta
e anexada, criacao/edicao de post e criacao/edicao de resposta. Selo e permissao
profissional sao avaliados no servidor pelas regras existentes de assinatura/CRP.
Disponibilidade exige dono, finalidade e contexto do asset. URLs legadas continuam
restritas aos prefixos publicos existentes. Respostas aninhadas exigem cadeia de
ancestrais nao removidos, sem ciclos; comunidade e post devem estar disponiveis.

Cada superficie e independente: nao exigir apresentacao para quem responde ou
publica. Ingresso usa a mesma inscricao idempotente da TASK-414. Falha nao desfaz
publicacao ja salva. Scheduler de resultados tambem percorre contas elegiveis
sem inscricao, 25 por rodada com cursor ciclico; publicacoes sao a fonte de retry.
Cada conta usa paginas de 100 registros. Falhas individuais nao impedem percorrer
contas seguintes. Novos ciclos recuperam aprovacoes posteriores, uploads legados
anexados e publicacoes por caminhos administrativos, sem depender do diretorio.

Mesmo opt-in VIDEO_DISTRIBUTION_RESULTS_ENABLED e ativacao persistente existentes.
Sem novo schema, provider externo ou nova permissao de dados do visitante.
Observar custo/latencia do scan antes da ativacao; nao ha promessa de instante
historico exato: ingresso e registrado quando elegibilidade e confirmada.
Sem push/deploy. Rollback desliga flag. Ranking home/comunidades/reels segue pendente.

## TASK-416: contato confirmado e continuidade individual

A proxima dobra consulta contatos confirmados apenas dos candidatos e da identidade
validada no servidor. Consulta o ledger e os contact_requests confirmados ainda
na fila de conciliacao, evitando reapresentacao durante o intervalo do worker.
O toque sem confirmacao nao exclui; o processamento global posterior nao reinicia
o funil nem altera novamente a selecao local.

Distribuicao preserva previous, vistos e pulados quando a permissao atual e valida.
Aplica a exclusao de contatados antes da continuidade de interesse; B e C retidos
precedem vagas novas mesmo quando A foi contatado. Sem video elegivel, pula somente
aquele membro. O seletor nao modifica o snapshot de entrada e pode ser repetido.

Contas distintas nao herdam contatos umas das outras no mesmo navegador. Uma chave
anonima ja vinculada a uma conta nao permite consultar o historico dessa conta
apos logout. Permissao ausente/revogada ou conta inativa impede reutilizar progresso
comportamental. Preferencias explicitas continuam separadas. Sem fingerprint.

Modulo interno, sem endpoint novo ou leitura de identidade arbitraria do cliente.
Consumidores devem fornecer observacoes validadas, obter identidade pelo contexto
autenticado/permissao de visitante e respeitar as flags de ativacao existentes.
A persistencia do funil e a montagem de home/comunidades/reels ainda nao estao
conectadas: este incremento nao representa retorno visual funcionando ponta a ponta.
Sem schema, dependencia ou layout novos; sem push/deploy.

## TASK-417: transporte do destaque entre feed e reels

Home e comunidade passam selection=featured e a identidade de cada video que
o card realmente exibe. O consumidor de reels seleciona somente essa midia,
revalidada pelo endpoint existente, em vez de expandir todas as respostas do post.
Profissionais com post original usam a midia original; posts de pacientes usam
a resposta destacada. Carrosseis de imagem nao criam entradas de video ocultas.

Identidade de entrada inclui resposta/midia, permitindo voltar ao mesmo post
com outro video quando o feed o fornecer. A ordem e o espacamento pertencem ao
produtor do feed; reels nao reordena essa sequencia por engajamento do post.
Revision da paginacao permite atravessar paginas sem videos sem timeout falso.
Video clicado indisponivel exibe erro; destaque posterior removido e pulado,
nunca trocado silenciosamente por outra resposta. Erros transitorios permitem retry.

Discussoes dentro do post e contribuicoes do perfil preservam o contrato anterior.
A descoberta legada ao esgotar o feed passa a selecionar apenas os destaques
nas comunidades seguintes. Substituir essa descoberta e o ranking legado pela
fila adaptativa continua pendente: isto nao ativa o motor global nem a retomada
personalizada apos WhatsApp. Sem novo schema, tracking, permissao ou layout.

## TASK-418 - Ordem da discussao (2026-12-20)

Ao abrir o post, o consumidor novo solicita snapshot de IDs das respostas raiz
e da ordem dos profissionais. A fila e consultada uma vez, com flag opcional
VIDEO_DISTRIBUTION_POST_ENABLED e RESULTS_ENABLED; sem marco/flag/falha usa a
ordem elegivel legada. A resposta de origem elegivel precede a fila. Filhos
continuam nas arvores originais. O frontend nao aplica novamente ranking local.

Token opaco, sem identidade do visitante, compartilhado com reels do post.
Snapshot limitado ao processo, 30 minutos e capacidade limitada; expiracao ou
reinicio exige reabrir, nunca reordena paginas silenciosamente. Remocoes deixam
slots vazios; novas respostas entram no fim sem deslocar slots existentes.
Cada entrega consulta disponibilidade atual. Nao ha schema ou dependencia nova.
Isto nao ativa o motor adaptativo do feed nem a persistencia de interesse.

## TASK-419 - Catalogo por profissional (2026-12-20)

O motor precisa escolher o profissional antes do post. Uma consulta interna
separada pagina posts originais e respostas por ID, profissional e comunidade
opcional; nao usa votos do post, idade ou limite global de posts populares.
Paginas dos dois tipos sao independentes. nextAfterId avanca por registros
consultados, mesmo se todos os assets daquela pagina estiverem indisponiveis.

Validar publicacao, comunidade, autor e verificacao atuais; assets em lotes com
owner/context/purpose/provider/status; respostas com toda ancestralidade visivel
e no mesmo post, recusando ciclos. Midias estruturadas precedem legado e mantem
mediaId. Somente URLs legadas do storage permitido podem entrar sem video_asset.
Sem escrita, cadastro de visitante, schema ou novo endpoint. A consulta prepara
o consumidor adaptativo, mas nao substitui o feed legado nesta etapa. Ranking,
observacoes persistidas e revalidacao na entrega permanecem responsabilidade
das etapas de integracao, nao de uma ordenacao arbitraria deste catalogo.

## TASK-420 - Composicao interna da dobra (2026-12-20)

DistributionFeedBatch conecta o snapshot da fila, as paginas das duas fontes
de videos e DistributionBatchResume. O classificador e uma dependencia explicita:
deve retornar uma permutacao dos candidatos do proprio profissional; nao pode
injetar URL, profissional ou conteudo, duplicar nem truncar. Nenhum score fake
ou voto do post e utilizado como fallback. A falta do marco retorna disabled.

Chaves de selecao incluem tipo, post, resposta e midia, sem URL de playback;
transportam a identidade exata ao consumidor. Paginas vazias continuam ate o
fim; cursor ciclico ou contexto divergente falha explicitamente. O catalogo
nao escreve na fila nem reingressa profissionais. Consulta de contatos ocorre
ao montar o resultado, incluindo os pendentes confirmados antes do worker.

Nao conectar ao HTTP ainda: faltam classificador com evidencia persistida,
orcamento de leitura retomavel, apresentacoes e persistencia das dobras. O
servico consome apenas estado validado no servidor, nunca progresso arbitrario
do navegador. Recusa de medicao preserva o comportamento da TASK-416.

## TASK-421 - Hierarquia aprovada da classificacao (2026-12-20)

Conversao suavizada precede a ordem auxiliar de retencao/interesse; empate ou
referencia ausente preserva a ordem auxiliar. Nao transformar acoes em cliques.
Politica pura usa uma referencia comum do mesmo contexto que exclui todos os
candidatos, evitando contaminacao e comparadores nao transitivos com nulos.
Identidades duplicadas, contagens invalidas e mistura de contextos sao recusadas.
Ordenacao nao modifica evidencias, fila ou orcamento de exploracao.

Esta etapa nao inventa pesos auxiliares nem reutiliza segundos antigos de
analytics como exposicoes qualificadas. Repositorio de evidencias, ordem auxiliar
e integracao com exploracao ainda sao necessarios antes de conectar ao feed.
Sem schema, flags, UI ou ativacao. Nenhuma mudanca remota; rollback do modulo
nao altera dados persistidos.

## TASK-422 - Persistencia de exposicoes (2026-12-20)

Tabela aditiva distribution_video_exposures guarda um snapshot cumulativo por
ID de exposicao emitido pelo servidor. O contrato interno recebe identidade,
contexto e video ja validados no catalogo; nao e um endpoint para aceitar IDs
arbitrarios do navegador. ID e issuedAt devem ser reutilizados em retries.
Advisory lock por ID serializa leituras/escritas entre replicas; colisao de hash
apenas serializa IDs diferentes e nunca substitui comparacao de identidade.

Tempo efetivo so cresce, e intervalos sobrepostos nao sao somados duas vezes.
Reenvio atrasado e no-op. Recusa, falta do marco, visualizacao propria, conta
inativa ou visitante anonimo ja associado a conta nao geram nova medicao.
Vinculos visitante/profissional/video/contexto/marco/instante sao imutaveis.
Snapshot deve caber no tempo decorrido desde emissao; nao armazenamos intervalos
brutos, telefone, mensagens ou URLs de playback. Limite tecnico de 1000 intervalos
por snapshot; admissao HTTP e compactacao de intervalos devem respeita-lo.

Contagem agrupada limitada a 100 chaves retorna somente exposicoes qualificadas,
nao denominador de conversao: contatos anteriores a cinco segundos precisam de
uniao deduplicada em etapa posterior. Referencias do catalogo devem ser revalidadas
na entrega e antes de admitir medicao; este repositorio nao substitui esse gate.
Ainda faltam emissao persistente, admissao autenticada dos heartbeats, atribuicao
e agregados historicos. Nao ativar coleta ou exclusao automatica nesta etapa.

Migracao apenas cria tabela/indices/constraints, sem backfill ou alteracao de
registros existentes. Aplicada em PostgreSQL local isolado com db:migrate; sem
acesso a ambientes publicados. Deploy futuro: migrar antes de ligar consumidor;
rollback preserva tabela e desliga consumidor. FKs de usuario usam cascade,
marco usa restrict. A limpeza apos 90 dias depende da consolidacao verificada,
nao foi implementada e nao apaga deduplicacao de contatos. Sem env obrigatoria.

## TASK-423 - Emissao vinculada ao catalogo (2026-12-20)

DistributionExposureTracking emite registro vazio usando ID/instante estaveis
da entrega confiavel do servidor. Catalogo passa a oferecer lookup pontual,
reutilizando gates de publicacao, entitlement, asset e ancestrais; nao percorre
o portfolio inteiro para validar um heartbeat. Emissao repetida nao reinicia
o relogio ou evidencia. Nenhum endpoint recebe Delivery do navegador.

video_key versionado conserva localizador e fingerprint do asset ou chave de
arquivo legado, sem guardar URL de playback. Mudanca de origem da mesma referencia
nao troca identidade; substituicao por outro asset troca. Assets/arquivos legados
sob a mesma chave precisam continuar imutaveis; este contrato nao detecta bytes
sobrescritos sem nova identidade. Contexto usa superficie e hash do slug real.

Heartbeat aceita apenas exposureId e intervalos estritos, sem coercao ou campos
extras. Metadados vem do registro existente e pertencente ao visitante; revalidar
catalogo, fingerprint e contexto antes de atualizar. Retirada de conteudo ou troca
de comunidade impede nova medicao nesse registro. Recusa de privacidade e snapshots
alem do tempo decorrido falham fechados. Declaracoes de visibilidade continuam
sinais do browser, nao prova contra cliente adulterado; admissao nao elimina essa
limitacao nem substitui limites/identidade do futuro adaptador HTTP.

Sem schema ou flags novas. Testes usam PostgreSQL local real. Sem coleta publica,
sem alteracao visual, sem deploy. Emissao pelo feed, adaptador HTTP com identidade
verificada e tracker permanecem pendentes. Rollback remove consumidor/servico,
preservando tabela e registros; chaves anteriores nao reconhecidas falham fechadas.

## TASK-424 - Medicao de reproducao no navegador (2026-12-20)

Coletor independente preserva a analytics legada. IntersectionObserver e estado
real do elemento alimentam snapshots cumulativos com 80% de visibilidade minima,
playhead avancando e documento visivel. Pausa, buffering, seeks, troca de taxa e
intervalos de timer superiores a um segundo interrompem a continuidade. A taxa
de reproducao nao multiplica tempo efetivo. Amostragem conservadora a cada 250ms;
snapshots a cada cinco segundos e nas fronteiras, sem rede ou armazenamento.

Intervalos adjacentes sao compactados e os primeiros 1000 preservados; saturacao
de fragmentos deixa de aceitar fragmentos novos, sem inventar continuidade ou
reduzir snapshots anteriores. Esse limite tecnico pode subcontar sessoes longas
muito fragmentadas e deve ser observado antes da ativacao publica.

Permissao e fornecida pelo consumidor e revalidada a cada amostra/envio. Revogacao
descarta dados e desliga observador/timer; consumidor deve desmontar em troca de
conta, video ou entrega. Callback recebe apenas intervalos, nunca identidade ou
URL. Enfileiramento/transporte ainda nao implementado; callbacks devem enfileirar
sincronamente e tratar seus proprios retries de rede. Instante monotonicamente
local comeca depois da emissao, sem dependencia do relogio civil do visitante.

Testes unitarios e Chrome isolado com video real gerado por canvas, sem API fake
ou dados de producao. Nao mede atencao mental nem garante ausencia de sobreposicoes;
geometria e declaracao do navegador nao sao prova contra cliente adulterado.
Sem UI nova, schema, dependencia ou env obrigatoria. Rollback remove modulo.
Conexao ao feed e ao adaptador HTTP permanece pendente; nenhuma coleta ativada.

## TASK-425 - Transporte HTTP de snapshots emitidos (2026-12-20)

POST /api/public/analytics/distribution-exposure aceita o contrato estrito de
snapshot mais visitor_id, session_id e measurement_allowed. Nunca emite exposicao
ou recebe dados de entrega. Reutiliza optionalAuth e guardMeasurementIdentity:
credenciais presentes mas nao resolvidas nao permitem fallback de medicao anonima.
Permissao da conta e consultada novamente; sessao existente deve estar disponivel
e sem outro dono. Nao cria nem vincula sessao. Visitante anonimo usa o par aleatorio
da sessao existente e ID opaco da entrega, nao prova de identidade humana.

VIDEO_DISTRIBUTION_EXPOSURES_ENABLED=false por padrao, em conjunto com resultados
habilitados e marco persistido. Flags ausentes retornam 204 antes de auth/banco.
Limiter local existente: 240 pedidos/IP/minuto, alem do limiter global. Nao e
quota distribuida por cluster; ajustar por observacao antes de ativacao real.
Payload invalido retorna 400 generico; indisponibilidade, falta de permissao e
outro visitante nao revelam registros; erro interno retorna 503 sem detalhes.
Respostas no-store; nenhuma identidade, URL ou tema em logs novos.

Teste HTTP real usa Express, middleware real e PostgreSQL isolado, cobrindo flags,
sessao ausente/assumida por conta, credencial invalida, campos extras, permissao e
idempotencia. Sem API simulada. Sem schema, UI ou dependencia nova. Flag opcional
documentada; rollback desliga admissao preservando registros. Nao ligar antes de
conectar emissor confiavel e transporte do frontend; nao ha coleta publica ativa.

## TASK-426 - Binding e envio cumulativo no navegador (2026-12-20)

O tracker recebe distributionExposureId opcional. Ausencia de ID ou permissao
nao inicia o novo coletor. Nao reaproveita segundos da analytics legada como
exposicao qualificada. Binding mantem um unico observador ativo por entrega,
acumulador e origem monotona compartilhados nas trocas de player. Cleanup antigo
e idempotente e nao interrompe o observador substituto.

Transporte mantem uma requisicao em voo e apenas o snapshot cumulativo mais novo
pendente. Timeout 10s e duas retentativas, espacadas em 2s e 4s, apenas para falha
de rede, timeout, 429 ou 5xx. Recusa, flag desligada ou contrato incompativel
encerram o envio daquela entrega no documento. Escopo de permissao e identidade
sao checados antes de cada envio; cancelamento aborta a requisicao pendente.
Cancelamento nao garante desfazer trabalho ja recebido pelo servidor.

Sem persistencia de outbox: memoria limitada a 100 entregas no documento, sem
evict/restart de IDs. Saturacao desabilita novas coletas, nunca a reproducao.
Keepalive apenas ate 48KB; payload maior vai inteiro em fetch normal. Perda ao
fechar pagina e preferivel a truncar evidencia ou bloquear navegacao. Cookie-auth
usa cabecalho e credenciais existentes; guest omite cookies. Sem logs de payload.

O emissor confiavel ainda deve preencher o ID nas superficies reais; este binding
opcional nao ativa o algoritmo. Sem novo layout, env ou dependencia. Rollback pode
remover o campo/binding ou desligar a flag backend, mantendo contratos antigos.

## TASK-427 - Emissao na entrega de home e comunidade (2026-12-20)

As consultas GET continuam sem emitir exposicoes. POSTs separados recebem apenas
a identidade de analytics e a permissao; os filtros usam os validadores existentes.
O servidor constroi a pagina e emite IDs opacos somente para a midia realmente
destacada. Cada candidato e revalidado no catalogo, inclusive a identidade do asset,
para nao atribuir reproducao de uma versao antiga a um video substituto.

As respostas medidas sao private/no-store. O frontend separa o cache pelo escopo
de permissao, verifica a identidade apos a resposta e usa GET como fallback.
Flags desligadas, credenciais invalidas, sessao ausente ou permissao recusada
mantem leitura sem novos IDs. Nao ha criacao de sessao como efeito dessa consulta.

Feed e reels transportam o mesmo ID em memoria, nunca na URL. O reels aceita o
ID somente quando a midia coincide com a entrega. Um controle de propriedade
mantem um observador ativo e devolve a medicao ao player inline ao fechar o reels,
preservando acumulador e origem temporal. Cleanup de player antigo e idempotente.

Integracao HTTP/PostgreSQL isolado valida as duas rotas, ausencia de coleta em GET,
permissao, credenciais invalidas, contrato estrito, midia substituida e heartbeat
cumulativo. Testes React/Chrome validam transporte do destaque ao reels.

Limites: continuacao descoberta fora das paginas medidas, detalhes de post e
diretorio ainda nao emitem novos IDs por este caminho. A primeira pagina pode
ficar sem coleta se analytics ainda nao registrou a sessao. Ha limite de 100 IDs
no binding por documento. Nao constitui validacao de todas as superficies, nem
ativa ranking adaptativo. Flags permanecem desativadas; sem migration ou UI nova.

## TASK-428 - Pesos aprovados (2026-12-20)

Adotar exclusivamente a tabela enviada pelo usuario: util 0,1; salvar 0,2;
perfil 0,2; compartilhar 0,3; favorito 0,6; WhatsApp valido 1,0. Retencao
25/50/75/100 corresponde a 0,1/0,2/0,3/0,4, apenas maior faixa atingida.
Usar intervalos qualificados e cobertura unica do conteudo; o limiar de
interesse da dobra permanece independente (50% e 15s, ou 60s efetivos).

A politica auxiliar recebe coortes confiaveis e deduplicadas, calcula taxas
por oportunidade e suaviza com referencia independente do mesmo contexto,
usando o prior de 30 oportunidades. Uma acao nao recebe credito por retries;
marcos de retencao cumulativos sao rejeitados no agregado. Evidencia sem
referencia preserva ordem estavel. O classificador aplica conversao primeiro
e interesse auxiliar somente em empate ou sem estimativa de conversao.

O peso 1,0 do WhatsApp nao autoriza transformar outras acoes em contatos.
Nenhum modulo de fila ou persistencia de resultados e alterado. Coleta e
consolidacao de sinais auxiliares seguem pendentes antes de conectar esta
politica ao feed publico. Sem esquema, tela ou ativacao nova.

## TASK-429 - Persistencia de retencao por exposicao (2026-12-20)

Adicionar colunas nullable a distribution_video_exposures para duracao fixada
na emissao, cobertura unica, tempo efetivo de retencao e maior faixa atingida.
Duracao vem do video_asset validado; video legado sem metadado permanece sem
percentual. Nunca copiar duracao enviada pelo navegador ou converter tempos
historicos em cobertura. Heartbeats antigos continuam aceitos.

Intervalos novos informam inicio/fim na midia e velocidade juntos. Relacao entre
relogio de exposicao e avanco da midia e validada (tolerancia de 2ms para
arredondamento), com continuidade temporal sem sobreposicoes. Replays nao
ampliam cobertura; salto sem reproducao, stall e metadados parciais nao qualificam.
Visibilidade, pausa, buffering e permissao seguem regras existentes.

Atualizar maximos cumulativos sob o mesmo lock transacional da exposicao. Retries
e chegada fora de ordem nao reduzem evidencia nem criam segunda oportunidade.
Campos novos nao alteram a fila de contatos. Integracao real usa somente banco
local isolado. Migration expansiva antes do backend; rollback de codigo preserva
colunas. Flags continuam false. Frontend ainda nao envia esses campos; conectar
coletor, consolidacao e ranking e trabalho posterior, nao uma capacidade ativa.

## TASK-430 - Evidencia do navegador e negociacao (2026-12-20)

O coletor inclui inicio/fim da midia e velocidade em intervalos cumulativos.
So compacta intervalos contiguos nos dois relogios, na mesma velocidade e
dentro da tolerancia do servidor. Busca e replay conservam trechos separados;
o backend calcula sua uniao. Arredondamento preserva cobertura continua em
velocidade normal sem fabricar tempo; em velocidades altas limita evidencia
ao avanco realmente observado. Pause/end capturam o fragmento final entre ticks,
sem creditar buffering, busca, aba oculta ou tempo sem consentimento.

Cada transporte inicia no contrato antigo. Resposta aceita com
retentionSupported=true habilita evidencia enriquecida apenas naquele binding.
Reenvia o snapshot cumulativo no mesmo exposureId, inclusive se o player ja
terminou, para preencher retencao sem criar outra oportunidade. Snapshot mais
novo substitui o anterior na espera. Backend antigo nunca recebe campos novos;
recusa, revogacao e erro definitivo mantem interrupcao e retries limitados.
Rollback durante um binding pode rejeitar o formato ampliado: nesse caso a
coleta daquela entrega para, sem loop ou impacto na reproducao.

Nao ha mudanca de esquema, dependencia, tela ou fila. Duracao continua fixada
no servidor; assets sem duracao nao recebem percentual inferido. Flags false.
Consolidacao dos demais sinais e uso no feed adaptativo seguem pendentes.

## TASK-431 - Coortes de retencao observada (2026-12-20)

Consultar as exposicoes qualificadas persistidas em transacao RepeatableRead:
videos candidatos e referencia devem ver o mesmo estado dos heartbeats. Isolar
ativacao, contexto exato e janela [inicio, fim), com inicio nunca anterior a
ativacao. Limitar candidatos a 100 e agregar no PostgreSQL, sem carregar
historico individual nem devolver identificadores de visitantes.

Referencia usa videos fora de TODOS os candidatos, incluindo autores diferentes.
Faixas sao mutuamente exclusivas; uma atualizacao para 50% substitui 25%, nao
produz duas observacoes. Retencao nullable vira oportunidade desconhecida,
nao faixa zero. Totais de duracao/cobertura/tempo efetivo incluem somente
medicoes completas. Expor separadamente oportunidades qualificadas e medidas
para impedir que ausencia de telemetria seja interpretada como desinteresse.

O leitor nao cria evidencia sintetica de conversao ou acoes, nao altera fila
nem aplica escore ao feed. Consulta nao equivale a consolidacao persistente:
nao habilita exclusao apos 90 dias. Atribuicao de contato, demais sinais e
agregacao duravel continuam dependencias antes do classificador publico.
Sem novo schema, rota, dependencia, layout ou flag; rollback de codigo.
Reavaliar plano/indices e custo do baseline com volume antes da ativacao.

## TASK-432 - Origem atomica do resultado (2026-12-20)

Antes de atribuir conversoes a videos, first_contact_at e source_contact_id
devem representar o mesmo contato confirmado. Conciliacao atrasada substitui
ambos em uma atualizacao; empate de data usa ID crescente como desempate
tecnico deterministico, sem dar vantagem comercial ou alterar a contagem.

A uniao visitante/conta usa o mesmo criterio e o lock transacional existente.
Quando ambos ja possuem resultado, remover a linha visitante antes de
transferir sua origem para a conta evita colidir com source_contact_id unico.
Exclusao e atualizacao ocorrem na mesma transacao: falha reverte ambas.
Quando so existe visitante, promover sua identidade preserva a origem.

Sem mudanca de esquema, contrato publico, consentimento, janela de atribuicao
ou politica de tres cliques/cinco iniciais. Nao reprocessar automaticamente
resultados antigos ja marcados; eventual reparo historico exige tarefa
separada e verificacao antes de ativar. Sem backfill, deploy ou ativacao.
Rollback apenas de codigo; nao ha nova acao manual de deploy.

## TASK-433 - Entrada no perfil e origem do contato (2026-12-20)

Persistir navegacao explicita em distribution_profile_entries, vinculada a
uma entrega de video emitida pelo servidor. Revalidar dono da entrega,
identidade, consentimento, conta ativa, profissional elegivel, midia e
comunidade atuais. O evento tem UUID para retries e horario definido pelo
servidor; reenvio nao renova a janela. Abrir perfil nao exige cinco segundos
de reproducao e nao transforma a entrega em exposicao qualificada.

POST analytics/distribution-exposure/profile-entry exige sessao existente,
permissao e ambas as flags de distribuicao. Aceita apenas eventId/exposureId
e identificadores do contrato de medicao; nao aceita autor, video, tema ou
horario declarados pelo cliente. Retorna apenas accepted, sem dados pessoais.
Reserva do UUID usa lock transacional; ID reaproveitado para outra entrega
e recusado. Flags desligadas retornam 204 sem registrar eventos.

Contatos recebem campos opcionais distribution_exposure_id e
distribution_from_profile. O primeiro resolve entrega direta; o segundo
consulta a ultima entrada desse visitante/profissional nas 24h anteriores,
inclusive o limite. Ambos juntos ou origem ausente nao inferem atribuicao.
Uma visita direta ao perfil nao cria evento nem estende a janela. Se a
ultima entrada aponta para midia indisponivel, nao atribuir a um video anterior.
Troca de identidade nao herda automaticamente entradas de outro escopo.

Somente contato confirmado e permitido recebe as referencias validadas em
contact_requests. Falha na resolucao remove a atribuicao, nao impede contato.
Travar referencias com FOR KEY SHARE dentro da transacao de insercao evita
corrida com exclusao; referencia ja removida resulta em contato sem origem.
Os dois endpoints de contato antigos continuam aceitando corpos anteriores.
Fila continua contando exclusivamente resultados unicos, nao visitas ao perfil.

Migration 20261220200008_distribution_profile_attribution e aditiva: tabela
nova, duas colunas nullable, indices e FKs. Exclusao de entrega elimina suas
entradas e limpa referencias dos contatos, sem apagar contatos/resultados.
Isso nao autoriza limpeza de 90 dias antes dos agregados duraveis.
Frontend ainda nao envia estes eventos/campos; sem alteracao visual ou ativacao.

Deploy futuro: migration antes do backend, frontend posterior; manter flags
desligadas ate validacao integrada. Indices usam criacao convencional: verificar
volume/locks de contact_requests e distribution_video_exposures antes de publicar.
Sem backfill obrigatorio nem nova variavel/dependencia. Rollback de codigo,
preservando expansao do schema. Nada publicado nesta etapa.

Validacao TASK-433: 28 testes reais PostgreSQL/HTTP, cinco testes existentes
de permissao, backend check (1774 aprovados, 82 opt-in ignorados), build e
health/ready 200. Sem origem, contato direto conserva insercao simples;
somente atribuicao exige transacao adicional. Versao local 0.1.974.
Scripts pnpm reportaram Node 24.16.0 abaixo de >=24.22.1: revalidacao em
runtime suportado permanece obrigatoria antes da publicacao.
Entrega atual cobre originais/respostas de comunidades; apresentacoes e
diretorio ainda precisam da propria integracao de entregas.

## TASK-434 - Origem no frontend (2026-12-20)

Componentes compartilhados de cards de posts/respostas, reels e cabecalhos
do post original enviam entrada explicita no perfil via onNavigate do Link.
Prefetch, renderizacao e leitura direta de perfil nao criam entrada. Reutilizar
somente distribution_exposure_id recebido; nunca derivar ID de post ou URL.
Links abertos em outra aba pelo menu/modificadores nao passam por onNavigate
e nao recebem nova atribuicao nesta etapa.

Transporte em memoria limitado a 20 profissionais pendentes, sem armazenamento
persistente, retry ou bloqueio da navegacao. Um clique no perfil aguarda somente
o envio pendente do mesmo profissional/escopo, por no maximo 1500ms; timeout
aborta fetch. Falha, backend antigo ou flags desligadas nao impedem contato.
UUID estavel durante envio pendente; novo acesso explicito cria novo evento.

Consentimento, conta, visitante e sessao sao revalidados. CTA compartilhado
envia origem somente depois da confirmacao de preco/acesso ja existente.
Contato em perfil pede resolucao no servidor; contato direto envia a entrega
atual. Ausencia ou ambiguidade nao herda o video de outro profissional.
Endpoints antigos continuam recebendo contrato aditivo e sem dependencia
de resposta positiva da telemetria. Nada disso altera pontos ou fila global.

Sem layout, dependencia ou nova permissao. Publicar backend/migration TASK-433
antes; manter flags desativadas ate validacao integrada. Rollback frontend.
Respostas no detalhe ainda sem entrega emitida e apresentacoes/diretorio nao
ganham IDs sinteticos. Consolidacao e ordenacao adaptativa seguem pendentes.

Validacao local: seis testes de transporte e nove casos PostgreSQL/HTTP,
incluindo o modulo real do frontend contra rotas reais do backend, sem
endpoint simulado. Check integral e build frontend aprovados, versao 0.1.975.
Check backend: 1774 testes passaram, 82 skips, nenhuma falha. Smoke local
com next start: /version HTTP 200 confirmou 0.1.975.
Nenhuma migration adicional. Revalidar scripts em runtime suportado antes
da publicacao (pnpm reporta Node 24.16.0, requisito >=24.22.1).

## TASK-435 - Evidencia de conversao por video

Consulta interna somente leitura, em snapshot RepeatableRead, une entregas ao
source_contact_id canonico do ledger. Apenas WhatsApp confirmado, nao excluido,
do mesmo profissional e ativacao recebe credito. A origem pode ser direta ou
via perfil; repeticoes nao criam conversoes adicionais. Reconciliacao tardia e
uniao visitante/conta transferem o credito para a primeira origem efetiva.
Primeiro contato sem origem nao concede credito a videos de contatos posteriores.

Coorte temporal por issued_at em [from, until), limitada pela ativacao; contatos
devem ocorrer entre a entrega e until. A referencia usa o mesmo contexto e
periodo, excluindo todas as chaves candidatas, inclusive de outros profissionais.
Oportunidades sao a uniao de entregas qualificadas e entregas convertidas;
o clique antes de cinco segundos nao cria taxa acima de 100%. O contador de
qualificadas permanece separado para consolidacao minima de 30 exposicoes.
Sem referencia, a suavizacao existente retorna desconhecido, nao zero inventado.

Agregacao ocorre no PostgreSQL e devolve somente totais por video e referencia,
sem identificadores de visitantes. Nao e rollup duravel, nao autoriza expurgo
dos eventos de 90 dias e ainda nao alimenta o classificador publico. Demais
sinais auxiliares e consolidacao duravel permanecem pendentes.
Sem migration, novo endpoint, dependencia, flag ou alteracao de layout.
Rollback de codigo. Nenhuma ativacao, push ou deploy nesta etapa.

Validacao TASK-435: oito testes novos PostgreSQL reais; rodada conjunta de 21
testes de origem/conversao/retencao sem skips. Check backend e build aprovados;
smoke local do app compilado sem schedulers confirmou /health, /ready e /ping
200, versao 0.1.976. Integracao, typecheck e suite integral (1774 passaram,
83 skips) repetidos diretamente em Node
24.24.0, sem alterar toolchain (scripts pnpm ainda reportam 24.16.0).

## TASK-436 - Conversao real no compositor interno

DistributionFeedConversionRanking liga o read model da TASK-435 a politica
existente de conversao suavizada, mantendo peso inicial de 30 oportunidades.
A factory interna compoe catalogo real, fila global, contatos e ranking;
nao ha conexao nova com endpoint publico ou ativacao de flags.

Agrupar por profissional e contexto de superficie/comunidade preserva os slots
dos temas recebidos. Taxas de contextos distintos nao competem diretamente.
Identidade de video e a mesma usada na emissao (inclui identidade da midia),
evitando atribuir conversoes antigas a uma midia substituida. O calculo da chave
de contexto e compartilhado com a emissao sem alterar o formato persistido.
Referencia ausente, ativacao ausente ou empate preservam a ordem de entrada.
Nenhuma acao auxiliar e inventada como zero para completar a hierarquia.

Consulta passa de 100 a 10000 candidatos como limite tecnico, permitindo
portfolios maiores sem dividir candidatos em referencias diferentes. O limite
nao altera o direito de publicacao, a fila nem o orcamento de exploracao.
Excesso e erro explicito, nunca truncamento silencioso; a integracao publica
devera manter fallback seguro. Desempenho em volume produtivo ainda requer carga.

Integracao real testa catalogo, fila, exclusoes, referencia, superficie,
substituicao de midia e portfolio maior que 100. Ainda pendem sinais auxiliares
completos, reserva atomica de exploracao, persistencia das dobras, consolidacao
duravel e ligacao publica. Nenhuma mudanca de layout, schema, dependencia ou
permissao. Rollback de codigo; sem push/deploy/ativacao.

Validacao TASK-436 (0.1.977): 27 integracoes PostgreSQL/HTTP sem skips,
incluindo catalogo real de 101 videos; 23 testes de politicas sem skips.
Integracoes, politicas e typecheck em Node 24.24.0. Check padrao: 1774
passaram e 83 skips; scripts pnpm ainda usam 24.16.0. Build e guards
passaram. App compilado local: /health, /ready e /ping 200, versao conferida.
Sem bootstrap de schedulers, publicacao ou ativacao.

## TASK-437 - Visitas ao perfil como evidencia propria

Consulta interna le apenas entradas persistidas pela admissao existente, com
EXISTS por exposicao: retries e varias entradas no mesmo video entregue nao
multiplicam o sinal. Periodo usa entregas em [from, until), limitado pela largada;
entrada precisa ocorrer entre a emissao e until. Contexto, profissional e
identidade completa de midia isolam candidatos. Referencia exclui todas as
identidades candidatas; snapshot RepeatableRead mantem consistencia.

Oportunidades deste sinal sao entregas qualificadas OU com visita valida;
uma visita antes de cinco segundos nao e ignorada nem promove a entrega a
qualificada. O contador de contatos e a fila nao mudam. Este denominador
especifico nao deve ser combinado diretamente com o de conversao na politica
de performance. Faltam admissao dos demais sinais e coorte conjunta antes do
score auxiliar completo, cujo peso de visita continua 0.2.

Consulta retorna contagens, nao visitantes/entradas individuais. Exclui atores
com conta excluida; visitantes sem conta permanecem agregados. Nao e rollup
duravel e nao autoriza remocao dos eventos de 90 dias. Limite tecnico de 10000
candidatos e erro explicito, nao truncamento. Sem schema, migracao, dependencia,
endpoint, permissao, flag ou UI nova. Rollback de codigo, sem push/deploy.

Validacao TASK-437 (0.1.978): 18 testes reais PostgreSQL/HTTP passaram sem
skips, incluindo transporte frontend e rotas reais de perfil/WhatsApp.
Integracao e typecheck em Node 24.24.0; check padrao com 1774 aprovados e
84 skips. Build e guards passaram; /health, /ready e /ping responderam 200
no app compilado local, flags desligadas e versao conferida. Scripts pnpm
ainda usam Node 24.16.0. Sem alteracao de toolchain nem ativacao produtiva.

## TASK-438: atribuicao autenticada de acoes auxiliares

Util, salvar, compartilhar e favoritar sao admitidos por exposicao emitida,
com identidade, consentimento, catalogo e midia revalidados. A fonte precisa
ser uma mutacao real do mesmo usuario e alvo posterior a entrega. O cliente
nao fornece peso, horario ou identificador da fonte. Nao pontuar simples toque.

Tabela distribution_video_actions preserva a primeira observacao positiva por
exposicao/acao. Unicidade adicional da revisao da fonte impede atribui-la a
varias entregas; lock transacional serializa disputas do mesmo ator/acao.
Repeticoes da mesma entrega sao idempotentes. Acoes desfeitas nao admitem nova
observacao positiva; registros admitidos sao historicos, nao espelhos do estado
atual do botao. A consulta conjunta futura deve explicitar essa semantica.

Rota /action usa as duas flags existentes de distribuicao no limite HTTP,
ambas desativadas por padrao. Servico interno segue o padrao dos demais servicos:
valida identidade/permissao, mas nao decide ativacao HTTP. Sem sessao criada
implicitamente. Compartilhamento anonimo aguarda identidade confiavel entre
dispositivo legado e visitante. Nao altera os pesos aprovados nem o ledger.

Migration expansiva: aplicar antes do backend novo; codigo antigo ignora tabela.
Rollback de codigo preserva tabela. FK cascade acompanha exclusao da exposicao.
Volume limitado a quatro registros por entrega; sem backfill. Conferir migration
aplicada e integridade dos dois indices unicos antes de habilitar a rota.
Sem nova dependencia, segredo, flag ou layout. Frontend, coorte conjunta e
rollup duravel continuam pendentes. Nao autoriza limpeza dos eventos de 90 dias.

Validacao TASK-438 (0.1.979): migration/generate em banco isolado; 55 testes
reais PostgreSQL/HTTP passaram sem skips. Backend check passou com 1774 testes
aprovados e 84 skips opt-in. Build e typecheck passaram; app compilado respondeu
200 em /health, /ready e /ping com flags desligadas e versao conferida.
Integracao/typecheck direto em Node 24.24.0; scripts pnpm ainda em 24.16.0
com aviso de engine, sem mudanca de toolchain. Sem push/deploy.

## TASK-439: confirmacoes auxiliares no navegador

Cards compartilhados, cards de comunidade e reels capturam exposicao e escopo
de consentimento antes da mutacao. Util/salvar/favoritar enviam somente resultado
positivo confirmado. Compartilhar exige canal concluido e persistencia da acao
legada antes da atribuicao; cancelamento, download sem canal e erro nao pontuam.
O ID viaja como metadado local do alvo, nao no link publico ou texto compartilhado.
Resposta sem entrega propria nunca herda entrega do post original.

Transporte em memoria, ate 20 envios simultaneos e deadline de 1,5 segundo,
sem retry automatico, fila persistente ou alteracao da acao principal.
Revalida conta, permissao, visitante e sessao antes do envio; sem identificador
emitido pelo servidor ou sem conta/permissao, nao envia. Backend continua sendo
autoridade para fonte real, midia, consentimento e deduplicacao.

Retomada de salvar apos login foi extraida para helper comum, sem mudar regras,
para manter ambos os cards dentro do limite arquitetural. Sem layout novo.
Superficies sem exposicao emitida continuam sem atribuicao. Sem habilitar flags,
alterar pesos ou mover a fila. Backend antigo/desligado falha silenciosamente
para esta telemetria opcional. Sem schema, dependencia ou segredo novo.
Rollback de frontend; consulta conjunta, ranking adaptativo e rollup pendentes.

Validacao TASK-439 (0.1.980): frontend check/build aprovados; 32 testes de
transporte/reproducao e 29 testes PostgreSQL/HTTP sem skips. Regressao focal
com 102 aprovados e um skip preexistente; guards e typecheck backend aprovados.
Frontend compilado respondeu /version 200 com versao conferida.
Integracao/smoke/typecheck backend em Node 24.24.0; pnpm ainda em 24.16.0.
Sem ativacao, alteracao visual, push ou deploy.

## TASK-440: evidencia conjunta no compositor interno

A consulta de performance agrega cada entrega uma unica vez: exposicao
qualificada OU contato canonico OU visita ao perfil OU acao positiva admitida.
Conversao e interesse compartilham este denominador; nao somamos denominadores
das consultas independentes. Qualificacao de cinco segundos permanece separada:
uma acao precoce entra na base, mas nao inventa reproducao qualificada.

EXISTS para contato/visitas e agregado lateral das quatro acoes evitam
multiplicacao de linhas. WhatsApp exige origem canonica do ledger, canal,
confirmacao e limites temporais. Referencia exclui todos os candidatos.
Consulta por ativacao, contexto, profissional e identidade completa da midia,
em RepeatableRead, sem retornar identificadores de visitantes. Atores excluidos
nao entram; historico de acao positiva segue sem virar espelho do estado atual.

Retencao usa apenas a maior faixa atingida, com contadores separados para
medicao conhecida e desconhecida. O ranking usa pesos aprovados e prior de 30;
conversao suavizada tem precedencia sobre os sinais auxiliares. Os slots de
autor/tema nao competem por taxas de contextos distintos. Sem referencia,
preservar ordem em vez de inventar uma taxa.

O periodo seleciona entregas e limita timestamps das acoes. Reproducao ainda
usa o acumulado atual da entrega: esta consulta nao reconstrui snapshots
historicos de playback. Nao e rollup duravel e nao autoriza apagar eventos.
Nenhuma rota, flag, schema, dependencia, segredo ou layout novo. Rollback de
codigo; sem backfill ou acao manual. Feed adaptativo publico permanece pendente.

Validacao TASK-440 (0.1.981): 39 testes reais PostgreSQL/HTTP sem skips;
check completo nas quatro aplicacoes e build backend aprovados. Backend
com 1774 testes aprovados e 85 skips opt-in no check geral; nova integracao
executada explicitamente. /health, /ready e /ping compilados responderam 200
com versao conferida. Integracao/smoke em Node 24.24.0; pnpm em 24.16.0
com aviso preexistente. Sem ativacao, push ou deploy.

## TASK-441 - Evidencia individual da dobra

O compositor adaptativo deve ler interesse do visitante na entrega observada,
nao o score agregado do video. A leitura interna aceita ate cinco IDs distintos
emitidos pelo servidor e revalida identidade, permissao, ativacao e catalogo.
Entregas indisponiveis ou inacessiveis nao retornam evidencia.

Retencao usa o acumulado admitido com 80% visivel: 50% de cobertura unica e
15 segundos efetivos, ou 60 segundos efetivos. Ausencia de medicao fica null.
Visita ao perfil exige o mesmo exposure_id e horario entre emissao e leitura;
a janela de atribuicao de contato de 24 horas nao e reutilizada para interesse.
Um novo video ou entrega nao herda visitas anteriores.

O retorno e evidencia positiva, nao uma decisao de encerrar observacao.
Interested=false ainda nao significa not_interested: o orquestrador futuro
deve distinguir observacao pendente de observacao encerrada.
Nenhum peso auxiliar novo, rota, schema, dependencia ou flag. Leitura nao move
fila nem emite resultados. Rollback de codigo, sem acao manual em producao.
Esta etapa nao conecta nem ativa as dobras no feed publico.

Validacao TASK-441 (0.1.982): 36 testes reais PostgreSQL/HTTP aprovados, sem
skips, cinco cenarios novos; check geral das quatro aplicacoes, build backend
e saude compilada (/health, /ready, /ping 200) aprovados. Nenhum push/deploy.

## TASK-442 - Composicao interna a partir das observacoes

DistributionObservedFeedBatch liga a leitura por entrega ao compositor existente
de fila/catalogo/ranking e retomada apos contato. Os membros anteriores, seus
contadores e o encerramento da observacao sao metadados confiaveis do servidor,
nunca progresso arbitrario aceito em uma rota. A persistencia e o transporte
desse ciclo ainda sao pendencias da integracao publica.

Retencao/perfil confirmados geram interesse. Retencao insuficiente gera ausencia
de interesse somente quando a observacao foi encerrada. Sem medicao conhecida,
inclusive com encerramento, permanece pendente. Identidades de profissional,
par post/video e midia precisam corresponder a entrega emitida.

Midia removida/substituida encerra a espera com estado unavailable, distinto
de rejeicao: preserva interesse anterior e contadores se houver outro video
elegivel do profissional. Sem interesse anterior ou outro video, selecionar
outros profissionais. Nunca incrementar a rodada fraca por indisponibilidade.
Supressao do video anterior na
selecao nao grava um pulo ou exposicao qualificada; esses eventos continuam
dependendo da telemetria. Entradas do chamador nao sao mutadas.

A retomada consulta contatos confirmados antes do worker e preserva os demais
interesses. Recusa de permissao continua descartando progresso comportamental.
Nao muda pesos, limiares, reserva ou fila global; nenhuma rota, flag, layout,
schema ou dependencia nova. Rollback de codigo, sem acao manual.

Validacao TASK-442 (0.1.983): 66 testes focados aprovados sem skips (47 reais
PostgreSQL/HTTP e 19 unitarios), check geral, build backend e saude compilada
aprovados. /health, /ready e /ping 200. Teste frontend de timeout oscilou no
primeiro check; passou isoladamente e no segundo check geral, sem alteracao.
Sem push, deploy ou ativacao do feed publico.

## TASK-443 - Snapshot interno da dobra

Tabela aditiva distribution_feed_states armazena somente os membros emitidos,
contadores, encerramento e referencias de entrega. Identidade e contexto sao
metadados do servidor; gravacoes conferem as exposicoes reais, incluindo video,
profissional, visitante, ativacao e superficie. Nao ha endpoint para aceitar
contadores, encerramento ou candidatos arbitrarios do navegador.

Leituras e gravacoes exigem permissao atual, conta ativa e isolamento de visitante.
Navegador deslogado com identidade ja vinculada nao reutiliza o estado da conta.
Revision compare-and-swap impede duas abas de sobrescrever o mesmo progresso.
Conflito devolve null e exige reler/recalcular, nunca sobrescrever cegamente.

Validade fixa de 90 dias desde a criacao, sem prolongar por update. Limpeza interna
limitada a 1000 snapshots por chamada, por ativacao, sem apagar eventos brutos,
resultados ou agregados. A chamada pelo ciclo operacional ainda precisa ser ligada
antes de ativar publicamente; expirados nunca sao usados na retomada.

Migration apenas cria tabela vazia e indices, sem backfill nem locks de alteracao
de dados existentes. Volume previsto: um snapshot por fluxo de feed, no maximo
cinco membros por snapshot; substituir com CAS, nao criar a cada heartbeat.
Aplicar migration antes do backend novo. Rollback de codigo conserva tabela e
compatibilidade com backend antigo. Sem flags/dependencias/layout novos.
Ainda faltam orquestracao, historico de paginacao e transporte publico das dobras.

Validacao TASK-443 (0.1.984): migration local aplicada por db:migrate; 18 testes
reais PostgreSQL aprovados sem skips, incluindo retomada persistida apos contato,
CAS concorrente e permissao real. Check geral, build backend e saude compilada
(/health, /ready, /ping 200) aprovados. Sem push/deploy/ativacao.

### TASK-444 - Ciclo interno persistido (0.1.985)

Inicio, retomada e avanco usam o compositor observado e o snapshot com CAS.
Tabela aditiva distribution_feed_deliveries registra video/post/ordinal por fluxo,
com unicidade de video e ordinal e exclusao em cascata do snapshot. Entrega nao
significa reproducao, interesse ou oportunidade qualificada. O historico evita
repeticao somente na rolagem continua; politica publica de recarregamento pendente.
Os ultimos seis posts preservam a regra de cinco outros posts entre repeticoes.

Leitura usa RepeatableRead para obter membros e historico consistentes. Avanco
concorrente confirma apenas uma revisao e um historico. O perdedor pode ter emitido
IDs de entrega sem medicao antes do CAS; eles nunca sao retornados ao cliente e nao
consomem oportunidades qualificadas nem resultados. Inicio ainda nao tem chave
idempotente de transporte; o futuro controlador deve retomar o ID retornado.

Retomada remove contatos confirmados, ocultos e midia indisponivel sem gastar
segunda chance ou alterar revisao. Avanco preserva interesse dos demais e nao
converte ausencia de observacao em rejeicao. Contexto e permissao seguem isolados.
Snapshots anteriores sem historico usam os membros atuais como base; substituicao
semeia essas entregas no historico, sem backfill obrigatorio.

Aplicar migration 20261221003543_distribution_feed_delivery antes do backend.
Rollback de codigo conserva tabela e compatibilidade anterior. Volume cresce por
video entregue no fluxo, com a mesma validade fixa de 90 dias do snapshot.
Transporte HTTP, encerramento por navegacao, rotina de limpeza e frontend ainda
pendentes. Nenhuma flag ativada ou dependencia adicionada.

Validacao TASK-444: 25 testes PostgreSQL reais aprovados sem skips, migration
aplicada localmente, check geral, build backend e smoke compilado aprovados
(/health, /ready, /ping 200). Sem push/deploy/ativacao.

### TASK-445 - Encerramento da observacao por entrega

POST /analytics/distribution-exposure/close recebe somente identidade de medicao,
stateId, exposureId e revisao. Campos extras (interesse, pontuacao, membros,
contadores ou closed) sao recusados. Sessao existente, permissao atual, identidade
resolvida, ativacao e propriedade do snapshot sao conferidas antes da gravacao.
As duas flags existentes de exposicao/resultados mantem a rota inerte por padrao.

O encerramento e monotono: altera somente closed do membro atual e incrementa a
revisao com CAS. Retry da mesma entrega ja fechada aceita a revisao anterior sem
incrementar novamente; revisao futura ou concorrente retorna conflito. Entrega
de outra dobra/visitante, snapshot expirado ou inexistente nao muda estado.
Resposta publica contem somente accepted/revision, nunca candidatos ou identidade.

Encerramento e relato de navegacao, nao prova de rejeicao. Nao altera retencao,
exposicao qualificada, resultado, fila ou historico de entregas. Sem medicao,
a evidencia permanece desconhecida e nao e convertida em desinteresse. Heartbeat
ou visita ao perfil recebidos antes do avanco sao lidos normalmente e podem
manter o profissional; evento atrasado de dobra anterior nao fecha a nova entrega.

Sem migration, backfill, variavel ou dependencia nova. Rollback de codigo remove
a rota sem perder compatibilidade com clientes anteriores. O futuro controlador
de paginacao deve reler estado apos 409; nao reenviar revisao antiga indefinidamente.
Emissao do evento no frontend depende da ligacao do snapshot ao feed publico,
ainda pendente, assim como o transporte de inicio/retomada/avanco das dobras.

Validacao TASK-445 (0.1.986): 33 testes reais PostgreSQL/HTTP aprovados sem skips,
check geral e build backend aprovados; /health, /ready e /ping 200 no compilado.
Nenhuma publicacao ou ativacao realizada.

### TASK-446 - Pool do feed resolvido no servidor

O ciclo persistido nao recebe mais professionalIds. A lista nasce das inscricoes
da ativacao corrente, com conta ativa, selo elegivel e pelo menos um video
disponivel no contexto. Catalogo existente confere posts originais e respostas,
titularidade da midia, estado do asset e cadeia de respostas. Video antigo nao
perde elegibilidade apenas pela data. Apresentacao isolada nao entra no feed de
comunidades; sua elegibilidade pertence ao catalogo do diretorio.

Paginacao por posicao inicial, com cursor inclusive em paginas sem videos validos,
impede excluir a cauda por limite global. A posicao serve so como cursor: a ordem
final continua vindo da fila de resultados. Inicio, retomada e avanco consultam
novamente o pool; a emissao ainda revalida midia para tratar mudancas concorrentes.
Nao grava inscricoes, resultados, oportunidades nem altera prioridade.

Sem migration, dependencia, variavel ou ativacao. Rollback apenas de codigo.
Consultas sao exaustivas e paginadas, mas o custo ainda cresce com profissionais
e videos; medir antes da ativacao publica e otimizar sem truncar silenciosamente.
Transporte publico, idempotencia de inicio, preferencias completas e mistura de
temas continuam pendentes. Esta etapa nao habilita a experiencia adaptativa.

Validacao TASK-446 (0.1.987): 40 testes reais PostgreSQL/HTTP aprovados sem skips;
check geral, build backend e smoke compilado aprovados (/health, /ready, /ping
200). Sem push/deploy/ativacao.

### TASK-447 - Transporte do ciclo persistido

POST /api/private/community/feed/distribution admite start/resume/advance,
identidade de medicao, contexto home/comunidade, stateId UUID e revisao somente
no avanco. Schema estrito rejeita membros, pontuacoes, filtros de profissionais
e contadores externos. Comunidade precisa estar ativa; sessao preexistente,
permissao e propriedade atual continuam obrigatorias. Respostas no-store,
limite de 60 requisicoes/minuto por IP e erros sanitizados.

Inicio aceita UUID opaco como chave idempotente, nunca como autorizacao. Retry
retoma o estado corrente, inclusive apos avanco. Insercao atomica com conflito
ignorado garante um snapshot e um historico; o perdedor relê apenas estado de
seu dono/contexto/ativacao. Nao sobrescreve identificador expirado ou alheio.
Como no avanco, corrida pode emitir exposicoes sem medicao que nao sao retornadas
e nao contam oportunidade nem clique. Nenhuma migration necessaria.

DTO retorna somente status, stateId, revisao e IDs do video/profissional/post/
resposta/midia/exposicao. Nao retorna URL de midia, dono do snapshot, historico,
interesses, pontuacao ou contadores. Conflito usa 409 e pede retomada; falta de
observacao permanece pending, sem inferir rejeicao. Ranking usa apenas a janela
de eventos disponiveis dos ultimos 90 dias, calculada no servidor.

VIDEO_DISTRIBUTION_FEED_ENABLED e nova flag opcional false nos dois templates.
Exige tambem flags de resultados e exposicoes. Sem ela a rota retorna 204 sem
consultar catalogo ou gravar estado; autenticacao opcional continua no router
pai da comunidade, sem consulta duplicada. Feed legado nao muda.
NAO ativar agora: hidratacao dos posts,
frontend, preferencias completas/mistura de temas, exploracao e medicao de custo
ainda pendentes. Nenhuma preferencia e aceita do cliente; esta fase usa pool do
contexto e nao substitui a integracao futura de preferencias persistidas.
Rollback desliga a flag/remove codigo, conservando snapshots compativeis.

Validacao TASK-447 (0.1.988): 49 testes reais PostgreSQL/HTTP aprovados sem skips;
check geral e build backend aprovados. Smoke compilado: /health, /ready e /ping
200, transporte desligado 204/no-store. Sem push/deploy/ativacao.

### TASK-448 - Profissionais ocultos por escolha explicita

A conta usa GET/PUT /api/private/account/content-preferences/hidden-professionals,
sob autenticacao e requireReadyAccount existentes. PUT estrito recebe somente
professionalId e hidden; o dono vem da sessao. GET retorna IDs da propria conta
com private/no-store. Sem coleta comportamental nem alteracao do consentimento.

Uma linha user_background por par conta/profissional, com tipo versionado e ID
deterministico, evita substituir a lista inteira e perder escolhas concorrentes.
Upsert oculta; restauracao marca a linha como removida e permite reaparecimento.
Restaurar funciona mesmo se o profissional ficou indisponivel. Nova ocultacao
exige profissional existente/ativo e com perfil; repetir a mesma escolha e seguro.
Sem schema/migration/dependencia nova. Registros explicitos nao tem TTL de 90 dias.

O transporte de dobras consulta a lista do servidor em start, resume e advance.
Ocultacao retira somente aquele profissional para aquela conta, nao consome clique,
nao altera fila global nem descarta o interesse em outros. Registro invalido falha
sem ignorar silenciosamente a preferencia. Campos extras no request continuam
rejeitados; navegador nao fornece a lista para ordenar a dobra.

Limites: tela aprovada ainda nao conectada, visitante deslogado permanece pendente,
assim como mistura de temas e hidratacao/frontend adaptativos. Manter transporte
desligado; nenhuma ativacao ou publicacao nesta etapa. Rollback preserva as linhas
e desliga/reverte o consumidor sem necessidade de limpeza.

Validacao TASK-448 (0.1.989): 55 testes reais PostgreSQL/HTTP sem skips, check
geral e build backend aprovados. Smoke compilado /health, /ready e /ping 200;
transporte desligado 204/no-store. Sem push/deploy/ativacao.

### TASK-449 - Cache autenticado da preferencia no frontend

Cliente usa a API real da TASK-448 pelo handleReq existente, com contratos Zod.
Consultas compartilham cache TanStack Query por conta; nenhuma lista local anonima
e importada. Falhas e contratos ausentes nao se convertem em listas vazias.
Escritas por conta usam scope serial, sem retry automatico ou update otimista.
Confirmacao atualiza apenas cache existente e invalida a consulta para reconciliar
com o servidor; nao fabrica lista completa a partir de uma unica gravacao.

Guarda de identidade antes/depois da operacao e no transformRequest Axios
(apos interceptores assincronos) impede despacho tardio sob outra conta.
Cancelamento de leituras anteriores evita sobrescrever confirmacoes recentes.
O hook de pendencia e compartilhado entre superficies. Falha preserva o estado
anterior, exigindo tratamento explicito pela futura interface.

Nenhum controle e montado nesta task: seria enganoso prometer ocultacao enquanto
o feed legado nao consome a preferencia. Sem mudanca visual, schema, dependencia
ou ativacao. Testes unitarios exercitam o QueryClient/MutationObserver reais com
transporte isolado; o contrato HTTP/PostgreSQL foi validado na TASK-448.
Rollback remove o consumidor sem tocar nos dados persistidos.

Validacao TASK-449 (0.1.990): 11 testes novos de cache/concorrencia aprovados;
check geral e typecheck frontend apos revisao aprovados. Respostas toleram
campos novos; requests continuam estritos. Sem push/deploy/ativacao.

### TASK-450 - Projecao publica da entrega persistida

Cada video do transporte adaptativo recebe o campo aditivo post, usando o
CommunityPostDTO e os serializers publicos existentes. O snapshot continua
privado. Ordem, profissional, midia e exposicao sao os da selecao persistida,
sem reclassificar pelo engajamento do post ou escolher outra resposta popular.

Consulta limitada aos posts e respostas dos ate cinco membros. Respostas
aninhadas sao elegiveis; o catalogo revalida autor, comunidade, cadeia de pais,
disponibilidade e identidade da midia antes da entrega. Snapshot desatualizado
omite o item sem emitir substituto, consumir vez ou alterar contadores. Uma
entrega vazia retorna exhausted sem apagar o estado persistido.

O original projeta somente a midia selecionada. Uma resposta conserva contexto
textual/imagens do post, sem incluir outro video original que nao faz parte
daquela entrega. exposureId e decorado apenas no video escolhido. Favoritos de
conteudo, voto, comunidade seguida e silenciamento usam a conta autenticada;
anonimato e autoria editorial continuam pelo serializer existente.

Helpers de leitura recebem cliente de banco opcional, preservando o default
atual para consumidores legados. Nao ha schema, dependencias, novas flags nem
UI ativada. Testes reais de PostgreSQL/HTTP exercitam a nova projecao. Medicao
de custo com volumes reais e integracao de navegacao frontend ainda pendentes.
Rollback remove o campo aditivo; registros e snapshots seguem compativeis.

Validacao TASK-450 (0.1.991): 61 testes reais PostgreSQL/HTTP sem skips,
check geral, typecheck e build backend aprovados. Smoke compilado confirmou
/health, /ready e /ping com 200 e transporte desligado com 204.
Sem push/deploy/ativacao; frontend e desempenho integrado ainda pendentes.

### TASK-451 - Contrato e cliente frontend do ciclo

O consumidor valida os campos publicos do post e a identidade do video,
profissional e exposicao, sem aceitar candidatos ou metadados privados.
Preserva a ordem do servidor e distingue ready/exhausted/pending/conflict/
unavailable. Validacao invalida descarta o lote inteiro, sem substitutos locais.

Cada cliente pertence a um fluxo. Start/resume/advance sao explicitos, sem
retry automatico, polling ou novo stateId implicito. Uma transicao em andamento
impede outro POST nesse cliente; timeout e cancelamento terminam a espera.
Conflitos exigem retomada pelo futuro controlador, nao reenvio de advance.

Identidade/permissao sao capturadas antes do envio e revalidadas antes/depois;
o binding real usa fetch no-store, cookie/bearer e device binding autenticados,
sem cookies para visitante. Guard apos fingerprint evita envio por outra conta.
Sem permissao, nenhum identificador de analytics e criado pelo binding.

Schema aditivo descarta campos desconhecidos e verifica correspondencia entre
post, resposta, midia e exposureId, inclusive resposta aninhada. Continua
compativel com o contrato publico da TASK-450; 204 ou API antiga degradam para
unavailable. O controlador futuro decide fallback, fechamento e paginacao.

Sem UI montada, dependencia, schema, flag nova ou ativacao. Teste cruzado
opcional FRONTEND_FEED_FLOW_TEST exercita o cliente real contra PostgreSQL e
rota autenticada real; backend isolado nao exige dependencias de frontend.
Rollback remove o consumidor; nenhum snapshot ou contador e alterado.

## TASK-452 - Controlador da entrega atual

Uma instancia compartilhavel conserva somente a entrega atual. Start, resume e
advance sao explicitos; nao ha armazenamento comportamental adicional. Antes de
advance, resume revalida elegibilidade/contatos e recupera a revisao, pois fechar
observacoes tambem incrementa o contador. Pending/conflict nao causam retry nem
apagam entrega confirmada; indisponibilidade limpa o snapshot. Troca de dono ou
permissao invalida definitivamente a instancia e cancela a requisicao ativa.
Uma entrega atual vazia nao prova esgotamento de todo o catalogo: advance ainda
pode buscar outros elegiveis. O controlador nao esta montado nas telas.
Validacao local 0.1.993: 23 testes frontend, 62 testes reais PostgreSQL/HTTP
sem skips e check geral aprovados. Sem push/deploy/ativacao; banco local encerrado.

Validacao TASK-451 (0.1.992): 13 testes frontend e 62 testes reais PostgreSQL/
HTTP sem skips, com cliente frontend no teste cruzado; typechecks e check geral
aprovados. FRONTEND_FEED_FLOW_TEST documentada e excluida do template produtivo
por ser opcao exclusiva de teste. Banco local encerrado; sem push/deploy.

## TASK-453 - Entrega compartilhada entre feed e reels

Home e comunidade em destaque usam o ciclo persistido quando a permissao atual
e os gates do backend permitem. Busca, filtros especificos e respostas de API
antiga/desligada conservam o fluxo legado. Nao ha mudanca nas flags produtivas.
Somente o stateId opaco e mantido em sessionStorage, isolado por dono/contexto;
conteudo entregue fica em memoria. Mudanca de permissao/conta invalida o fluxo.

Feed e reels compartilham as mesmas entregas. O cache de renderizacao nao deduplica
por post: respostas diferentes continuam distintas. A midia destacada recebe seu
exposureId no rastreador, contato e entrada de perfil; resposta de outro profissional
em post originalmente publicado por psicologo tambem pode ser destacada, sem
modificar autoria. Abrir o post preserva a resposta escolhida.

Fechamento espera o transporte de reproducao e usa revisoes sequenciais confirmadas.
Passagem sem medicao confiavel, aprovada pelo usuario, usa sinal neutro: preserva
interesse e segunda chance, nao inventa rejeicao nem exposicao qualificada. Fim do
video, passagem acima da viewport ou tentativa explicita de continuar a rolagem
no fim da pagina encerram a observacao; prefetch sozinho nao encerra.

Retomar a aba consulta o servidor, remove membros retirados e mantem os demais.
Reels adaptativos nao recorrem silenciosamente a catalogo legado quando esgotados.
Falhas nao iniciam polling: preservam conteudo e oferecem tentativa explicita.
O carregador existente foi extraido sem alterar sua interface para respeitar o
limite de tamanho de fontes. Layout editorial e componentes existentes preservados.

Risco: fluxo ponta a ponta depende de midia e medicao autorizadas; ativacao continua
condicionada a validacao integrada e desempenho. Rollback: desligar gates existentes
e retornar ao consumidor legado, sem apagar snapshots, contatos ou historicos.

O resume interno do avanco tambem reconcilia o historico renderizado antes de
anexar a proxima dobra. Passagem recebida durante uma retomada acorda a continuacao
solicitada, sem polling. Abrir reels em um destaque posterior passa os anteriores
neutramente; midia removida nao deve deixar a dobra esperando para sempre.

Na primeira visita, o transporte pode chegar antes da captura autorizada da sessao.
A confirmacao da captura emite evento interno sem payload pessoal; o consumidor
revalida identidade e repete somente o inicio ainda indisponivel, preservando stateId.
Evento durante requisicao pendente e consolidado; entrega ativa nao e reiniciada.
Nao cria sessao por fora do fluxo de privacidade nem remove recusas existentes.

Validacao TASK-453, 0.1.994: 37 testes de ciclo frontend, 11 de transporte,
62 PostgreSQL/HTTP reais e 46 React/Chromium aprovados. Check raiz, novo check
frontend apos ajuste de sessao, builds dos dois apps e health/ready/ping aprovados.
Navegacao real com API/PG isolados em 390/1440px validou fallback/estado vazio;
fronteiras de observacao/reels tiveram testes separados com React real.
Nao constitui prova de desempenho ou jornada com midia produtiva. Sem push,
deploy ou ativacao; pendencias globais registradas na TASK-406.

## Continuacao de reels apos o post (TASK-454)

O viewer de discussao reutiliza o controlador adaptativo com contexto da comunidade
quando conhecido. Conserva cursor, token de ordem e todas as respostas do post
inicial; somente depois dele selection=featured passa a escolher um unico video
por entrada. O catalogo seguinte nao e expandido em discussoes completas.

Enquanto a dobra esta sendo resolvida, o post inicial pode tocar normalmente;
a continuacao espera sem consultar catalogo legado. Ausencia de permissao/ativacao
preserva o caminho anterior. Esgotamento de uma fonte autoritativa nao autoriza
fallback. Entregas que duplicam videos ja percorridos fecham observacao neutra,
sem criar retencao, exposicao qualificada ou desinteresse.

Retomada concilia os destaques externos, preservando a discussao aberta. Pageshow
nao remonta um viewer ainda aberto pelo ID do ultimo video, pois isso perderia o
percurso e poderia expandir indevidamente um post seguinte. Popstate e retorno
com viewer fechado continuam restaurando historico. Ao retornar do perfil para
um video fora do post original, o adaptador ja inicia em modo de destaques.

Sem mudanca visual, schema, endpoint ou ativacao. Os testes de navegador usam
React real com fronteiras de transporte controladas; testes HTTP/PostgreSQL do
ciclo permanecem separados. Nao representam uma medicao de conversao em producao.

## Temas explicitos e pergunta contextual (TASK-455/456)

Mistura aprovada em 21/12/2026: interessados permanecem; vagas novas alternam
temas escolhidos com a fila dentro de cada tema. Sem candidato elegivel nesses
temas, usar os demais. Reserva de lancamento continua limitada a uma vaga,
sem deslocar interessados ou inserir tema externo antes do esgotamento.

Na home autenticada, a rota resolve escolhas privadas da conta contra o
catalogo ativo a cada transicao. IDs/ordens de profissionais e slugs preferidos
nao sao aceitos do cliente. A superficie comunidade continua com filtro rigido.
O ranking existente escolhe o melhor video dentro do tema, sem comparar CTRs
brutas de contextos diferentes. Escolhas nao alteram a fila comercial global.

A politica da pergunta contextual usa numero de dobra explicito, posicoes em
conteudos e distancias tanto anteriores quanto posteriores. Planejar um slot
nao conta como exibi-lo nem altera preferencias. Limites aprovados: uma pergunta
por sessao, desde a terceira dobra e cinco conteudos de outras dicas/carrossel.
Visitantes usam themeCommunityIds opcional no transporte da home, validado contra
catalogo ativo no servidor; contas autenticadas ignoram esse campo e usam o banco.
O cliente le escolhas explicitas locais somente apos permissao de medicao, sem
gravar temas em metadados da fila. Selecionar temas nao concede essa permissao.
Montagem depende da arbitragem de dicas e registro da exibicao efetiva;
nao ativada por estes testes parciais.

## Numero persistido da dobra (TASK-455)

A revisao otimista nao representa uma dobra: encerramentos individuais tambem
a incrementam. Adicionamos `batch_number` anulavel ao estado do feed,
incrementado no mesmo update protegido pela revisao apenas quando uma nova
dobra nao vazia e gravada. Nao depende da quantidade de profissionais, nao
incrementa em resume/close e nao e aceito como progresso vindo do navegador.
Cada video recebe `batchNumber` no contrato publico, opcional no consumidor
para tolerar o backend anterior. Ausencia significa desconhecido, nao terceira
dobra; a pergunta contextual nao pode antecipar sua elegibilidade por inferencia.

Expansao compativel: migrar antes do backend e manter coluna no rollback.
Contadores anteriores ficam desconhecidos (null), inclusive gravacoes feitas
pelo backend antigo durante rollout; nao enviar batchNumber nesse caso. A
proxima dobra nao vazia inicia contagem em um. Novos estados vazios comecam em
zero; uma sessao antiga pode receber a pergunta mais tarde, nunca antes por
contagem inventada. A expansao inicial ja aplicada localmente nao foi editada:
uma segunda migracao remove default/not-null e invalida a contagem anterior.
Nao ha mudanca de permissao, fila comercial, retencao ou ativacao de flags.

## Aceite contextual aditivo (TASK-455)

O aceite da pergunta usa endpoint proprio que adiciona um unico tema. Nao
reutiliza o PUT de selecao completa: ler no navegador, mesclar e substituir
perderia escolhas feitas por outra aba. A mesclagem ocorre em transacao
serializavel com o retry existente, incluindo disputa pelo primeiro registro.
A acao e idempotente, usa exclusivamente a conta autenticada e valida o
catalogo ativo. Nao escreve em inscricoes de comunidades nem em consentimentos.

No cliente, o cache e isolado por conta e escritas sao serializadas. A guarda
de identidade tambem roda depois dos interceptadores assincronos de autenticacao,
imediatamente antes do dispatch. Respostas tardias ou incompletas nao confirmam
uma escolha nem sobrescrevem uma conta diferente; leituras antigas sao canceladas.

Contrato aditivo, sem migracao ou variavel nova. Publicar backend antes do
consumidor; backend antigo recusa o endpoint e o cliente deve manter a opcao
de tentar novamente, sem simular sucesso. Rollback preserva escolhas ja salvas
no formato existente. Integracao visual e arbitragem continuam pendentes.

## Pergunta contextual no consumidor da home

O card usa a dobra real da entrega e o tema do conteudo imediatamente anterior.
A cota e reclamada somente quando pelo menos metade do card esta na viewport,
com documento visivel e sem modal/dica concorrente. Planejamento e prefetch nao
consomem a cota. Session storage e memoria impedem repeticao no mesmo contexto;
sem session storage, nao exibimos a pergunta. Nenhum tema e gravado nessa cota.

Um registro de guards de navegacao permite que a home adaptativa adie dicas
automaticas ate a terceira dobra e respeite distancia de cinco conteudos do
carrossel e da pergunta. Guards sao removidos ao sair; superficies legadas nao
recebem esse gate. O card nao e modal nem exige resposta para seguir rolando.

Visitantes mesclam escolhas locais dentro de Web Lock quando suportado. A guarda
de identidade e repetida depois da espera pelo lock; contas usam o endpoint
aditivo. Aceite nao reinicia o funil: novas preferencias sao lidas na proxima
transicao. `Agora nao` e adiamento local, nao ocultacao definitiva do tema.
UI usa fundacao visual existente e previa aprovada; Builder nao estava acessivel.

Sem nova migracao, dependencia ou env. Backend aditivo deve preceder o consumidor;
rollback do frontend preserva preferencias. Flags e permissoes existentes nao
sao ativadas. Testes de browser usam hook e card reais com fronteiras de API
controladas; nao comprovam desempenho de conversao nem o fluxo integral de midia.

## Guarda da confirmacao inicial

A modal inicial usa a mesma guarda tardia de transporte das escolhas aditivas.
O contexto de conta/rota/sessao e conferido antes de salvar e imediatamente
antes do dispatch, depois dos interceptadores assincronos. Leituras sao abortadas
na limpeza; retornos de outro contexto nao alteram estado ou navegacao. Escritas
ja enviadas nao sao tratadas como revertidas: podem concluir na conta original.
Esta protecao precede a montagem publica da modal; nao altera contrato de API,
layout, permissao de privacidade ou persistencia de temas de visitantes.

## Montagem inicial e preferencias sem medicao

A home aguarda a resolucao da identidade e das preferencias antes de iniciar
o feed. Uma escolha explicita nao autoriza medicao: o caminho sem medicao usa
POST de leitura com temas no corpo, nunca na URL. Para contas autenticadas,
o servidor ignora temas enviados pelo cliente e le as escolhas da propria conta.
Preferencias do visitante nao sao importadas ao entrar em uma conta.

O fallback alterna comunidades escolhidas, preserva ranking interno e mantem
os demais posts depois delas, antes de paginar. Nao muda busca, seguindo nem
comunidade especifica. A rota nao emite exposicoes, nao segue comunidades e
nao altera a fila. A excecao de admin view-as permite somente esse POST exato
de leitura, mantendo escritas e medicao bloqueadas.

Backend deve preceder frontend. 404/405 permite fallback antigo; outras falhas
continuam erros. Rollback preserva preferencias. Sem migracao, dependencia,
env ou ativacao de flags. Validacao integral da release continua separada.

## Temas ocultados da conta

Ocultacao usa registros privados por conta/tema, separados da selecao inicial.
Ocultar nao apaga interesses declarados; enquanto ativa, a ocultacao prevalece
na home, inclusive ao retomar uma dobra ja emitida. Restaurar volta a permitir
o tema e pode ser feito mesmo quando a comunidade nao esta mais disponivel.
Nao altera contatos, resultados, exposicoes, inscricoes nem a fila comercial.

O filtro vale antes da paginacao do fallback e antes da selecao adaptativa;
um profissional pode continuar por outros temas. Navegar diretamente a uma
comunidade continua permitido. Leituras ou registros invalidos nao viram lista
vazia silenciosamente. IDs/dados das escolhas nao entram em telemetria.

API aditiva autenticada, no-store, sem schema novo. Consumidor anterior nao
aplica este filtro: montar os controles somente depois do backend e dos
consumidores correspondentes. Interface, estado de visitantes e pergunta
contextual ainda precisam consumir esta preferencia. Sem ativacao produtiva.

## Consumo autenticado de temas ocultados no frontend

TASK-458 adiciona cache privado por conta, validacao Zod de leitura/ack e
serializacao de ocultar/restaurar entre superficies. Nao ha sucesso otimista:
falha ou resposta divergente nao alteram a escolha. Uma leitura atrasada e
cancelada antes de aplicar uma escrita confirmada; troca de conta invalida
operacoes enfileiradas e a guarda roda tambem apos autenticacao assincrona.

A pergunta contextual autenticada aguarda a lista, nao considera temas
ocultados e deixa de aparecer se a escolha mudar depois de planejada/exibida.
Falha da API suprime a pergunta, nao o feed. Nao se inventa lista vazia para
contornar servidor anterior. Visitantes nao consultam preferencias de contas.
Controles visuais e persistencia de ocultacoes de visitantes seguem pendentes.
Sem alteracao do layout aprovado, coleta, permissao ou flags de producao.

## Ocultacao de profissionais sem medicao

TASK-459 aplica a mesma escolha explicita autenticada ao feed em destaque da
home e das comunidades sem depender do gate de coleta. O filtro retira posts
do autor ocultado e respostas dele antes da elegibilidade, ranking, contagem e
paginacao. Outros respondentes continuam disponiveis, sem mutar o catalogo.
Busca deliberada, seguindo e detalhes acessados diretamente nao sao bloqueados.

Avatares de outras respostas tambem excluem os profissionais ocultados, tanto
no fallback quanto na entrega adaptativa. A exclusao acontece antes de limitar
a tres avatares, para nao desperdiçar vagas de outros profissionais.
Sem schema novo, medicao, alteracao do ledger ou ativacao produtiva.

## Ocultacoes explicitas do visitante

TASK-460 conserva IDs de temas/profissionais no armazenamento local do visitante,
com limite de 500 por lista e fallback em memoria quando o navegador impede
persistencia. Atualizacoes releem a lista sob Web Lock e verificam identidade
antes da gravacao; login nao importa escolhas para a conta.

As exclusoes seguem no corpo POST opcional, nunca em query string. Autenticado,
o servidor ignora os campos do visitante e consulta suas preferencias reais.
Home exclui temas e profissionais; comunidade direta exclui apenas profissionais.
A pergunta contextual tambem respeita temas recusados pelo visitante.

Esta escolha nao concede permissao de medicao e nao cria evento, exposicao ou
resultado. Backend precede frontend no rollout; controles permanecem pendentes.
Sem migracao, dependencia, flag nova, push ou deploy.
## Complemento TASK-461: preferencias durante a navegacao

As listas explicitas confirmadas passam a projetar o historico de exibicao ja
carregado, inclusive os avatares auxiliares. A mesma entrega alimenta feed e
reels. Respostas em voo recebem o mesmo filtro antes de serem exibidas.
O filtro nao muda a ordem relativa, escolhe outro video, fecha observacoes,
registra passagem, concede exposicao ou movimenta a fila comercial.

O servidor permanece autoritativo na retomada e no avanco; membros ocultados
nao exigem uma passagem sintetica para liberar a proxima consulta. Restaurar
uma preferencia reabre a possibilidade de consultar uma entrega antes esgotada.
Temas ocultados so restringem a home, nao a comunidade acessada diretamente.
Busca e seguindo mantem seus contratos explicitos.

Preferencias de visitante usam assinatura do armazenamento local via
useSyncExternalStore, sem identificar ou medir o visitante. Listas da conta
usam caches separados por usuario. Nenhuma escolha local e importada no login.
Os menus visuais e a pagina de preferencias ainda nao sao declarados concluidos.

## Complemento TASK-462: paginacao da comunidade

A consulta tradicional dedicada a uma comunidade aplica profissionais
ocultados antes de ordenar, selecionar destaque e paginar. A contagem usa
o mesmo conjunto filtrado. Avatares auxiliares excluem esses profissionais
antes do limite de exibicao. Busca e ordenacoes nao personalizadas preservam
o contrato anterior; a ocultacao de tema nao bloqueia a comunidade direta.

Visitantes enviam apenas IDs de profissionais no corpo de um POST aditivo
com resposta private/no-store. A conta usa suas preferencias persistidas,
ignorando escolhas do visitante. O cliente valida identidade antes do envio
e apos a resposta; 404/405 permite fallback durante rollout. Nao se cria
identidade de medicao, observacao ou resultado para consultar preferencias.

Sem migracao, dependencia ou variavel nova. Publicar backend antes do frontend,
somente apos os gates de release. Nao houve push ou deploy nesta etapa.

## Complemento TASK-463: acoes explicitas nos menus

Os menus de post e resposta recebem as duas acoes aprovadas, independentemente
da existencia de legendas. A persistencia precede a confirmacao; falhas mantem
o menu aberto. Um desfazer reverte apenas aquela escolha, com a mesma verificacao
de identidade da acao original. Nao e possivel ocultar o proprio profissional.

Visitantes usam o armazenamento explicito existente; contas usam mutations
serializadas por proprietario, incluindo verificacao do token durante o envio.
Nenhuma acao cria eventos de comportamento ou altera permissao de medicao.
Tema ocultado afeta recomendacoes da home, nao acesso direto a comunidade.

Layout reutiliza ReplyMenuSurface, tipografia/tokens compilados e icones Lucide.
Fonte visual: previa aprovada em out/content-preferences-preview/index.html;
Builder nao esta disponivel nesta sessao. Validacao mobile-first com Chrome.

## Complemento TASK-464: substituir temas sem redefinir onboarding

PUT /content-preferences/theme-selection e aditivo e recebe apenas communityIds.
Lista vazia persiste o formato skip existente, representando escolha concluida,
sem confundir a operacao de edicao com Pular (que continua nao destrutiva).
Somente comunidades ativas sao aceitas; a identidade vem da autenticacao.
Nenhuma edicao segue comunidades, muda exclusoes ou consente medicao.

A substituicao usa transacao serializavel, como o interesse contextual. No
cliente ambas usam o mesmo scope de mutation por conta, validam a identidade
antes/depois do transporte e aceitam apenas confirmacao exata do servidor.
Visitantes usam o mesmo Web Lock das adicoes e armazenamento separado.
Nao ha fallback de sucesso para endpoint ausente; publicar backend antes do
futuro consumidor. Sem migration, env nova, ativacao ou publicacao.
A pagina completa de preferencias, sua navegacao e historico nao fazem parte
desta entrega parcial. Sem migracao, env ou dependencia nova.

## Complemento TASK-465: pagina de preferencias explicitas

A rota /app/perfil/preferencias-de-conteudo reusa PrivateTemplate (visitante
permitido), AppPageHeader, tokens Manrope e blocos brancos aprovados. A edicao
reusa CommunityThemesController/RHF/Zod com lista rolavel e admite lista vazia,
sem seguir comunidade ou redirecionar para ela durante manutencao de escolhas.
Menus e perfil apontam para a rota real, sem links de previa em produto.

Contas usam caches por proprietario e mutations existentes. Visitantes usam
armazenamento separado, evento local e notificacao de outras abas. Trocar
identidade desmonta o editor; confirmacoes atrasadas nao salvam na nova conta.
O dialogo permanece montado ao fechar para devolver foco pela fundacao Modal;
reabrir cria um formulario novo com a selecao atual.

Nomes de profissionais usam a consulta publica ja existente, em grupos de dez,
sem inventar nomes ou disparar centenas de consultas ao abrir a pagina.
Perfil/comunidade indisponivel recebe rotulo generico e continua restauravel.
Erro de leitura de preferencias nao e apresentado como lista vazia.

Historico aprendido e sua limpeza continuam fora desta etapa: nenhum botao
sem efeito ou sucesso simulado foi adicionado. Essa parte depende de reset
real e preservacao das estatisticas, antes da conclusao do conjunto aprovado.
Builder indisponivel; referencia local aprovada e browser mobile-first usados.

Acesso anonimo liberado somente para a rota exata de preferencias no proxy;
editar perfil e descendentes arbitrarios continuam privados. Smoke HTTP real
local confirmou 200 para preferencias e 307 para essas rotas protegidas.

## Complemento TASK-466: reinicio do estado aprendido

POST /api/public/analytics/distribution-exposure/reset-learning recebe corpo
vazio para conta autenticada ou visitor_id/session_id para visitante com sessao
preexistente. Credencial presente e nao resolvida e erro, nunca fallback anonimo.
Nao cria identidade, nao renova consentimento e nao exige aceitar medicao para
limpar aprendizado. A rota continua disponivel com distribuicao desligada.

O aprendizado pessoal atualmente consumido pelo algoritmo reside nos estados
do funil. Em transacao serializavel com repeticao limitada, eles sao esvaziados
e expirados, e suas entregas removidas. IDs expirados permanecem temporariamente
como tombstones para rejeitar start/advance antigos. Novo funil com novo ID
comeca sem o interesse anterior. Todos os contextos/ativacoes da conta e seus
aliases comprovados sao abrangidos; conta diferente e visitante nao vinculado
ficam intactos. Esta operacao nao altera a fila global.

Exposicoes, acoes, contatos e preferencias explicitas nao sao apagados. O
descarte dos eventos apos 90 dias permanece dependente de consolidacao duravel.
Este contrato reinicia o funil atual, nao afirma apagar telemetria individual.
Qualquer futuro modelo pessoal derivado precisa participar deste reset antes
de ser ativado. A interface deve aguardar ACK real, renovar seus IDs de funil,
invalidar caches e descartar respostas antigas; conexao visual em etapa seguinte.

## Complemento TASK-467: entrega desabilitada nao e falha transitoria

O contrato disabled pode representar um estado expirado pelo reset ou a
distribuicao desligada. Em ambos os casos o cliente descarta os snapshots
atuais/de retomada e o historico de renderizacao compartilhado entre feed e
reels, usando fallback sem inventar observacoes ou solicitar avancos automaticos.
Unavailable, pending e conflict mantem a politica existente. A invalidacao
nao apaga preferencias nem contatos e nao reinicia a fila global.

A apresentacao HTTP preserva disabled em vez de convertê-lo em unavailable.
Frontend novo reconhece tambem HTTP 204 (flags desligadas); clientes antigos
continuam recusando o status desconhecido sem aceitar entrega. A transicao e
aditiva, sem alterar schema, consentimento ou eventos de contato.

## Complemento TASK-468: limpeza confirmada e geracao local

O bloco aprovado de historico usa o contrato real de reset. Confirmacao local
somente apos HTTP 200 accepted=true e identidade ainda igual a capturada.
Timeout, credencial/titular trocado e falha nao produzem sucesso; cliques
concorrentes sao bloqueados. Visitante usa IDs existentes e nao cria sessao
nem permissao para limpar. Sem prova local, o botao informa indisponibilidade.

Uma geracao opaca por conta/visitante invalida IDs do funil e historico de
retomada de reels. Ela nao e identidade de analytics e nao altera contatos,
consentimento, escolhas explicitas ou a fila global. Storage events/foco
sincronizam abas; armazenamento bloqueado usa memoria apenas no documento,
sem prometer persistencia entre dispositivos. Estado remoto expirado resulta
em fallback e descarta o ID local para uma proxima montagem, sem loop de retry.

Historico de navegacao preserva campos do Next e rejeita retomada de geracao
anterior; um link explicito para conteudo continua sendo navegacao valida.
Os testes de interface usam os componentes reais com fronteira API controlada;
o contrato servidor/banco real foi validado separadamente na TASK-466.

## Complemento TASK-469: snapshots diarios revisaveis

Tabela aditiva por ativacao/dia UTC conserva grupos de profissional, video e
contexto em payload versionado, sem identidade de visitante. Dias vazios tambem
sao registrados. O repositorio nao e invocado por job ou startup. Cada captura
substitui atomicamente a anterior sob RepeatableRead e lock NO KEY UPDATE da
ativacao (compativel com referencias FK de novas exposicoes); conflito
concorrente falha fechado para retry explicito, sem somar snapshots sobrepostos.

Denominador usa a uniao de exposicao qualificada e acoes, nao soma denominadores
independentes. Contato exige resultado canonico confirmado. Acoes tardias entram
no dia da exposicao na proxima captura; captured_at delimita a observacao. Tempo
efetivo, duracao, tempo unico assistido e soma das fracoes em partes por milhao
ficam separados. Medicao incompleta nao vira retencao zero. Limite de 10000 grupos
por dia e validacao de inteiros seguros impedem gravar resumos truncados.

Snapshots nao sao anonimizacao garantida nem autorizacao de exclusao. Antes de
descartar eventos, ainda e obrigatorio integrar leitores historicos, impedir
sobreposicao com dados brutos, fechar/reconciliar atribuicoes tardias e preservar
os marcadores pessoais cuja expiracao nao foi aprovada. Nao ha scheduler, cleanup,
nova env ou alteracao da fila. Migration aplicada apenas no PostgreSQL isolado.
Deploy exige migration aditiva antes de usar o repositorio; rollback ignora a
tabela sem apagar dados. Crescimento limitado por dia/contexto/video deve ser
observado antes de automatizar a captura.

## Complemento TASK-470: cobertura historica explicita

Leitor interno consulta apenas snapshots, em intervalos UTC limitados a 31 dias.
Nao une a fonte bruta com os resumos: isso evita dupla contagem enquanto ambos
existem. Um dia ausente retorna incomplete sem metricas parciais; um snapshot
vazio confirma zero. Dias anteriores a ativacao nao exigem eventos inexistentes.
O consumidor recebe coverage/capturedAt e provisional=true, inclusive quando
todos os dias pedidos estao cobertos. Completo significa cobertura, nao selagem.

Payload versionado passa por schema, validacao dos denominadores compartilhada
com o leitor atual, detecao de grupos repetidos e soma com limite de inteiros
seguros. Contexto e profissional permanecem isolados; baseline exclui todos os
videos candidatos. Tempo bruto e percentual ficam separados. A leitura nao
altera filas, contatos, preferencias ou consentimento, nem liga limpeza/ranking.
Aplicacao em runtime e eliminacao de dados exigem etapa posterior de fechamento.
Sem migration adicional, dependencia ou env; rollback apenas deixa de consumir
o leitor, sem apagar os resumos.

## Complemento TASK-471: memoria minima e fronteira de limpeza

Marcadores vistos/pulados ficam separados dos eventos detalhados por ativacao,
visitante e identidade atual da midia. Visto exige exposicao qualificada; pulado
exige fechamento validado com reproducao medida positiva inferior a dois segundos.
Sem medicao nao ha pulo. Visto prevalece na leitura quando ambos existem. Nao ha
TTL novo, backfill ou descarte; estes marcadores nao escondem itens do catalogo.

Limpeza grava uma fronteira por titular/alias antes de apagar os marcadores.
Eventos emitidos antes dessa fronteira nao podem recriar memoria nem vincular
um novo estado de feed. Contatos, preferencias explicitas e medidas permanecem.
Ao associar visitante a conta, a fronteira da conta acompanha o alias: observacoes
anteriores sao removidas, posteriores permanecem. Aliases e memoria vinculados
usam FK com cascata na exclusao da conta; memoria tambem pertence a ativacao.

Gravacoes de exposicao, estado, fechamento, claim e reset coordenam locks
transacionais de titular em ordem estavel (conta antes de visitante). Hashes
servem apenas para serializar locks, nunca para comparar identidade. Reset passa
a ReadCommitted, substituindo o isolamento da TASK-466: verificacoes apos esperar
o lock precisam enxergar claims recem-confirmados. Leitura pessoal permanece
RepeatableRead e exige consentimento/identidade valida; visitante ja associado
nao le memoria da conta. Repeticao de heartbeat nao duplica registros.

Tres migrations aditivas aplicadas no banco isolado, sem alterar migrations ja
executadas. Deploy exige aplica-las antes do backend; nenhum job/flag e ativado.
Rollback de codigo preserva tabelas e eventos; uma versao anterior nao oferece
a nova garantia de fronteira, portanto nao ativar consumidores antes da validacao
integrada. Volume cresce por visitante/video, nao por heartbeat, e precisa ser
monitorado antes de ativacao ampla. Sem novas envs ou dependencias.

185 testes PostgreSQL passaram sem skips, incluindo regressao de contatos,
retencao, feed e corrida reset/claim. A integracao da memoria na reordenacao
entre visitas e o fechamento para retencao de 90 dias continuam separados.

## Complemento TASK-472: memoria muda ordem, nao elegibilidade

Compositor real associa candidatos validados a memoria pela identidade atual
da midia, e nao so pelo post. Consulta em blocos limitados preserva portfolios
inteiros. A selecao percorre ineditos, pulados e vistos; dentro de cada faixa
preserva as regras de continuidade, contexto e fila. A reserva de lancamento
continua unica na dobra inteira, nao uma por faixa. Cada profissional continua
ocupando no maximo uma vaga por dobra. Nenhum marcador remove catalogo.

Exclusoes da rolagem corrente continuam separadas e impedem reapresentar a mesma
entrega. Assim um video visto em visita anterior pode aparecer depois dos novos,
mas um video ja entregue neste fluxo nao retorna para completar a dobra.
Recusa de medicao nao consulta memoria; recusa posterior na leitura de contatos
tambem neutraliza os marcadores antes da selecao. Falha da consulta nao inventa
historico vazio. Reset limpa a prioridade pessoal sem alterar a fila global.

O factory usado pelo endpoint real passa a fornecer a memoria. Rotas/flags de
ativacao e retorno do WhatsApp nao mudam. Recarregar ainda usa o ciclo existente;
a transicao especifica de reload sera integrada separadamente. Sem schema, env
ou layout novo. Rollback deixa de consultar memoria, mantendo dados intactos.

## Complemento TASK-491: tema aprendido com ampliacao limitada

Usuario aprovou ate uma vaga nova por dobra da home para tema aprendido, sem
deslocar continuacoes ou incluir temas ocultados. Factory real injeta o leitor
apenas na home/reels-home; contexto de comunidade permanece fechado. Cliente
nao envia temas inferidos. Escolhas explicitas e comunidades seguidas nao mudam.

Primeira versao usa retencao positiva nos limiares aprovados, nao passagem de
5 segundos, clique no perfil ou contato com o profissional. Consolida a ultima
evidencia positiva por visitante/comunidade/ativacao na mesma transacao do
heartbeat. Temas mais recentemente observados sao tentados primeiro; nao existe
pontuacao clinica, diagnostico nem exportacao publicitaria. O resumo nao guarda
videos, acoes ou trajetos individuais e sobrevive ao descarte dos eventos brutos.
Nao ha backfill automatico de evidencias antigas neste deploy.

Consolidado respeita lock/fronteira de reset; associacao comprovada visitante-conta
transfere titularidade e descarta evidencia anterior ao reset da conta. Reset
remove o resumo, preservando resultados globais e escolhas explicitas. Leitura
exige consentimento atual, conta ativa e comunidades ativas. Nao ha fingerprint.
Leitor tambem aplica a fronteira compartilhada de reset: backend anterior pode
reiniciar o aprendizado sem conhecer a tabela nova, sem ressuscitar o resumo.

Vaga aprendida compartilha as cinco posicoes e a reserva unica de lancamento;
nao altera a precedencia ineditos/pulados/vistos. O teto limita a prioridade
extra, nao proibe o fallback normal quando faltam videos dos temas escolhidos.

Migration aditiva 20261222183000_distribution_theme_memory deve preceder o
backend. Nenhuma nova env, dependencia ou tela. Flags existentes permanecem
desligadas. Rollback de codigo preserva a tabela; nao executar rollback destrutivo
do banco. Resumo pessoal fica ate reinicio do aprendizado/exclusao da conta ou
comunidade, separado da janela de 90 dias dos eventos detalhados.

### TASK-492 - Estados expirados de navegacao

Limpeza conserva o registro opaco do estado, sua titularidade e expiracao.
Apaga somente membros derivados e entregas, atomicamente. Nao remove posts,
respostas, videos, exposicoes, contatos ou resumos consolidados. Preservar o ID
impede que um retry antigo recrie o mesmo fluxo depois do prazo.

Selecao limitada a 500 estados por rodada (maximo interno 1000), com bloqueio
de linhas SKIP LOCKED para multiplos workers. Tombstones vazios nao voltam a
consumir o lote. Expiracao nao e prorrogada. Sem migration ou dependencia nova.

Scheduler existente executa a limpeza apos a verificacao de consolidacao,
inclusive quando nao ha dia pronto, somente com os dois gates de retencao e
resultados ativos. Revalida os gates antes da limpeza. Ambos continuam
desligados em producao. Rollback de codigo conserva os tombstones.

### TASK-493 - Interesse em outra entrega

Ao decidir a proxima dobra, o backend pode aproveitar retencao positiva ou
visita ao perfil em outra entrega mais recente do mesmo profissional e titular.
Revalida consentimento, ativacao, identidade do video e catalogo atual. Consulta
ate vinte evidencias positivas recentes por membro (no maximo cinco membros).
Ausencia de evidencia valida nao cria interesse; nenhuma acao e atribuida ao
video original. A consulta usa os mesmos limiares aprovados de retencao.

Somente recibos emitidos depois do recibo atual participam. Assim a mesma visita
externa nao sustenta indefinidamente novas dobras. O criterio e conservador para
recibos simultaneos ou anteriores: eles nao renovam o interesse. Nao altera
contatos, fila global, oportunidades, ocultacoes ou segunda chance. A retirada
do video ja visto da tela continua separada da continuidade do profissional.

Sem schema, env ou UI nova. Os gates produtivos existentes continuam desligados.

### TASK-494 - Acompanhamento de baixa conversao

Operacao interna somente leitura, sem integrar o diagnostico ao ranking ou a
mensagens. Janela de 30 dias limitada pela ativacao, 100 oportunidades qualificadas
comparaveis, cinco resultados esperados e resultado estritamente menor que metade.
Referencia agrega outros profissionais no mesmo contexto de superficie/comunidade,
excluindo todos os videos do profissional avaliado; exige 100 oportunidades na
referencia. Contextos sem amostra nao contam para satisfazer o minimo comparavel.

Usa resultados canonicos confirmados e deduplicados, nao tentativas de contato.
Oportunidades incluem exposicoes qualificadas ou convertidas. Resultados globais
na janela protegem contra alerta quando a conversao ocorreu sem atribuicao ao
video; usa o maior total, sem somar duas vezes. Usuarios excluidos nao participam.
Snapshot RepeatableRead e barreira de disponibilidade do historico impedem ler
brutos ja arquivados como zeros. Retorno contem somente agregados, sem visitantes.

Nao ha ajuste por posicao ou UTM nesta primeira versao; nao representa qualidade
clinica nem estimativa garantida. Operador consulta um profissional por vez.
Sem schema, endpoint publico, layout, scheduler, mensagem ou ativacao nova.

### TASK-495 - Passagens confiaveis e pulos rapidos

Diagnostico aprovado: 30 dias, 100 passagens mensuraveis e 30 visitantes distintos,
taxa de pulos antes de dois segundos pelo menos duas vezes a referencia contextual.
Referencia exclui o proprio profissional e exige os mesmos minimos; referencia
zero e insuficiente para uma comparacao relativa, nao motivo para alerta.
Compara somente superficie/comunidade; nao afirma ajuste por posicao ou campanha.

Campos opcionais closed_at/playback_reliable no recibo existente, sem backfill.
Encerramento validado por titular, consentimento, catalogo e barreiras de retencao.
Heartbeat continua cumulativo; replay nao multiplica passagens. Falha ou fechamento
legado nao pode ser promovido a confiavel por retry. Medicao desconhecida, incompleta
ou zero nao participa. Video curto concluido nao e classificado como pulo.

Browser sinaliza confiabilidade somente com reproducao medida, player pronto e
sem erro ou interrupcao apos iniciar a medicao. E telemetria do cliente, nao prova
antifraude; o servidor ainda exige evidencia valida. Nova propriedade opcional no
finish; cliente tenta contrato anterior uma vez apenas em HTTP 400, revalidando
permissao. Nao cria eventos sem consentimento nem bloqueia reproducao.

Consulta RepeatableRead somente de agregados, vinculos comprovados unem aliases
de visitante e conta sem fingerprint. Minimos usam apenas contextos comparaveis.
Nao muda ranking, fila, ocultacoes, conteudo, notificacoes ou quarentena. Operacao
manual interna, sem nova UI ou endpoint de leitura publico. Flags atuais off.
Migration expansiva antes do backend; clientes antigos seguem fechando recibos,
mas sem contribuir para este diagnostico. Rollback conserva colunas opcionais.

### TASK-496 - Inicializacao operacional explicita

Inventario interno percorre profissionais verificados por keyset e reutiliza
elegibilidade dos catalogos de apresentacao, original e resposta, incluindo
paginas sem candidatos. Sem idade, volume de publicacao ou votos como vantagem.
Consulta e padrao; CLI compilado exige apply, confirmacao global-v1 e quantidade
positiva esperada para a primeira gravacao. Gates locais devem estar desligados.
Nao existe endpoint publico, inicializacao no boot ou mudanca automatica de flags.
Marco existente torna retries inofensivos, preservando sorteio e timestamp.
Transacao existente serializa concorrentes. Identificador alternativo e apenas
parametro interno para isolamento de testes; CLI permanece fixo em global-v1.
Contagem nao detecta troca de identidades com igual total, nem flags em outras
instancias. Operador verifica ambiente completo; entregas revalidam elegibilidade.
Sequencia e rollback documentados em VIDEO-DISTRIBUTION-RELEASE.md.

## TASK-497 - Ensaio com conteudo publico

Pedido explicito autoriza amostra publica real em banco local dedicado, nunca
dump privado nem conexao de escrita a producao. Importador usa GET limitado por
host/rota, projeta campos publicos e omite contatos/credenciais. Servidor local
inicia o app sem schedulers e remove variaveis herdadas; somente gateway fechado
mantem acesso remoto GET para reproducao. Videos permanecem no CDN (consumo
tecnico possivel), sem baixar arquivos de midia para o workspace.

Consentimento, selecao, modal e registro do clique usam os fluxos reais locais.
Destino de contato e substituido por pagina local. A excecao de URL exige
development, flag opt-in e origem/caminho loopback exatos; builds production
continuam rejeitando-a mesmo com flag ligada. Defaults nao exigem deploy.

O ensaio encontrou que emptied inicial de HLS encerrava o coletor antes da
reproducao. Esse primeiro preparo agora somente suspende a coleta; emptied
apos inicio continua encerrando a exposicao anterior. Teste de regressao e
smoke com HLS real confirmam oportunidade qualificada e resultado local.
Nao representa validacao estatistica da conversao nem garantia de WhatsApp enviado.
# Abertura publica independente dos prompts (26/12/2026)

Resolver preferencias salvas libera o feed publico inclusive quando a resposta e
unselected. A escolha opcional de temas e a permissao de cookies nao sao gates
de leitura do conteudo. A arbitragem de dicas permanece bloqueada enquanto a
modal de temas estiver pendente; a medicao continua exigindo consentimento.

## Acesso autenticado no ensaio local

O launcher isolado oferece entrada explicita numa conta paciente de teste fixa,
sem representar um profissional real. Emite JWT local de oito horas e registra
user_token com o dispositivo do navegador, mantendo o middleware real. O host
loopback e a origem do POST sao obrigatorios. A rota nao faz parte das aplicacoes
publicadas. Somente preferencias podem ser editadas; demais mutacoes continuam
bloqueadas. Consentimento nao e concedido pela entrada de teste.
