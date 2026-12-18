# TASK-390 - Programa de indicacoes profissionais

Status: implementacao local em validacao final; configuracao e rollout produtivo pendentes. Sem publicacao nesta etapa.

## Estado atual (2026-12-15)

### Revisao das regras publicas (2026-12-17)

- [x] Revisados portugues e clareza dos oito topicos para indicador e indicado;
  pagina publica e modal do checkout compartilham o mesmo conteudo.
- [x] Descricoes das regras e do painel usam text-foreground, preservando avisos
  de bloqueio em vermelho e contraste no tema escuro.
- [x] Texto esclarece assinatura paga/em dia/com renovacao ativa, primeiro pagamento
  confirmado ate 60 dias apos o trial (90 dias desde o inicio), creditos em ciclos
  consecutivos sem sobreposicao e preservacao de beneficios apos cancelamento.
- [x] Cinco testes de checkout/regras e browser 390/1280: oito secoes, cor principal
  nos paragrafos, sem overflow. Nenhuma regra financeira ou dado foi alterado.

### Navegacao e formato de novos codigos (2026-12-17)

- Link inicial das regras rola ate o titulo na propria tela, transfere o foco e
  respeita movimento reduzido, sem adicionar entrada ao historico.
- Seta Voltar usa navigateBackWithFallback para retornar a ultima tela do app;
  abertura direta sem historico interno leva a /app/perfil.
- Geracao exige digito 2-9 imediatamente depois do prefixo do nome; os outros
  tres caracteres continuam alfanumericos. Codigos existentes preservados.
- Testes de formato: 600 geracoes, prefixos normalizados e legado aceito.
  Dashboard real com fixtures: rolagem, foco, historico e retorno em 390/1280,
  planos cortesia/gratuito/pago. Sem publicacao ou alteracao no banco.

### Sugestoes dos campos de cadastro e perfil (2026-12-17)

- [x] Complemento apos a publicacao 0.1.922: perfil profissional e pessoal usam
  text-sm nos controles nativos em repouso, inclusive valores preenchidos,
  seletores, telefone, data e campos de formacao. Somente font-size foi alterado;
  textos, cores, pesos, espacamentos, mascaras e dados permanecem iguais.
- [x] A protecao mobile de 16px continua durante o foco. Fora do perfil, a regra
  anterior permanece integralmente. Testes em Chrome 390/1280 verificam tamanho
  computado e foco; o zoom automatico do Safari real ainda requer teste no iPhone.

- Input compartilhado e TextareaController alinham placeholders ao seletor de
  Cidade/Estado: text-sm, font-semibold e text-subtle. Aplica-se tambem a CEP,
  telefone e documentos que reutilizam Input, sem alterar valores ou mascaras.
- Preservada fonte minima de 16px no controle para evitar zoom ao focar no celular.
- 25 testes de controllers aprovados, incluindo comparacao de estilos computados
  de placeholders e seletor em 390/1280 e regressao da protecao de foco.
- Alteracao local, sem publicacao.

### Avisos de plano no painel (2026-12-17)

- [x] Checkout: status vazio de disponibilidade nao reserva mais 48px abaixo do codigo; slot de erro do campo preservado. Sucesso informa "Codigo disponivel para 30 dias gratis." sem mudar consulta ou concessao do beneficio.

- [x] Removida, a pedido do usuario, a observacao abaixo do preco: "Valor para novas assinaturas. O valor final e confirmado na etapa de pagamento." Valor, periodicidade, oferta e estados de indisponibilidade preservados; teste do componente real atualizado.

- [x] Cortesia e plano gratuito usam os textos aprovados sobre assinatura paga do Plano Profissional, em vermelho (token danger).
- [x] Elegibilidade continua exclusiva do servidor; nenhum bloqueio, contrato ou cobranca foi alterado.
- [x] Perfil desconhecido e outras restricoes preservam a mensagem generica; assinatura profissional vigente tem prioridade sobre registro gratuito.
- [x] Testes de classificacao e browser isolado com componente real em 390/1280: cortesia, gratuito e elegivel; sem overflow e sem controles de convite nos estados bloqueados.
- Referencia visual: captura e previa aprovadas em conversa; Builder indisponivel nesta sessao. Ajuste local, sem publicacao.

### Preparacao da publicacao 0.1.916 (2026-12-16)

- [x] Publicacao autorizada pelo usuario apos aprovacao da previa e textos finais.
- [x] Atualizacao editorial remota incorporada sem alterar seu comportamento.
- [x] Cores de disponibilidade usam tokens success/danger do tema.
- [x] Testes importam schema e servico reais, sem executar fonte extraida dinamicamente.
- [x] Smoke anterior ao deploy: API health/ready 200; backend 0.1.910 e frontend/admin 0.1.909.
- [ ] Confirmar PR revisado, merge e versoes publicadas antes de encerrar o rollout.

### Disponibilidade do codigo e aceite curto (2026-12-16)

- [x] Botao com codigo de indicacao usa "Cadastrar cartao"; compra sem codigo preserva "Confirmar assinatura".
- [x] Orientacao para inserir o codigo usada como unico label associado ao campo, sem titulo repetido.
- [x] Retorno positivo reduzido a "Codigo disponivel."; validacao e regras preservadas.
- [x] Orientacao acima do campo e retorno verde/vermelho abaixo, anunciado por aria-live.
- [x] Consulta autenticada e limitada a 20 requisicoes/minuto/IP, somente leitura,
  normalizando o codigo e verificando titular elegivel e contrato Stripe no escopo atual.
- [x] Verde exige resposta positiva do servidor; erro de rede/provider exibe retry neutro.
- [x] Debounce de 500 ms, cancelamento e descarte de respostas de codigos anteriores.
- [x] Aceite com indicacao: primeira cobranca somente apos os 30 dias gratis, link no texto.
- [x] Compra sem codigo, cobrancas, concessao e validacao final do beneficio preservadas.
- [x] Browser isolado em 390/1280: positivo, negativo, retry, resposta atrasada e modal.

A disponibilidade se refere ao codigo/indicador; nao concede nem garante elegibilidade
do destinatario. O registro transacional existente continua validando identidade,
historico e demais regras. Endpoint aditivo POST /billing/referrals/code/check;
backend anterior retorna erro neutro na interface, sem bloquear o fluxo existente.
Nao houve consulta de pagamentos reais, cobranca ou publicacao nesta revisao.

Validacao: check completo frontend, 33 testes Stripe/checkout e builds frontend/backend
aprovados. Backend: Biome, dependencias runtime, types e suite com 1707 testes,
1639 aprovados, zero falhas e 68 skips condicionais. Suite executada com DATABASE_URL
local sem conexao e JWT exclusivo de teste; nenhum segredo produtivo usado.
Testes novos exercitam servico com dependencias de leitura isoladas e hook real
no browser com respostas controladas. Nao equivalem a E2E autenticado com Stripe.

### Ajuste visual solicitado em 2026-12-16 (local, sem publicacao)

Revisao posterior do usuario: aceite unico apos o cartao e regras sem sair do checkout.
- [x] Remover aceite e links do bloco de codigo; manter apenas o campo.
- [x] Checkbox final obrigatorio desmarcado, com texto condicional para indicacao.
- [x] Troca de codigo limpa o aceite; recolher/expandir nao o altera.
- [x] Regras em Modal, sem navegacao, sem aceitar implicitamente e sem remontar cartao.
- [x] Testes do schema e UI isolada mobile/desktop; sem cobranca real.

- [x] Codigo de indicacao em bloco separado acima de Dados do cartao.
- [x] Bloco recolhido inicialmente, expansivel pela seta/cabecalho e teclado.
- [x] Preservar codigo/aceite ao recolher e abrir ao detectar erro de validacao.
- [x] Checks e build do frontend aprovados; regressao de estrutura adicionada.
- [x] UI isolada validada com Playwright em 390px/1280px: seta, teclado,
  preservacao de codigo/aceite, abertura em erro, submit sem codigo e cartao sem remontagem.

Evidencia local: `.tmp/referral-disclosure-preview/`. Harness em
`frontend/scripts/referral-disclosure-preview.mjs`, com formulario/CSS reais e
dependencias de pagamento/controladores simuladas exclusivamente no teste.
Nao representa teste de cobranca Stripe nem validacao autenticada ponta a ponta.
Sem alteracao de backend, flags, precos ou publicacao. Builder indisponivel;
referencia visual usada: captura mobile enviada pelo usuario em 16/12.


- Revisao independente do PR #231 encontrou bloqueio de credito tardio quando
  o plano gratuito ja havia sido restaurado. Correcao local exclui somente o
  slug gratuito da busca por outro contrato conflitante, preservando os bloqueios
  de contrato profissional e operacao financeira pendente. Regressao reproduzida
  antes da correcao; quatro integracoes PostgreSQL passaram depois, sem skips.
  Teste usa restauracao gratuita real, aplicacoes concorrentes e leitura de
  assinatura atual para confirmar precedencia da cobertura profissional.
  Sem migration nova, push ou deploy nesta correcao.

As secoes abaixo sao historico incremental; pendencias antigas substituidas por
evidencias posteriores nao devem ser interpretadas como o estado atual.

- Retorno pago apos cancelamento implementado e validado em PostgreSQL e Stripe
  sandbox, sem novo trial e com recompensa unica apos auditoria multi-contrato.
- Admissao HTTP autenticada passou com cartao Stripe de teste: checkout comum
  pago do indicador, emissao de codigo, recusa de aceite falso, recusa de acesso
  cruzado, aceite persistido, aprovacao administrativa e trial unico de 30 dias.
  Sem assinatura remota enquanto pendente; indicado sem cobranca; replay conserva
  datas e codigo. Contas/sessoes sao fixtures temporarias, nao teste de signup.
- Script: backend/scripts/referral-http-sandbox.ts. Nenhum registro de indicacao
  foi semeado nesse smoke. Clientes Stripe, oferta local criada e dados temporarios
  removidos no finally. Log local referral-http-smoke.log. Types backend passaram.
- Check completo backend: 1640 aprovados, zero falhas, 64 skips; build aprovado.
  Checks finais frontend/Admin passaram. No Admin foi necessario somente aplicar
  formatacao em scripts/financial-history.test.mjs antes de repetir com sucesso.
  Aprovacoes visuais anteriores valem. Builds finais frontend e Admin aprovados.
  Admin compilado em copia isolada, preservando a previa ativa: o build no diretorio
  original encontrou source maps do servidor dev; nenhum controle foi enfraquecido.
- Usuario confirmou BILLING_REFERRAL_IDENTITY_KEY configurada no Environment
  produtivo em 2026-12-15, apos geracao local em arquivo ignorado pelo Git.
  Confirmacao humana; valor e carregamento pelo runtime nao inspecionados.
  Nao registrar o valor neste documento nem rotacionar a chave.
- Usuario confirmou Save no Environment do Backend com BILLING_REFERRALS_ENABLED,
  BILLING_REFERRAL_CHECKOUT_ENABLED e BILLING_REFERRAL_NOTICES_ENABLED em false,
  mantendo BILLING_REFERRAL_IDENTITY_KEY existente. Confirmacao de configuracao,
  nao de carregamento pelo runtime; nenhum deploy/restart solicitado nesta etapa.
- Usuario confirmou autodeploys de homologacao/preview desligados no Dokploy e
  Vercel. Usuario executou backup manual no Postgres produtivo: log mostrado
  confirma geracao e upload S3 concluidos em 2026-12-16 00:16:06 UTC
  (2026-12-15 21:16:06 America/Sao_Paulo). Agendamento permanece Inactive.
  Evidencia confirma execucao/upload, nao restauracao testada do arquivo.
- Rodada final pnpm check completa aprovada, incluindo frontend, backend,
  Admin e Video. Backend: 1640 aprovados, zero falhas, 64 skips. Build backend
  final aprovado apos separacao do outbox transacional. Logs locais:
  out/referral-sandbox/release-root-check-final.log e release-backend-build.log.
- Usuario executou, pelo terminal do Dokploy, novo pg_dump custom do banco
  produtivo (115 MB; dump de 7802987 bytes) e restauracao em container PostgreSQL
  isolado, sem rede, sem portas publicadas e sem volume de producao. Screenshot
  confirma RESTAURACAO DE TESTE CONCLUIDA SEM ERROS. Teste com single-transaction,
  no-owner e no-acl: comprova restauracao de estrutura/dados, nao roles/ACLs nem
  o arquivo distinto anteriormente enviado ao R2. Script remove o container de teste.
- Usuario baixou o dump testado para pasta privada em LOCALAPPDATA/Lectum/Backups,
  fora do repositorio e do servidor. Script confirmou hash em memoria e no arquivo:
  SHA256 0b6e7e0ae57250be98a16ea5d12eca32f64813c79ab44a213af0498671820668.
  Evidencias fornecidas por screenshots, sem inspecao do conteudo pelo agente.
  Chave SSH temporaria restrita a leitura do dump foi revogada (saida confirmada);
  usuario confirmou remocao da regra temporaria de firewall apos a transferencia.
- Credencial do destino R2 foi exposta em screenshot durante a localizacao do
  backup. Usuario orientado a substituir no Dokploy e revogar a antiga no provedor.
  Rotacao ainda nao confirmada; nunca registrar ou reutilizar o segredo exposto.
- Usuario adiou explicitamente a substituicao R2 por indisponibilidade de contato
  com a responsavel. Prosseguir com preparacao local nao resolve essa pendencia
  nem autoriza alteracoes produtivas ou reutilizacao da credencial exposta.
- Revisao local das quatro migrations: criacao de tabelas de indicacoes e
  ampliacao de constraints dessas tabelas, sem exclusao de dados existentes.
  Aplicar migrations antes do novo backend: consultas de configuracao acessam
  as tabelas novas mesmo com flags desligadas. Nenhuma migration produtiva executada.
- Verificacao focada adicional: 17 testes passaram, zero falhas/skips, cobrindo
  consentimento, elegibilidade, trial, entitlement, historico e template produtivo.
  Primeira tentativa falhou por ambiente local incompleto; repeticao com Node do
  projeto, URL local e segredos efemeros passou, sem alterar codigo ou producao.
- Pendente antes de publicar: finalizar revisao do lote, resolver credencial R2
  exposta, verificar carregamento da chave de identidade no runtime sem revelar
  valor, flags inicialmente desligadas, migrations e rollback. Backup local
  testado e copia fora do servidor confirmados; nao repetir essa pendencia antiga.
  Preparacao de commit local autorizada pelo usuario. Push, merge, deploy e
  ativacao continuam pendentes e nao fazem parte desta preparacao.

## Validacao de emails e admissao local - 2026-12-15

- Quatro emails de teste enviados exclusivamente ao destinatario autorizado pelo
  usuario, usando o template transactional e SMTP existente. Provedor aceitou os
  quatro; usuario confirmou recebimento e padrao visual. Assuntos e corpos
  identificaram os dados como ficticios. Nenhuma cobranca ou configuracao
  publicada foi alterada. Credenciais permanecem em arquivo local ignorado.
- Registro interno apos cartao exige evidencia canonica server-side, lease de
  checkout vigente, cliente/modo/conta/metodo correspondentes, aceite versionado
  e indicador elegivel. Ainda nao conectado a endpoint ou checkout publico.
- Adaptador interno registerStripeReferralCheckout consulta SetupIntent, confirma
  cartao de credito e le novamente a assinatura do indicador na Stripe. O navegador
  nao fornece essas provas. Persistencia da selecao/aceite no checkout e conexao
  desse consumidor ainda pendentes; nao anunciar checkout finalizado.
- CPF/CRP sao comparados por HMAC com chave propria; variantes de formatacao nao
  reiniciam identidade. CRP original e seus zeros permanecem intactos na exibicao.
  CPF repetido em outro perfil, inclusive excluido, bloqueia admissao automatica.
- Registro nasce pending_validation, sem inicio/fim de trial, sem assinatura
  remota e sem operacao de coleta. Vinculo e notificacao sao atomicos; replay
  conserva o registro, sem trocar codigo ou repetir aviso.
- ALERTA DE DEPLOY: BILLING_REFERRAL_IDENTITY_KEY, segredo backend-only de 32 bytes
  em hexadecimal, sera necessario antes de ativar admissao. Ausencia/invalidez
  bloqueia indicacao, nao o checkout comum. Nao reutilizar JWT/Stripe nem rotacionar
  sem migracao dos hashes. Nenhum valor foi criado/configurado em producao.
- Historico multicontrato e identidade alterada historicamente ainda exigem
  auditoria. Contrato anterior de provedor/cortesia bloqueia conservadoramente;
  isso nao representa suporte completo ao retorno. Integracao publica, inicio
  via validacao profissional e E2E completo permanecem pendentes.
- Check completo repetido apos o adaptador: 1692 testes, 1628 aprovados, zero
  falhas, 64 condicionais ignorados. Integracao de indicacoes habilitada no
  PostgreSQL isolado; prova de gateway nesses asserts permanece fixture explicita.
  Inclui quatro registros concorrentes, replay, aceite invalido, lease divergente,
  setup incompleto, conta/cartao divergentes, evidencia antiga, autoindicacao,
  CPF em perfil excluido e assinatura remota ja existente. Log:
  out/referral-sandbox/backend-referral-registration-final-check.log.
- Build final backend aprovado. Log:
  out/referral-sandbox/backend-referral-registration-final-build.log.
  Health/ready do servidor local existente responderam 200; isso nao comprova
  checkout integrado nem substitui reinicio e smoke da versao final. Sem commit
  de conclusao, push, deploy ou ativacao de flag publicada.

## Escopo aprovado

- Lancamento exclusivo Stripe, incluindo assinantes atuais elegiveis como
  indicadores, sem exigir nova contratacao. Mercado Pago fora do escopo, conforme
  confirmacao do usuario em 2026-12-15. Os 30 dias iniciais continuam exclusivos
  do indicado que nunca teve assinatura paga; nao reiniciar testes de clientes atuais.
- Indicador: assinante mensal com pagamento confirmado, adimplente e renovacao
  ativa. Cortesia, conta gratuita e periodo inicial gratuito nao podem indicar.
- Indicado: primeira assinatura paga, beneficio uma unica vez por pessoa; conta
  gratuita pode fazer upgrade. Impedir autoindicacao e reutilizacao por CPF/CRP.
- Codigo registrado somente ao concluir checkout com cartao; imutavel depois.
- Sem cobranca inicial. Trinta dias iniciam apos cadastro e validacao profissional
  via Infosimples ou aprovacao manual. Pendencia de compliance nao expira por tempo.
- Indicador ganha um mes somente com primeiro pagamento real confirmado apos o
  periodo gratuito, dentro de 90 dias do inicio desse periodo.
- Cancelamento durante o teste nao cobra e nao libera recompensa. Retorno dentro
  da janela preserva a indicacao, sem novo teste. Estorno excepcional nao revoga
  credito ja liberado; manter auditoria.
- Creditos acumulam sem limite. Consumo sequencial mensal, inclusive depois de
  cancelar a renovacao: nao guardar para eventual retorno nem reativar cobrancas.
- Codigo desativado para novas indicacoes ao cancelar; pendencias anteriores ficam.
- Credito tardio estende acesso vigente ou concede 30 dias desde o pagamento se
  acesso expirou, sem reativar renovacao paga.
- Perfil e Assinatura acessam tela dedicada. Previa aprovada em
  out/referral-preview/index.html, revisao emails-padrao-v19.
- Historico do assinante e Admin mostram R$ 0,00 e Coberto por indicacao com
  vinculo auditavel ao credito. Nao contabilizar receita, pagamento real ou atraso.
- Email e notificacao interna: registrada, liberada, utilizada. Email usa o
  template transactional existente. Lembrete ao indicado tres dias antes de cobrar.

## Criterios de aceite

- [x] Persistencia aditiva, unicidade por pessoa, resgate e consumo transacionais.
- [x] Codigo, elegibilidade e aceite conferidos no backend, sem confiar no cliente.
- [x] Checkout sem codigo preservado; codigo valido cadastra cartao sem cobrar.
- [ ] Validacao automatica/manual inicia periodo uma unica vez.
- [x] Confirmacao canonica de pagamento libera um unico credito; replay seguro.
- [x] Mes coberto nunca dispara coleta nem conta como primeiro pagamento real.
- [x] Cancelamento, retorno, expiracao e credito tardio testados.
- [x] UI aprovada integrada e verificada em mobile/desktop.
- [x] Historicos assinante/Admin e metricas distinguem cobertura de receita.
- [x] Notificacoes idempotentes, sem expor CPF, CRP ou dados de pagamento.
- [ ] Migracao local, checks/builds e E2E Stripe sandbox aprovados.
- [ ] Ativacao desabilitada por padrao, rollout/rollback revisados antes de publicar.

## Evidencias e limites

- Nucleo inicial de elegibilidade com cinco testes unitarios aprovados.
- PostgreSQL novo e exclusivo em 127.0.0.1:55439, banco lectum_referral_test.
  As 139 migrations existentes foram aplicadas com sucesso, sem tocar no cluster
  local anterior ou em ambientes publicados. Migration aditiva
  20261215025834_professional_referrals aplicada via pnpm db:migrate somente nesse banco.
- Persistencia interna de codigo, registro, credito e reserva de cobertura. Sem
  endpoint ou job que conceda/consuma beneficios em producao.
- Seis testes focados aprovados, incluindo PostgreSQL real: quatro grants
  concorrentes geram um credito; quatro reservas identicas consomem uma vez;
  replay depois de reembolso preserva credito; conta/fatura divergentes e periodos
  sobrepostos sao rejeitados. Recibo zero e cobertura com valor positivo sao
  rejeitados por constraints. Operacao de coleta preexistente bloqueia cobertura,
  inclusive quando falhou, ate reconciliacao.
- Coletor consulta cobertura sob lock da assinatura ao reservar, adquirir ou
  renovar lease. Testes com o repositorio real do coletor aprovados nas duas ordens:
  coleta anterior impede cobertura; cobertura anterior impede coleta e recuperacao
  de lease. Corrida E2E com gateway ainda pendente. Aplicacao fica reservada, sem
  alterar acesso ou Stripe. Grant recalcula hash canonico e rejeita divergencias.
- pnpm check backend aprovado: 1613 testes passaram, zero falhas, 64 condicionais
  ignorados. Integracao PostgreSQL de indicacoes habilitada nessa execucao. A
  primeira tentativa sem JWT_SECRET_KEY falhou em testes que importam ambiente;
  repeticao usou chave efemera local. Nenhuma credencial publicada foi utilizada.
- Build backend aprovado novamente depois dos reforcos e testes finais.
- Nao considerar o ledger local isoladamente suficiente para ativacao: o futuro
  consumidor precisa reconciliar prova canonica e ordem de eventos antes do grant.

Chave exclusiva de teste em arquivo local ignorado pelo Git. Consultas GET de
conta, precos e clientes aprovadas; objetos consultados em modo teste. Nenhuma
mutacao Stripe realizada. Isso nao comprova E2E, permissoes de escrita nem entrega
de webhook. Filas, email e validacao profissional locais ainda a preparar.

## Historico Admin: validacao local

- Historico projeta apenas coberturas aplicadas, com valor zero, periodo e
  referencias de credito/indicacao. Reservas e revisoes ficam fora; dono,
  assinatura, conta e modo precisam corresponder. Filtro referral_covered separado
  de paid, sem recibo ficticio, receita ou acao fiscal. UI compartilhada entre
  Cobrancas e Plano/pagamentos do psicologo no Admin.
- Check backend atualizado: 1615 passaram, zero falhas, 64 ignorados; integracao
  PostgreSQL habilitada. Check Admin aprovado, incluindo 26 testes de historico.
- Builds backend e Admin aprovados. Primeira tentativa backend sem DATABASE_URL
  interrompeu na configuracao Prisma; repeticao usou somente o banco local isolado.
- Componente real com fixtures locais verificado via Playwright em 390 e 1440 px:
  sem overflow e detalhes expansiveis funcionais. Evidencias em
  out/referral-sandbox/admin-referral-{390,1440}.png. Isso nao e E2E autenticado
  nem comprovacao de concessao de beneficio no gateway.

## Assinantes Stripe existentes: implementacao parcial

- Emissao interna de codigo permanente vinculada ao titular, sem criar ou alterar
  assinatura. Nao exige oferta de venda ativa, checkout novo ou data minima de adesao.
  Confere preco contratado, conta/modo, cliente, perfil e pagamento canonico Stripe.
- Emissao serializa perfil e assinatura, rejeita revisao local alterada durante a
  consulta externa e evidencia com mais de 30 segundos. Cancelamento local/remoto,
  inadimplencia e trial inicial impedem novas emissoes sem apagar codigo existente.
- Em ciclo coberto, exige aplicacao efetiva no mesmo contrato e comprovacao real
  anterior consultada novamente no provider; ledger fornece referencias, nao prova.
- Servico interno condicionado a BILLING_REFERRALS_ENABLED=true; ausente/desligada
  falha fechada. Nenhuma rota publica foi conectada, nenhuma variavel publicada foi
  alterada e esta flag nao significa que o restante do programa esteja pronto.
- Treze testes focados passaram, zero falhas, incluindo PostgreSQL real com quatro
  emissoes concorrentes retornando o mesmo codigo em contrato criado em 2020,
  preservacao integral do contrato e recusa de titular/revisao/cancelamento divergentes.
  Evidencias canonicas nesses testes sao fixtures: nao representam E2E Stripe.
- Check completo do backend aprovado nesta etapa: 1622 testes passaram, nenhuma
  falha e 64 condicionais ignorados. Integracao PostgreSQL de indicacoes habilitada
  somente no banco isolado. Log local em out/referral-sandbox/backend-referral-membership-check.log.
- Build backend aprovado apos as alteracoes, incluindo a consulta de referencias
  historicas durante ciclos cobertos. Sem commit de conclusao, push ou deploy:
  integracao do checkout, resgate, consumo no gateway e E2E continuam pendentes.
- Quatro mensagens de email renderizam pelo transactional.hbs existente e transporte
  MIME em memoria. Sem envio real/outbox. Coletor bloqueia pendencia de validacao e
  os 30 dias de trial nas etapas de reserva e lease; ativacao do trial ainda pendente.

## Cobertura: verificacao de gateway em 2026-12-15

- Permissao Test Clocks verificada por criacao/exclusao de relogio isolado.
- Script explicito backend/scripts/referral-sandbox-smoke.ts usa somente arquivo
  ignorado do sandbox, exige opt-in, prefixo de chave de teste e conta esperada.
  Cria cliente/assinatura isolados, avanca 30 dias e executa a rotina real de
  anulacao da fatura coberta; replay idempotente e amount_paid zero confirmados.
  Recursos do relogio sao excluidos em finally. Nao usa banco ou emails publicados.
- Teste encontrou e corrigiu duas suposicoes: finalizacao cria pagamento padrao
  ainda nao tentado; fatura void pode manter amount_remaining original. Protecao
  recusa pagamentos externos, recebidos, em processamento ou com tentativa previa.
- Aplicacao local confirma prova de anulacao sob lock, conserva cancelamento e
  nao estende acesso com cobertura historica. Sync le direitos aplicados sem
  alterar comprovacao de caixa. Testes de banco usam prova fixture identificada;
  isso nao equivale a E2E integrado Stripe + banco + checkout + Admin.
- Nenhuma rota/job de consumo ativado. Checkout com indicacao, aprovacao
  profissional, consumo automatico, creditos tardios e outbox continuam pendentes.
- Reexecucao real no sandbox confirmou recuperacao apos cancelar a assinatura:
  prova da fatura anulada permanece valida e contrato continua cancelado.
- Check backend aprovado: 1626 passaram, zero falhas, 64 condicionais ignorados,
  com integracao PostgreSQL habilitada. Build aprovado. Logs locais:
  out/referral-sandbox/backend-referral-coverage-{check,build}.log.
  Primeira execucao falhou por JWT local ausente e expectativa antiga de data no
  teste; repeticao usou JWT efemero e filtro baseado na data efetiva de aplicacao.
  Sem commit de conclusao, push, deploy ou ativacao do programa.

## Consumo integrado ao coletor em 2026-12-15

- Coletor tenta cobertura antes de reservar cobranca. Credito disponivel bloqueia
  nova reserva financeira sob lock; tentativa financeira preexistente segue sua
  reconciliacao. Creditos sao filtrados por gateway, conta e modo.
- Reservas de cobertura sao recuperadas antes da descoberta de faturas abertas,
  inclusive apos anulacao remota e com flag de novas indicacoes desligada.
  Essa recuperacao exige que o coletor Stripe esteja habilitado.
- Smoke com LECTUM_REFERRAL_DB_SMOKE=1 passou usando Stripe sandbox e PostgreSQL
  local juntos: cobertura aplicada, nenhuma operacao financeira criada, historico
  Admin referral_covered com zero e replay com flag desligada. Recursos temporarios
  locais e do relogio removidos. Cancelamento remoto preservado no replay.
- O credito inicial desse smoke e fixture explicitamente identificada; nao prova
  concessao por indicacao completa. Checkout, aprovacao, concessao automatica,
  creditos tardios/cancelados, outbox e corrida E2E continuam pendentes.
- Este progresso substitui a observacao anterior de consumidor nao conectado;
  nao constitui ativacao do programa, deploy ou aceite final.
- Verificacao final: pnpm check aprovado (1626 testes passaram, zero falhas,
  64 ignorados), PostgreSQL habilitado; pnpm build aprovado. Logs:
  out/referral-sandbox/backend-referral-collection-{check,build}.log.
  Erro inicial de tipagem do resultado financeiro corrigido; primeira tentativa
  de build sem DATABASE_URL foi repetida com a URL exclusiva do banco local.

## Concessao integrada a conciliacao em 2026-12-15

- Ultima pagina da conciliacao financeira chama a concessao dentro da mesma
  transacao. Falha desfaz pagina, conclusao e credito; retry nao duplica credito.
- Exige flag habilitada, scan completo na mesma revisao, cobertura desde antes
  do trial e recibo observado nesse scan. Primeiro recibo positivo respeita conta
  e modo; continua sujeito a hash canonico, ausencia de estorno/contestacao,
  janela de elegibilidade e inexistencia de cobertura por indicacao.
- Outro contrato Stripe/Mercado Pago do indicado bloqueia concessao automatica
  ate auditoria multi-contrato. Nao altera contratos antigos nem gateway legado.
  Esse bloqueio conservador ainda precisa de fluxo de revisao/recuperacao.
- Teste PostgreSQL confirmou gates e rollback atomico. Evidencias de recibo sao
  fixtures; pagamento completo Stripe -> conciliacao -> recompensa ainda pendente.
- Scans ja concluidos antes de habilitar a flag precisam de nova conciliacao;
  nao ha backfill implicito. Checkout, aprovacao, outbox e UI seguem pendentes.
- Check backend aprovado: 1626 passaram, zero falhas, 64 ignorados; build aprovado.
  Logs locais backend-referral-grant-{check,build}.log em out/referral-sandbox.
  Processo local existente respondeu health/ready 200; nao foi reiniciado com
  esse build e isso nao valida a nova concessao via API. Sem push ou deploy.

## Avisos transacionais em 2026-12-15

- Concessao e aplicacao gravam notification e notification_delivery na mesma
  transacao, com ID deterministico por evento. Concorrencia/replay nao duplicam
  aviso; rollback do beneficio desfaz tambem a fila. Conteudo sem CPF/CRP/cartao.
- Consumidor separado da cobranca exige BILLING_REFERRAL_NOTICES_ENABLED=true,
  configuracao SMTP e conta/modo correspondentes. Flag ausente nao envia.
  Destinatario precisa de conta ativa e email confirmado.
- SMTP nao oferece idempotencia: claim sending nao e retomado automaticamente.
  Falha ou envio interrompido fica marcado para revisao, evitando duplicacao;
  procedimento administrativo de conciliacao dessas entregas ainda pendente.
- Template transactional compartilhado com avisos existentes. Notificacao interna
  independe da disponibilidade da URL publica; envio espera URL e SMTP validos.
- Registrada e lembrete de tres dias possuem conteudo, mas seus gatilhos dependem
  do checkout/ativacao de trial ainda pendentes.
- Usuario autorizou seu destinatario privado para testes. SMTP nao encontrado no ambiente
  isolado; solicitada autorizacao/caminho para reutilizar configuracao Lectum.
  Nenhum envio externo foi realizado nesta etapa.
- Check backend aprovado: 1626 testes passaram, zero falhas, 64 ignorados.
  Build aprovado e smoke Stripe + PostgreSQL reexecutado com sucesso (zero
  cobrancas, replay seguro, historico Admin zero, limpeza dos recursos de teste).
  Logs backend-referral-notices-{check,build}.log em out/referral-sandbox.
  Exemplos de ambiente documentam as duas flags desligadas; nenhum segredo novo.

## Checkout, validacao e apresentacao (2026-12-15)

- Usuario confirmou recebimento dos quatro emails de teste e aprovou o texto e a
  apresentacao de /indicacoes/regras. Nao repetir os envios. Essa aprovacao nao
  equivale ao aceite de outras telas nem comprova conclusao financeira do programa.
- Checkout passa a persistir codigo e aceite antes da confirmacao do cartao;
  protocolo credit_referral_v1 falha fechado em backend antigo. Apos o cartao,
  registro pendente nao cria cobranca nem inicia os 30 dias.
- Migrations expansivas de consentimento e estado activating aplicadas no banco
  local isolado. Ativacao exige identidade correspondente, evidencia real de
  aprovacao profissional, endereco e WhatsApp preenchidos. Datas sao reservadas
  antes da chamada Stripe; replay nao reinicia o prazo.
- Registro pendente libera somente completar endereco/validacao profissional,
  inclusive revisao manual administrativa, sem conceder plano pago antecipado.
- Smoke Stripe + PostgreSQL passou: pendencia sem assinatura remota, aprovacao
  inicia 30 dias, janela de 90 dias, replay idempotente e cancelamento conserva
  acesso ate o fim. Admissao/aprovacao inicial do smoke ainda sao fixtures; nao
  substituir o E2E completo com cadastro e decisao HTTP por esse resultado.
- Lembrete de tres dias possui gerador paginado e checagem canonica antes do envio:
  titular, conta/modo, preco contratado, periodo e renovacao. Cancelamento ou prazo
  encerrado descarta evento; indisponibilidade Stripe conserva fila sem enviar.
  Smoke confirmou supressao apos cancelamento real no sandbox, sem novos emails.
- Area privada de indicacoes conectada por API autenticada, paginacao de 20,
  projecao explicita apenas de nome/status e datas do proprio beneficio. Geracao
  de codigo revalida assinatura no servidor. Links no perfil e assinatura, sem
  item global; convite preenche codigo mas nunca aceita as regras pelo destinatario.
- Checks anteriores ao dashboard: backend 1632 aprovados, zero falhas, 64
  condicionais ignorados; frontend check/build e regras 390/1440 passaram.
  Build backend com lembrete aprovado.
- Dashboard: check completo backend passou com 1697 testes, 1633 aprovados,
  zero falhas e 64 condicionais ignorados. Teste PostgreSQL confirmou projecao
  minima e isolamento por titular, conta/modo e pagina. Check frontend e builds
  frontend/backend passaram. Logs backend/frontend-referral-dashboard-{check,build}.log.
- Browser autenticado com usuario temporario e API local real validou estado
  vazio em 390/1440, sem overflow. API recusou leitura anonima e geracao de codigo
  por conta sem assinatura elegivel. Usuario temporario removido; sem clientes
  ou pagamentos publicados. Capturas referral-dashboard-{390,1440}.png no sandbox.
  A previa anterior ja aprovada segue como referencia visual, assim como a pagina
  de regras aprovada. Nao solicitar aprovacao redundante do estado vazio; validar
  os demais estados contra essa referencia antes de publicar.
- API local reiniciada com build novo, jobs desabilitados, health/ready 200.
  Frontend segue em 127.0.0.1:3303. Lembretes tambem aguardam coletor habilitado;
  fila existente nao e descartada apenas por pausa operacional da cobranca.
- Permanecem pendentes: E2E completo de primeira mensalidade e recompensa,
  retorno em 90 dias, creditos tardios/consecutivos apos cancelamento, recuperacao
  de SMTP ambiguo, revisao final das telas e gates de publicacao. Nenhum push,
  deploy ou ativacao produtiva foi realizado. Este registro substitui notas
  anteriores sobre checkout, aprovacao, entrega de teste e gatilho de lembrete.

## Correcao visual da previa aprovada (2026-12-15)

- Restaurada a composicao de out/referral-preview/referral-1440.png: cabecalho
  centralizado, superficie branca, convite em duas colunas, numeros acima dos
  rotulos, filtros arredondados e perguntas do prototipo aprovado.
- Removidas as acoes extras de copiar link/compartilhar que nao constavam da
  referencia final. Copia do codigo permanece; filtros, paginacao e API reais
  preservados, incluindo o filtro adicional de encerradas.
- Verificacao local com conta QA: login, filtros, perguntas, reload e capturas
  em 1440/390/320, sem overflow horizontal. Typecheck e ESLint do componente
  passaram. Uma tentativa separada de abrir o perfil retornou ao login;
  o teste direto da pagina e sua recarga passaram. Nenhuma publicacao realizada.
- Esta correcao nao conclui os gates financeiros pendentes abaixo.

## Riscos e rollback (mantidos)

### Sequencia de publicacao e pausa operacional

1. Antes de push: revisar diff, gates locais e autorizacao do lote; reconfirmar
   autodeploys de homolog/preview desligados. Nao usar ambiente remoto para build.
2. Antes do backend: confirmar backup recuperavel e migrations pendentes.
   Aplicar as quatro migrations aditivas de 20261215 via migrate deploy, nunca
   reset/db push. Confirmar sucesso antes de iniciar o artefato novo.
3. Primeiro deploy com BILLING_REFERRALS_ENABLED=false,
   BILLING_REFERRAL_CHECKOUT_ENABLED=false e BILLING_REFERRAL_NOTICES_ENABLED=false.
   Preservar configuracoes existentes de cobranca/conciliacao e a chave de identidade.
4. Publicar backend, frontend e Admin por PR revisado homolog -> main; verificar
   health/ready, versoes, checkout comum, assinatura e historico antes de ativar.
   Nao executar cobranca real nem enviar emails a clientes como smoke.
5. Ativacao e etapa separada: conferir conta/modo/preco Stripe live, SMTP e jobs
   de conciliacao/coleta saudaveis. Somente entao habilitar as tres flags do programa.
6. Para pausar NOVAS adesoes apos ativacao, desligar apenas
   BILLING_REFERRAL_CHECKOUT_ENABLED. Manter BILLING_REFERRALS_ENABLED para
   conciliacao/recompensas e consumo de creditos de contratos ativos. Manter
   avisos e cobranca existentes; reservas de beneficio seguem protegidas.
7. A flag de checkout tambem pausa ativacoes pendentes: registrar e acompanhar
   esse backlog, sem conceder dias retroativos ou apagar aceite/vinculo.
8. Em incidente financeiro, conter efeitos conforme diagnostico e reconciliar
   operacoes em andamento antes de reabrir. Nao retornar ao binario anterior ao
   programa com beneficios ativos: ele nao conhece as protecoes de cobertura.
   Preferir correcao progressiva; nunca apagar tabelas, creditos ou mudar a chave.

Gates ainda externos: estado atual dos gatilhos dos provedores, backup e saude
produtivos, runtime com chave carregada e revisao/merge. Nenhum destes e provado
apenas pelos testes locais ou pela configuracao informada pelo usuario.

### Consumo apos cancelamento concluido localmente (2026-12-15)

- [x] Worker conectado ao scheduler Stripe aplica creditos ja conquistados mesmo
  com novas indicacoes desligadas. Exige cancelamento terminal canonico, vinculos
  de titular/cliente/preco/conta/modo e ausencia de contratos ou operacoes conflitantes.
- [x] Transacao serializable com retry e lock por titular impede duplicacao.
  Consome um ciclo vencido por passagem, 30 dias consecutivos; credito tardio
  parte da data canonica do pagamento. Historico aplicado ancora o proximo ciclo
  mesmo quando sync limpa vigencia expirada. Periodos pagos nao sao sobrepostos.
- [x] Mantem status e politica cancelados. Aplicacao sem invoice, valor zero e
  aviso transacional reutilizam as projecoes existentes; nenhuma chamada de
  criar/confirmar pagamento ou reativar contrato faz parte desse caminho.
- [x] Integracao PostgreSQL passou: ciclos consecutivos, credito tardio, replay,
  tres concorrentes, flag desligada, isolamento conta/modo/cliente/preco, evidencia
  vencida, contrato ativo concorrente e operacao financeira pendente.
- [x] Smoke Stripe real passou: cancelamento canonico, aplicacao de 30 dias,
  replay sem novo consumo, zero cobrancas e nenhuma fatura adicional. Credito
  inicial do smoke e fixture declarada; nao representa admissao E2E completa.
  Recursos temporarios removidos no finally; catalogo existente preservado.
- Check completo backend aprovado: 1702 testes, 1638 aprovados, zero falhas e
  64 skips condicionais. Build backend aprovado. Evidencias locais em
  out/referral-sandbox/backend-cancelled-{check,build}.log.
- Esta etapa substitui a pendencia especifica de consumo cancelado registrada
  abaixo. Nao conclui retorno/admissao HTTP, recuperacao SMTP ambigua nem gates
  de publicacao do programa. Nenhum push/deploy realizado.

### Recuperacao SMTP e auditoria do retorno (2026-12-15)

- [x] Teste PostgreSQL/Nodemailer com receptor SMTP local confirmou um envio
  entre workers concorrentes, ACK perdido apos DATA e worker abandonado.
  Entregas incertas ficam para revisao e nao sao reenviadas automaticamente;
  eventos de outra conta permanecem intactos. Nenhum email externo enviado.
- [x] Timeouts de transporte das notificacoes limitados a 30 segundos.
- Check completo backend aprovado: 1703 testes, 1639 aprovados, zero falhas,
  64 skips condicionais; build aprovado. Logs locais backend-smtp-check.log e
  backend-smtp-build.log em out/referral-sandbox. Sem push/deploy.
- [x] Retorno dentro de 90 dias em novo contrato: auditoria canonica de todos
  os contratos do indicado antes da recompensa; vinculo e datas originais
  preservados, sem segundo periodo gratuito. Validacao descrita abaixo.
- A injecao local de falha SMTP nao equivale a comprovacao de entrega externa.
  Publicacao continua bloqueada pela admissao HTTP E2E e gates de entrega.

### Retorno pago apos cancelamento (2026-12-15)

- Auditoria multi-contrato exige escopo, titular, provider e cobertura temporal
  completos. Auditorias ausentes/antigas sao enfileiradas; revisao operacional
  e processamento ativo nao sao reiniciados. Lock de perfil precede os locks
  de reconciliacao/registro, inclusive no commit de pagina financeira.
- Checkout de retorno segue pagamento normal. Nova selecao de indicacao e
  bloqueada para quem ja possui registro; configuracao nao oferece novo trial.
- PostgreSQL confirmou auditoria antiga/incompleta, contrato ainda ativo,
  provider divergente, estorno, prazo vencido e concorrencia. Quatro callbacks
  geraram um credito e uma notificacao, sem alterar codigo ou datas originais.
- Stripe sandbox confirmou cancelamento do trial, retorno pago sem novo trial,
  ausencia de recompensa antes da auditoria anterior e recompensa unica apos
  reprocessamento. Recursos temporarios removidos. Admissao inicial por fixture:
  este smoke financeiro nao comprova cadastro/consentimento por HTTP.
- Check backend: 1704 testes, 1640 aprovados, zero falhas, 64 skips. Build passou
  com DATABASE_URL explicita do banco isolado. Logs backend-return-check.log e
  backend-return-build.log em out/referral-sandbox. Sem push/deploy.

### Evidencias anteriores de validacao adicional (2026-12-15)

- Codigo da conta QA local substituido com autorizacao explicita, somente no
  banco isolado e apos confirmar ausencia de registros e checkouts vinculados.
  Esta excecao operacional nao muda a imutabilidade dos codigos do produto.
- Smoke pago executado com Test Clock Stripe: primeira mensalidade confirmada,
  recibo canonico reconciliado e um credito concedido. Repeticao manteve uma
  coleta e uma recompensa. Recursos temporarios removidos no finally.
- Admissao do smoke usa fixture controlada; nao constitui E2E HTTP completo de
  cadastro, consentimento e aprovacao. Data simulada limitada ao processo de
  teste, restaurada antes da coleta; nenhum relogio do sistema alterado.
- Pendente impeditivo de publicacao: aplicar creditos ainda nao consumidos em
  contratos cancelados, inclusive concessao tardia e periodos consecutivos.
  Preservar cobertura ja aplicada nao comprova este requisito. Nao reativar
  renovacao nem gerar cobranca para consumir esses beneficios.
- Testes do menu de indicacoes incluidos na suite Stripe habitual do frontend.
  Nenhum push, deploy ou alteracao financeira de producao realizado.

### Codigos personalizados e carrossel (2026-12-15)

- Novos codigos usam primeiro nome profissional (fallback nome da conta), sem
  acentos, ate seis letras, mais quatro caracteres aleatorios. Fallback LECTUM
  quando nao ha nome latino. Emissao serializada por titular/prefixo e colisao
  gera nova tentativa limitada; nenhum codigo existente e substituido.
- Checkout, consentimento/link e registro aceitam formato novo e hexadecimal
  legado. Migration 20261215173000 expande constraints sem alterar dados.
  Aplicada somente no PostgreSQL isolado 55439, via db:migrate sem reset.
- Quatro testes backend passaram, incluindo integracao PostgreSQL: colisao
  forcada, concorrencia, codigo antigo preservado e checkout com codigo novo.
  Quatro testes frontend passaram; carrossel mobile sem barra visivel preserva
  rolagem e foco. Nenhuma publicacao em producao.

### Filtros sem recarregar o painel (2026-12-15)

- Overview e historico agora usam queries separadas por titular; filtros e
  paginacao atualizam somente a lista, com loading/erro/retry locais e cache de
  15 segundos. Primeira pagina reaproveita o historico recebido no overview.
- Opcao aditiva history_only=true no endpoint retorna somente historico apos
  validar papel, titular e escopo Stripe, sem consultar o provider. Overview e
  emissao continuam validando elegibilidade; nenhuma regra financeira relaxada.
- Browser local com resposta retida confirmou painel e filtros visiveis durante
  a espera. Resposta real de historico medida em 93 ms; filtros/FAQ/reload em
  1440/390/320 passaram. Duas regressoes incluidas na suite Stripe frontend:
  25 testes passaram, types frontend/backend e compilacao backend passaram.
- API exclusivamente local reiniciada; sessoes temporarias anteriores expiram.
  Sem push/deploy, sem mudancas em dados ou credenciais de producao.

### Continuidade: painel aprovado e historico de cobertura

- Implementados contadores globais, filtros antes da paginacao, datas de registro
  e conquista, compartilhamento nativo com fallback para copia e regras recolhiveis.
  Referencia continua sendo out/referral-preview/index.html, ja aprovada.
- Filtro encerradas inclui reprovadas sem divulgar motivo. Credito conquistado
  permanece no filtro de beneficios mesmo depois da janela de qualificacao.
- Historico do assinante inclui cobertura confirmada com R$ 0,00 e status
  processado, sem identificar como pagamento nem solicitar nota fiscal.
- Testes de banco verificam contadores antes/depois de conceder e aplicar credito,
  prazo exato, filtros e isolamento por titular, conta e modo. Browser com API real
  e fixtures temporarias verificou 24 registros, paginacao e filtros em 390/1440.
  Fixtures sao apenas evidencia de apresentacao; nao substituem E2E financeiro.
- Nenhuma aprovacao visual adicional solicitada, nenhum envio de email e nenhuma
  alteracao publicada. Gates financeiros e operacionais anteriores continuam pendentes.
- Check completo backend: 1699 testes, 1635 aprovados, zero falhas e 64 skips
  condicionais. Check frontend completo e builds frontend/backend passaram.
  Ajuste final do limite inclusivo de 90 dias validado em PostgreSQL e recompilado.
  Teste SSR adicional: seis testes aprovados, incluindo valor zero sem acao fiscal.
- Browser verificou historico de cobertura com assinatura cancelada em 390/1440,
  usando API real e fixtures locais removidas no finally. Capturas
  referral-covered-history-{390,1440}.png. Nao confundir teste do historico com
  validacao completa do ciclo financeiro de cancelamento/credito tardio.
- API local reiniciada com os novos artefatos (processo 19180), sem schedulers
  nem credenciais externas; health e ready retornaram 200 apos o boot.

Risco financeiro elevado: concorrencia entre coleta e consumo, eventos fora de
ordem, beneficio duplicado e cancelamento. Nao ativar por simples publicacao.
Flag desligada deve impedir novas adesoes sem abandonar direitos ja concedidos.
Nao remover tabelas ou apagar creditos no rollback. Nao alterar contratos legados
Mercado Pago. Validar elegibilidade e consumo tambem em assinaturas Stripe
preexistentes, sem substituir contrato nem reativar renovacao cancelada.

### Correcao: confirmar cartao antes de CPF/CRP (2026-12-17)

- [x] Remover bloqueio e link de preenchimento de CPF/CRP antes do cartao.
- [x] Preservar codigo/aceite e cartao confirmado enquanto faltam documentos.
- [x] Nao criar trial nem cobranca enquanto a admissao estiver pendente.
- [x] Permitir apenas ao titular concluir as etapas de cadastro pendentes.
- [x] Retomar as validacoes originais de identidade antes de liberar o beneficio.
- [x] Validar consultas em PostgreSQL local e formulario em 390/1280px.
- [ ] Publicar backend antes do frontend e verificar versoes em producao.

Referencia visual: captura fornecida pelo usuario. Builder nao foi utilizado;
o ajuste remove controles indevidos do componente existente, sem redesenho.
ADR-0753 documenta a continuacao duravel e seus limites de seguranca.
## Continuidade automatica apos confirmar o cartao (2026-12-17)

- [x] Checkout com indicacao confirmada segue para endereco e validacao profissional sem menu de escolhas.
- [x] Retomada e retorno bancario usam a mesma verificacao canonica e capacidade atual do backend.
- [x] Ausencia de capacidade ou falha de rede preserva tentativa segura; nao ativa beneficios nem cria cobranca.
- [x] Fluxo comum sem indicacao permanece inalterado.
- Referencia visual: captura do usuario nesta conversa; Builder indisponivel nesta sessao.

## Recuperacao de cadastro pendente e plano gratuito (2026-12-17)

- [x] Usar a assinatura atual consultada no backend para o aviso vermelho, inclusive sem linha de plano gratuito.
- [x] Ocultar o bloco de indicacoes da tela de assinatura gratuita, preservando acesso direto ao historico e aviso.
- [x] Mostrar cadastro com cartao confirmado e validacao pendente em Minha assinatura, sem novo upgrade concorrente.
- [x] Retomar cadastro automaticamente antes de depender do SDK/catalogo do checkout.
- [x] Exigir confirmacao explicita para encerrar somente indicacao anterior a ativacao, sem cobranca, estorno ou exclusao.
- [x] Preservar identidade, consentimento e historico; rejeitar ativacao em andamento e referencias financeiras.
- [x] Exibir bloqueio real no admin e mensagem segura especifica para conflito de exclusao.
- [x] Validar concorrencia/idempotencia no PostgreSQL local e estados visuais em 390/1280px.
- [ ] Publicar backend, frontend e admin apos autorizacao e confirmar a conta afetada em producao.

Referencia: capturas desta conversa; Builder indisponivel. Nenhum dado produtivo
foi consultado ou alterado. Cancelar a tentativa nao redefine elegibilidade por CPF/CRP.
Sem migracao ou variavel nova. Backend primeiro; o frontend so oferece encerramento
quando recebe a capacidade aditiva. Rollback de interface nao desfaz encerramentos.

### Ajuste visual de 18/12/2026: endereco de faturamento

- [x] Aplicar ao AddressForm a tipografia menor ja usada no perfil para valores preenchidos em repouso, incluindo CEP, logradouro, numero e bairro.
- [x] Manter protecao de foco no celular, zoom manual, labels, layout e regras de cadastro inalterados.
- [x] Testar valores preenchidos e placeholders no navegador em celular e desktop, com regressao que exige o escopo no formulario real.
- [ ] Publicar este ajuste apos autorizacao.

Referencia visual: captura WhatsApp de 18/12/2026 as 17:48 enviada pelo usuario.

### 18/12/2026 - Ordem unica de retomada do cadastro

- [x] Encaminhar checkout confirmado e Continuar cadastro ao resolvedor comum, sem pular WhatsApp.
- [x] Reconhecer capacidade autenticada de indicacao pendente sem exigir assinatura ativa para concluir dados.
- [x] Seguir endereco fiscal, WhatsApp, registro e configurar perfil, reaproveitando etapas ja concluidas.
- [x] Apos confirmar registro, nao retornar ao checkout nem selecionar planos novamente.
- [x] Preservar manutencao fiscal, tela de beneficios do upgrade e validacoes financeiras no backend.
- [x] Cobrir retomadas com assinatura nula/inativa/gratuita, ativacao pendente, rede indisponivel e navegacao mobile/desktop.
- [x] Bloquear outras telas enquanto endereco, WhatsApp ou registro estiverem pendentes, inclusive com indicacao confirmada.
- [x] Liberar navegacao depois das tres etapas, sem exigir preenchimento completo do perfil; preservar acesso a gestao da assinatura/conta.
- [ ] Publicar apos autorizacao.

Sem migracao, variavel ou chamada financeira nova. Rollback: reverter o frontend.
Builder indisponivel; controles existentes preservados, sem redesenho visual.
