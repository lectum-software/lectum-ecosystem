# ADR-0753 - Separar cobertura por indicacao de pagamentos reais

Status: decisoes de seguranca aceitas; integracao validada localmente, rollout pendente.
Task: TASK-390.

## Contexto

O programa concede teste inicial ao indicado e meses de acesso ao indicador.
O fluxo Stripe existente verifica pagamentos canonicos positivos e possui coleta
manual duravel, com idempotencia e fencing de cancelamento. Reutilizar uma fatura
zerada como pagamento confirmado criaria receita ficticia e recompensas em cadeia.

## Decisoes

- Revisao editorial de 17/12/2026: regras publicas e modal do checkout usam o
  mesmo componente. Prazo de qualificacao descrito como 60 dias apos os 30 dias
  gratis, exigindo pagamento confirmado (nao apenas retorno). Beneficio em
  assinatura renovavel cobre ciclo mensal, nao promete exatamente 30 dias nem
  meses de calendario fixos; a cobertura apos cancelamento mantem seus 30 dias.
  Texto preserva beneficios/vinculos anteriores e nao modifica a implementacao.

- Novos codigos personalizados mantem o prefixo de nome e quatro caracteres de
  sufixo, mas o primeiro caractere do sufixo deve ser numerico (2-9). Os demais
  continuam aleatorios no alfabeto sem caracteres ambiguos. Codigos ja emitidos
  continuam validos e nao sao rotacionados; a verificacao de unicidade permanece.

- Em 2026-12-17, avisos de cortesia e plano gratuito passam a explicar em vermelho
  a necessidade de assinatura paga do Plano Profissional. Classificacao local serve
  apenas ao texto, com beneficios vigentes e origem administrativa ja existentes;
  servidor permanece responsavel por elegibilidade e bloqueio. A retirada de
  "mensal" da mensagem nao amplia as regras financeiras do programa.

- Na revisao de publicacao de 2026-12-16, o schema de aceite passa a ser
  importavel diretamente e o preflight aceita dependencias de leitura para testes.
  Isso elimina execucao dinamica de trechos de fonte sem alterar as dependencias
  usadas em producao, a validacao de elegibilidade ou qualquer operacao financeira.
- Lancamento somente Stripe, incluindo contratos Stripe preexistentes elegiveis
  como indicadores. Decisao confirmada pelo usuario em 2026-12-15: Mercado Pago
  nao e mais utilizado e fica fora do escopo. Nao exigir nova assinatura para
  indicar, nem conceder novo teste inicial a quem ja teve assinatura paga.
- Emissao de codigo usa contrato e preco originais, sem depender da oferta atual.
  Consulta canonica ocorre antes da transacao; lock de perfil/assinatura, revisao
  esperada e validade de 30 segundos recusam evidencias desatualizadas. Codigo
  permanente nao e apagado quando a elegibilidade termina. Este controle nao
  substitui nova verificacao no resgate nem a reconciliacao do consumo de creditos.
- A elegibilidade e a qualificacao sao funcoes puras, sem acesso ao gateway,
  avaliadas a partir de dados persistidos e evidencias canonicas no servidor.
- A consulta a identidade deve fixar conta/modo; segredo de teste nunca entra no
  codigo, frontend, logs, task ou Git. O ambiente local usa banco proprio loopback.
- Grant e consumo de creditos exigem registros dedicados e unicidade no banco.
  A verificacao booleana creditAlreadyGranted nao substitui transacao/constraint.
- Eventos atrasados usam instante efetivo do primeiro pagamento, nao o horario
  do worker. Janela de qualificacao: apos 30 dias e ate 90 dias do inicio do teste.
- Mes coberto nao e pagamento em dinheiro, nao gera recompensa por si mesmo,
  nao compoe receita financeira e nao pode chegar a coleta como saldo devido.
- Nao modificar hasPaidCurrentPeriod para aceitar zeros. Acesso promocional
  requer evidencia propria separada, compartilhada por backend, frontend e Admin.
- Cancelar renovacao nao significa estornar nem apagar creditos. O consumo futuro
  continua sem reabilitar a renovacao paga. Codigo deixa de aceitar novas adesoes.
- Chave/flag ausente nao altera checkout atual. A ativacao futura precisa preservar
  beneficios ja concedidos mesmo se novas adesoes forem pausadas.

## Pendencias antes de ativacao

### Cobertura de fatura sem pagamento

O consumo interno reserva o credito sob lock antes de alterar a Stripe. Apenas
contratos com coleta manual suspensa e fatura integral sem pagamento podem ser
cobertos. A fatura recebe referencia da aplicacao, e finalizacao/anulacao usam
chaves idempotentes. Confirmacao canonica de status void, escopo, periodo, marca
e amount_paid zero precede a aplicacao local. Nao criar recibo nem marcar paid.

A Stripe cria um InvoicePayment padrao ao finalizar, mesmo sem auto_advance.
Aceitar somente esse registro aberto, sem valor pago, com PaymentIntent ainda
nao tentado: sem charge, erro, proxima acao, captura ou recebimento. Qualquer
pagamento extra, processamento, autenticacao ou divergencia bloqueia o consumo.
Status void pode conservar amount_remaining original; saldo numerico isolado
nao comprova nem invalida anulacao. Teste real confirmou esses comportamentos.

Recuperacao apos anulacao permite registrar a aplicacao mesmo se o contrato foi
cancelado depois. Aplicacao historica nao amplia acesso; aplicacao vigente
preserva cancelamento. Sync considera cobertura aplicada separadamente da prova
de pagamento. Integracao do consumidor automatico ainda pendente.

Migration aditiva 20261215025834_professional_referrals aplicada apenas em banco
local exclusivo. Credito unico por indicacao/recibo; aplicacao unica por credito,
periodo da assinatura e fatura com escopo de conta/modo. CHECK exige valor zero.
Grant serializa registro; reserva serializa titular e assinatura. Coletor consulta
cobertura sob o mesmo lock da assinatura ao reservar/adquirir/renovar lease.
Cobertura recusa qualquer operacao de coleta preexistente, mesmo falha; nao apaga
historico para tentar novamente. Reserva nao concede acesso nem altera gateway.

Pendentes: corrida E2E com coletor, reconciliacao canonica e eventos fora de ordem;
representacao de ciclos gratuitos no gateway; registro profissional manual/API;
consumo em contratos Stripe preexistentes; outbox; E2E sandbox e rollback.
Nao ha endpoint ou job financeiro de indicacoes ativo nesta etapa. Hashes de
identidade deverao ser produzidos no servidor com HMAC e chave separada, nunca
com hash simples de CPF/CRP nem valores enviados pelo cliente.

Atualizacao 2026-12-15: consumidor conectado ao coletor antes da reserva financeira,
com bloqueio de nova cobranca quando existe credito elegivel e recuperacao de
reservas antes de listar faturas abertas. Recuperacao continua com flag de novas
indicacoes desligada, mas depende do coletor Stripe habilitado. Filtragem de
credito exige gateway/conta/modo. Smoke Stripe + PostgreSQL confirmou consumo,
replay e historico Admin zero; credito inicial e fixture, nao concessao E2E.
Isso substitui a pendencia de consumidor conectado, nao as demais pendencias
acima nem a exigencia de validar contratos preexistentes e concorrencia.

Concessao automatica conectada ao commit da ultima pagina do ledger, na mesma
transacao e somente com flag habilitada. Exige completude/revisao/cobertura e
recibo observado no scan; falha reverte ambos. Historico de outro contrato do
indicado impede grant automatico ate auditoria multi-contrato. Scans concluidos
com flag desligada nao ganham backfill implicito. Ainda exige E2E de pagamento,
revisao dos bloqueios e integracao de checkout/notificacoes antes da ativacao.

Avisos earned/used usam notification_delivery existente como fila transacional,
sem nova tabela. ID deterministico impede duplicacao e notification interna e
gravada na mesma transacao do beneficio. Worker tem flag independente, escopo
conta/modo e claim atomico queued -> sending. Envio SMTP ambiguo fica para revisao,
sem retry cego; isso privilegia nao duplicar e nao promete entrega exactly-once.
Ausencia de SMTP nao bloqueia credito. Pendentes gatilhos registered/reminder e
teste de entrega autorizado, alem da recuperacao administrativa de falhas.

Ordem futura de deploy: migration antes do backend que consulta as novas tabelas.

Rollback nao pode apagar credito, reiniciar testes gratis ou cobrar ciclos cobertos.
Enquanto essas propriedades nao tiverem evidencia, nao publicar/ativar o programa.
## Admissao e identidade (2026-12-15)

O registro interno posterior ao SetupIntent confirmado nao cria assinatura remota,
trial nem tentativa financeira. Ele vincula atomicamente codigo, aceite, identidade
e notificacao em pending_validation. A operacao precisa manter lease, titular,
cliente, metodo, conta e modo correspondentes; comprovacoes vem exclusivamente do
adaptador Stripe. O consumidor publico ainda nao esta conectado.

Identidades usam HMAC-SHA256 com BILLING_REFERRAL_IDENTITY_KEY independente, estavel,
de 32 bytes hex. CPF normalizado e CRP numericamente canonico recebem dominios
distintos. Nenhum identificador original entra em notificacoes. A representacao
original do CRP nao muda. Rotacao requer migracao coordenada; chave ausente falha
fechada somente na admissao. Perfis excluidos nao restauram elegibilidade.

## Integracao publica e lembrete (2026-12-15)

Consentimento duravel em professional_referral_checkout antecede confirmacao do
cartao. Contrato HTTP novo e aditivo; backend antigo nao deve aceitar indicacao
como checkout comum. Ativacao usa estado activating com datas persistidas e
evidencia de aprovacao por identidade, recuperando a mesma assinatura remota.
Pendencia concede capacidade limitada de completar cadastro, nao entitlement.

Lembrete usa sourceId na metadata existente, sem migracao. Eventos antigos sem
origem verificavel nao autorizam lembrete. Gerador consulta Stripe e envio repete
consulta imediatamente antes do claim; falha remota deixa queued, cancelamento
ou escopo divergente descarta. Nao existe transacao distribuida SMTP/Stripe:
cancelamento simultaneo posterior a consulta ainda pode cruzar com envio, mas
nunca autoriza cobranca. Valor e data vem do contrato, nao de texto fixo.

Dashboard e exclusivo do titular autenticado. Nenhum CPF/CRP/hash/email/cartao
do indicado e projetado. Periodos expostos pertencem ao beneficio do indicador.
Geracao de convite e POST, serializada e revalidada por prova canonica. GET nao
cria codigo nem modifica contrato. Links so aparecem com rollout habilitado ou
historico proprio, preservando consulta apos desligamento da captacao.

Usuario aprovou pagina de regras e confirmou quatro emails autorizados. Nao
ativar producao antes dos gates financeiros e revisao das novas telas.

## Complemento: painel e historico do assinante

O painel privado calcula contadores globais no banco, em snapshot RepeatableRead,
independentemente da pagina de 20 itens. Filtros sao aplicados antes da paginacao;
beneficio concedido prevalece sobre prazo vencido. Reprovacao e expiracao aparecem
somente como encerramento, sem revelar motivo ou dados profissionais ao indicador.
Datas expostas sao registro, conquista e uso do proprio beneficio. Sem prova de
aplicacao, a interface nao promete uma data futura exata.

O historico de assinatura combina recibos reais e aplicacoes de indicacao
confirmadas, restritas ao titular, contrato, conta e modo Stripe. Cobertura usa
valor zero e status processado, sem payment_id e sem documento fiscal: nao e
receita, pagamento confirmado nem fundamento para emitir nota. A leitura nao
depende da flag de novas adesoes, preservando direitos ja registrados.

# Adendo: leitura independente do historico (2026-12-15)

O filtro do painel nao exige revalidar uma assinatura na Stripe. O parametro
opcional history_only=true preserva a autenticacao, o papel profissional, a
resolucao do titular e o escopo conta/modo, mas retorna apenas o historico local.
O contrato anterior segue inalterado sem esse parametro. Overview e acoes de
emissao/qualificacao mantem suas validacoes financeiras existentes.

O frontend separa as chaves de consulta de overview e historico, ambas por user
id. Erros/carregamento da lista nao desmontam o painel; nao exibir linhas de um
filtro anterior como se pertencessem ao novo. Cache curto de 15s e primeira
pagina sem fetch duplicado. Validado no browser com resposta retida e API real
(93 ms para historico local). Nenhum cache de elegibilidade adicionado ao backend.

# Adendo: formato personalizado e compatibilidade (2026-12-15)

Novas emissoes usam primeiro nome profissional normalizado (ate seis letras)
e quatro caracteres criptograficamente aleatorios, sem 0/1/I/O no sufixo.
Nomes vazios ou sem letras latinas usam LECTUM. Nao usar sobrenome, CPF ou
email no codigo. A emissao mantem validacao de elegibilidade e locks existentes;
um advisory lock por prefixo serializa candidatos, com ate 20 tentativas e
constraint unique como ultima protecao. Codigos emitidos permanecem imutaveis.

Migration 20261215173000 amplia constraints de codigo/checkout, preservando
todos os dados. Publicacao exige aplicar migration e leitores compativeis
antes de habilitar emissoes do novo formato; nao reverter leitores para versoes
exclusivamente hexadecimais apos emitir codigos personalizados. Nenhuma mudanca
de contrato Stripe ou concessao financeira acompanha esta alteracao.

Excecao operacional autorizada: codigo de QA substituido apenas no banco local
isolado, com ausencia de registros e checkouts conferida sob locks. Nao adicionar
rotacao automatica nem estender esta excecao aos codigos em producao.

# Adendo: evidencia de primeira mensalidade (2026-12-15)

Smoke com Test Clock confirmou coleta, recibo canonico e recompensa unica apos
reprocessamento. O cadastro inicial usa fixture e nao valida a admissao HTTP.
O relogio simulado fica restrito ao processo do teste e e restaurado antes da
coleta. Recursos temporarios sao removidos mesmo em falha.

A aplicacao de creditos nao consumidos apos cancelamento continua pendente.
O mecanismo existente cobre invoices e preserva periodos ja aplicados; isso
nao satisfaz concessao tardia e extensao consecutiva sem renovacao. Manter o
programa sem publicacao ate implementar e validar esse caminho separadamente.

# Adendo: consumo sem renovacao apos cancelamento (2026-12-15)

Este consumo nao resolve retorno do indicado em outro contrato. O vinculo e a
qualificacao atuais exigem o contrato original e rejeitam outros contratos do
titular. Preservar essa protecao ate existir auditoria canonica multi-contrato;
nao trocar subscription_id do registro nem reiniciar trial_started_at para
contornar a restricao. O retorno dentro de 90 dias continua gate de publicacao.

Implementado caminho separado para Stripe terminal canceled. Nao usar uma fatura
artificial nem reativar o contrato: gravar aplicacao de valor zero sem invoice.
O scheduler existente processa ate 25 contratos por passagem com cursor e consome
um ciclo devido por contrato. Novas adesoes desligadas nao abandonam creditos.

Evidencia canonica recente deve coincidir com cliente, titular, preco e escopo
persistidos. A transacao serializable com retry compartilha lock de titular com
consumo por invoice e bloqueia o contrato. Operacoes pendentes ou outro contrato
ativo bloqueiam consumo para conciliacao, sem descartar o credito.

Inicio e o maior entre fim vigente, ultimo beneficio aplicado, periodo pago
comprovado e granted_at (data canonica do pagamento). Fim e inicio mais 30 dias.
Nao antecipar consumo de periodo futuro; execucao atrasada registra historico
sem conceder 30 dias extras desde a execucao. O historico duravel evita reiniciar
um ciclo quando sync limpa uma vigencia expirada. Status/politica ficam cancelados.

Integracao PostgreSQL confirmou concorrencia, sequencia e credito tardio. Smoke
com cancelamento real Stripe confirmou ausencia de nova fatura/cobranca e replay
seguro. Credito inicial desse smoke e fixture explicitamente identificada; os
gates E2E restantes e a publicacao continuam separados desta evidencia.

# Adendo: entrega SMTP incerta (2026-12-15)

Envio das notificacoes de indicacao limita os timeouts de conexao, greeting e
socket a 30 segundos. SMTP nao fornece idempotencia: perda da confirmacao depois
de DATA pode significar mensagem entregue. Manter failed com motivo
email_delivery_unknown_review_required; nunca recolocar automaticamente na fila.
Envio abandonado por mais de cinco minutos recebe a mesma classificacao.

Teste de integracao usa PostgreSQL isolado e Nodemailer com receptor TCP local
de injecao de falhas, sem encaminhar mensagens. Comprova claim concorrente unico,
perda de ACK apos DATA, envio abandonado, repeticao sem reenvio e isolamento de
conta. Nao comprova entrega externa nem substitui reconciliacao operacional com
o provedor antes de decidir qualquer reenvio manual.

# Adendo: retorno em outro contrato (2026-12-15)

Substitui a restricao provisoria de retorno acima. Nao alterar subscription_id,
codigo ou datas do registro original. O novo contrato usa checkout pago normal;
nao permite nova selecao de indicacao nem segundo trial.

A recompensa depende do primeiro recibo canonico positivo dentro da janela
original e de auditorias completas de todos os contratos do indicado. Contrato
original deve estar cancelado. Escopo/provider/titular divergentes, contratos de
outra origem, auditoria incompleta e revisao operacional impedem concessao.
Auditorias completas antigas recebem nova revisao; pendentes/ativas nao reiniciam.

Lock de perfil precede reconciliacao e registro para serializar callbacks de
contratos distintos com checkout. Concessao continua unica por registro e aviso
idempotente. Repeticao apos recompensa nao revoga credito por estorno posterior.

Testes PostgreSQL e Stripe sandbox passaram, incluindo retorno pago sem trial e
replay. A admissao inicial do smoke financeiro permanece fixture declarada; nao
substitui validacao HTTP de consentimento/aprovacao nem autoriza publicacao.

# Adendo: admissao por HTTP autenticado (2026-12-15)

Smoke separado agora usa o servidor Express e rotas reais de checkout, emissao,
aceite e aprovacao administrativa. Apenas contas/sessoes sao fixtures; registro
de indicacao e criado pelo checkout depois do SetupIntent canonico. Indicador
possui pagamento real no sandbox, sem prova financeira fabricada.

Confirmados isolamento de sessao, recusa de aceite falso, pendencia sem contrato
remoto, aprovacao manual e ativacao unica de 30 dias sem cobrar o indicado. Replay
preserva datas. Checkout comum pode responder processing; teste acompanha sua
conclusao com tentativas limitadas e nunca trata processing como pagamento.

Oferta temporaria somente e criada quando ausente no banco isolado; nao substitui
oferta existente. Recursos locais e clientes Stripe sao removidos ao terminar.
Nao constitui teste de signup, provedor CFP externo ou autorizacao de deploy.

## Revisao do gate integral (2026-12-15)

A persistencia transacional de avisos foi separada em notice-outbox.ts. Repositorios
financeiros dependem somente dessa escrita, nunca do worker SMTP ou da leitura
de lembretes. Isso elimina o ciclo conciliação -> recompensa -> envio -> conciliação
sem alterar os IDs idempotentes, a transacao de concessao ou o conteudo das mensagens.

Pausa de novas adesoes usa BILLING_REFERRAL_CHECKOUT_ENABLED=false, mantendo
BILLING_REFERRALS_ENABLED para processamento dos beneficios existentes. Pausa
tambem retém ativacoes pendentes; o operador deve acompanhar esse backlog. Depois
de ativar o programa, rollback para binario anterior sem protecoes de cobertura
nao e seguro. Preservar dados/chave e preferir correcao progressiva.

Chave produtiva configurada pelo usuario; segredo e runtime nao inspecionados.
Roteiro de migrations, flags, smoke e rollback registrado na TASK-390.

## Apresentacao recolhivel no checkout (2026-12-16)

### Consulta de disponibilidade (2026-12-16)

O disclosure inclui orientacao e feedback do codigo abaixo do campo. Endpoint
autenticado POST /billing/referrals/code/check, limitado por IP, recebe somente
codigo e devolve available, sem nome, identificadores ou evidencia financeira.
Consulta codigo normalizado, titular ativo diferente do destinatario e contrato
Stripe elegivel no modo/conta configurados, reutilizando a politica canonica.
Nao grava selecao, cadastro, cartao ou pagamento. A verificacao transacional do
destinatario continua obrigatoria no registro; verde nao e concessao do beneficio.

Debounce de 500 ms e AbortController impedem respostas antigas de validar outro
codigo. Falha do provider/rede e indisponibilidade do endpoint durante rollout
produzem estado neutro com retry, nunca verde nem falso negativo. Consulta nao
e gate novo do pagamento; backend antigo continua compativel durante rollout.
Aceite com codigo passa ao texto curto solicitado, mantendo link em Modal. Sem
codigo, autorizacao mensal anterior permanece. Nenhuma alteracao financeira.

### Aceite final unico (2026-12-16)

Por solicitacao do usuario, o bloco recolhivel contem somente o campo de codigo.
O checkout passa a exigir um unico checkbox apos o PaymentElement, inicialmente
desmarcado tanto com quanto sem indicacao. O texto abrange a autorizacao mensal
e, quando ha codigo, as condicoes da indicacao. Alterar o codigo limpa o aceite.
Troca de cartao e autenticacao de pagamento ja iniciado nao ganham novo aceite.
Esta e uma validacao de interface; o contrato de consentimento da indicacao
enviado ao backend permanece o mesmo. Nao se cria registro de aceite de compra
comum no backend nem se altera a cobranca.

As regras abrem no Modal existente, com Escape, foco e retorno ao link, sem
navegacao/aba nova nem desmontagem do PaymentElement. O link nao marca o checkbox.
A pagina publica e a janela usam ReferralRulesContent, sem duplicar o texto.
Testes de schema real e UI isolada abrangem aceite obrigatorio, modal e preservacao;
nao representam uma cobranca real nem teste autenticado ponta a ponta.

O codigo e o aceite permanecem no mesmo formulario React Hook Form do pagamento,
mas em um bloco independente acima dos dados do cartao. O disclosure nativo
details/summary inicia recolhido e preserva os campos montados ao fechar.
Erros no codigo abrem o bloco; recolher nao remove codigo nem concede aceite.
O cabecalho do cartao e composto pelo checkout via cardHeader, preservando o
formulario compartilhado de troca de cartao. Sem alteracao de API, precos,
cobranca ou flags. Referencia visual: captura enviada pelo usuario em 16/12.

## Credito tardio com plano gratuito restaurado (2026-12-15)

A assinatura gratuita restaurada apos cancelamento nao representa cobertura
profissional conflitante. A alocacao de credito no contrato cancelado exclui o
slug gratuito nessa verificacao, mas conserva o bloqueio por outros contratos
profissionais ou operacoes financeiras pendentes. Nao reativa o contrato remoto,
nao cria cobranca e nao remove o plano gratuito. A leitura existente prioriza
a cobertura profissional enquanto o beneficio estiver vigente.

Regressao em PostgreSQL isolado falhou antes e passou depois da correcao,
incluindo restauracao pelo fluxo existente, concorrencia e leitura da assinatura.

## Cartao antes da identidade do indicado (2026-12-17)

O checkout nao exige CPF/CRP antes de confirmar o SetupIntent. A selecao duravel
do codigo e o aceite ja existentes preservam o vinculo enquanto o indicado
conclui o cadastro. Depois da leitura canonica de setup e cartao de credito,
o backend fixa o payment method e retorna pending_validation se faltar um dos
documentos. Nao cria registro com hashes vazios, assinatura remota, fatura,
cobranca, credito ou inicio de trial nessa etapa.

O worker existente retoma a mesma operacao. Com os documentos preenchidos,
o repositorio original verifica identidade, unicidade e autoindicacao; a
ativacao continua exigindo aprovacao profissional e cadastro completo.
Erros de identidade preenchida ou de admissao nao sao convertidos em sucesso.
O caminho sem indicacao permanece separado e inalterado.

A capacidade de concluir endereco/validacao aceita tambem essa selecao
pre-identidade, mas exige operacao do titular no escopo Stripe configurado,
setup e cartao confirmados, termos atuais, contrato local inativo e ausencia
de registro anterior. Essa capacidade nao concede acesso ao Plano Profissional.

Sem migracao ou variavel nova. Publicar backend antes do frontend: o backend
antigo ainda recusaria a admissao sem documentos. Regressao local cobre servico
com provider isolado, consultas em PostgreSQL e formulario real em 390/1280px.
Esses testes nao equivalem a uma transacao real no Stripe.
## Continuidade do cadastro apos SetupIntent (2026-12-17)

O frontend encaminha automaticamente um checkout em processing/pending_validation
apos consultar a capacidade referral_registration_pending atual. Endereco incompleto
leva ao endereco de faturamento; endereco completo leva a validacao profissional.
Se os beneficios ja estiverem ativos, retoma a conclusao normal. O hook compartilhado
cobre confirmacao, recarga e retorno bancario, sem classificar a operacao financeira
como complete nem antecipar trial. Falhas mantem verificacao repetivel com a mesma
operacao. Nao ha alteracao de schema, cobranca ou regras de elegibilidade.

## Encerramento anterior a ativacao (2026-12-17)

Um SetupIntent confirmado sem assinatura remota nao pode usar o cancelamento
normal de assinatura. O endpoint autenticado POST checkout/:id/cancel encerra
apenas a tentativa do titular, no escopo Stripe configurado, em processing com
referral_pending_validation, aceite duravel, setup/cartao confirmados e contrato
local inativo sem periodo. Nega referencias de assinatura, fatura ou pagamento,
lease vigente e registro de indicacao que ja saiu de pending_validation.

O lock de perfil seguido do lock da operacao segue a ordem da ativacao. No mesmo
commit transacional invalida o lease, termina a operacao como failed com motivo
de cancelamento, cancela o contrato local e eventual registro pre-trial. Repetir
o pedido retorna sucesso sem novos efeitos. Workers antigos nao podem retomar
uma operacao terminal. O SetupIntent ja confirmado, aceite e hashes existentes
permanecem; nao ha chamada remota, cobranca, estorno, exclusao ou reset de elegibilidade.

Minha assinatura mostra esta pendencia mesmo sem beneficios profissionais.
O checkout retoma automaticamente usando resposta atual, sem depender do SDK.
O admin inclui operacoes abertas na capacidade de exclusao e o cliente mapeia
apenas o codigo conhecido de conflito para mensagem segura, nunca texto bruto.
Nao ha migracao/configuracao nova. Publicacao backend antes dos consumidores;
capacidade opcional protege rollout com backend antigo. Validacao usa banco local
real e fronteiras de API isoladas somente no harness visual.

### 18/12/2026 - Tipografia do endereco de faturamento

O formulario de faturamento reutiliza o escopo `lectum-profile-fields` do perfil.
Assim, valores preenchidos seguem o tamanho dos seletores em repouso, sem alterar
o tamanho minimo de foco no celular ou desabilitar zoom. A mudanca e apenas visual,
sem novos estilos globais, regras financeiras, payloads ou validacoes.

### 18/12/2026 - Resolvedor unico de continuidade

Substitui o atalho endereco -> CFP descrito acima. Checkout, retomada de indicacao,
salvamento de endereco e confirmacao de registro usam a rota de conclusao como
resolvedor. Ela consulta sessao e billing atuais e escolhe endereco -> WhatsApp ->
registro -> configurar perfil, sem exigir beneficios ativos quando o servidor
confirma `referral_registration_pending`. Esta capacidade nao concede entitlement,
nao aceita identidade enviada pelo cliente e nao altera cobrancas ou elegibilidade.

Etapas completas sao reaproveitadas; cadastro concluido segue direto ao perfil.
Upgrade ja identificado conserva sua tela de beneficios quando a assinatura esta
ativa. Manutencao fiscal continua retornando a Minha assinatura. Falhas de consulta
mantem tentativa segura, sem escolher planos por ausencia de resposta. O worker
existente continua responsavel pela ativacao de trials pendentes; navegar ao perfil
nao antecipa trial nem pagamento. Sem schema/configuracao nova, rollback de frontend.

O PrivateTemplate consulta billing para psicologos autenticados, incluindo quem
ainda nao tem beneficios ativos. A primeira resposta atual e obrigatoria antes
de renderizar telas comuns; cache anterior nao comprova ausencia de pendencias.
Endereco, WhatsApp e registro bloqueiam navegacao e direcionam a primeira etapa
faltante. Perfil incompleto nao bloqueia. Gestao de assinatura/conta e retorno
bancario permanecem acessiveis. Falha na consulta mostra tentativa novamente,
sem liberar telas comuns por falta de dados. Pacientes e visitantes nao consultam
este contrato. Atualizacoes em segundo plano nao desmontam formularios validos.
