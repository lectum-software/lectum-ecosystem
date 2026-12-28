# TASK-455 - Pergunta contextual de temas

Status: card integrado e validado localmente; sem ativacao, dependencias globais preservadas.

## Escopo

Integrar a pergunta aprovada ao feed da home, depois de conteudo do tema,
sem competir com carrossel/dicas e sem representar seguir uma comunidade.
Limites aprovados em 21/12/2026: uma por sessao, desde a terceira dobra,
cinco conteudos de distancia de outras solicitacoes.

## Criterios de aceite

- [x] Politica deterministica com limites configuraveis e dados invalidos seguros.
- [x] Distancia calculada em conteudos, inclusive solicitacoes futuras conhecidas.
- [x] Tema do conteudo anterior; nao sugerir temas ocultados ou ja escolhidos.
- [x] Dobra real persistida e entregue por video, sem inferir por quantidade ou revisao.
- [x] Aceite autenticado aditivo e idempotente, com concorrencia e isolamento de conta validados.
- [x] Consumo de uma pergunta por sessao somente quando efetivamente exibida.
- [x] Preferencias consumidas pelo motor antes da montagem publica.
- [x] UI aprovada e persistencia sem seguir comunidade nem conceder medicao.
- [x] Testes, checks e validacao local sem alterar producao.

## Dependencias

TASK-406 e TASK-409: preferencias e contexto do motor, identidade resolvida,
arbitragem de dicas e persistencia das escolhas. Nao montar uma pergunta cujo
aceite ainda nao possa afetar a experiencia.

## Evidencias parciais e continuidade

- Seis testes unitarios da politica aprovados, sem skips; Biome, ESLint,
  TypeScript frontend e check:tasks aprovados. Sem UI nova montada.
- O planejador recebe o numero real da dobra e nao deduz pela quantidade
  de videos. A integracao ainda precisa fornecer esse numero e arbitrar
  exibicoes efetivas, inclusive no retorno/recarregamento da sessao.
- Mistura aprovada: nas vagas novas, alternar temas escolhidos, respeitando fila
  por tema e preservando interessados; demais temas somente quando faltar
  conteudo elegivel nos escolhidos. Consumo das escolhas da conta na TASK-456.
- A TASK-455 permanece incompleta; politica preliminar acompanha a integracao
  de temas da TASK-456. Nenhum push, deploy ou ativacao foi executado.

## Contagem real das dobras

- `distribution_feed_states.batch_number` inicia em um (zero se vazio) e avanca atomicamente
  somente na substituicao por uma dobra nao vazia. Fechamentos, retornos,
  tentativas concorrentes perdedoras e esgotamento nao aumentam a contagem.
- Cada video publico recebe `batchNumber`; o historico visual preserva o numero
  de sua entrega. API anterior sem esse campo continua aceita, sem inventar
  uma dobra a partir da revisao. A pergunta deve aguardar numero conhecido.
- Expansao de banco anulavel: estados anteriores ficam desconhecidos e a proxima
  dobra inicia a contagem em um, atrasando a pergunta sem tentar reconstruir dobras
  a partir de revisoes que tambem incluem encerramentos de observacao.
- Migracao aplicada somente no PostgreSQL local isolado. Publicacao exige
  migracao antes do backend; rollback de codigo preserva a coluna aditiva.
- A primeira expansao ja aplicada localmente foi preservada; a migracao seguinte
  remove default/not-null e marca contadores anteriores como desconhecidos.
- Validacao parcial: 65 testes de integracao PostgreSQL/HTTP passaram sem skips;
  31 testes frontend incluem contrato antigo, limites e numero por entrega.
- `pnpm check` completo aprovado; depois do caso de borda vazio/legado,
  TypeScript backend e integracao real foram reexecutados e aprovados.
- Ainda faltam arbitragem/exibicao efetiva, persistencia da resposta e montagem
  da UI. Este incremento nao conclui a TASK-455 nem ativa producao.

## Persistencia aditiva da resposta

- `PUT /account/content-preferences/theme-interest` aceita somente `communityId`.
  A conta vem da sessao autenticada; comunidade precisa estar ativa e nao excluida.
- A transacao serializavel refaz leitura/mesclagem em conflitos, preservando
  escolhas simultaneas, inclusive na criacao do primeiro registro. Repetir um
  tema nao duplica a selecao. O limite existente de 500 escolhas e preservado.
- Registros ilegiveis nao sao sobrescritos; comunidades removidas/inativas
  recusam novas escolhas sem apagar as anteriores. Nenhuma inscricao em
  comunidade ou permissao de privacidade e criada por este endpoint.
- Cliente com cache por conta, validacao da resposta, cancelamento de leituras
  antigas e guarda de identidade antes do envio e depois do retorno. Uma
  confirmacao atrasada apos logout nao altera preferencias de outra conta.
- 66 testes PostgreSQL/HTTP passaram sem skips; 13 testes frontend passaram,
  incluindo sete novos casos de persistencia/concorrencia/identidade.
- Quatro testes de regressao de armazenamento/onboarding passaram sem skips,
  incluindo navegador Playwright com fronteiras de API controladas. Eles nao
  substituem a integracao HTTP/PostgreSQL acima nem validam o card ainda ausente.
- Build backend aprovado usando somente o banco local isolado.
- `pnpm check` completo aprovado; a suite geral conserva testes opcionais
  ignorados por ambiente. A suite especifica de 66 testes PostgreSQL/HTTP foi
  repetida e passou novamente sem skips. Versoes sincronizadas em 0.1.999.
- Ainda faltam o aceite do visitante local, consumo da cota apenas quando
  visivel, arbitragem das dicas e montagem/validacao visual do card. A TASK-455
  continua em implementacao; nenhum push, deploy ou flag de producao alterado.

## Integracao do card na home

- Card real montado somente na home adaptativa, seguindo a previa aprovada,
  os componentes compartilhados e Manrope. Builder indisponivel; referencia
  utilizada: `out/content-preferences-preview/topic-question.html`.
- Numero de dobra vem de cada entrega. Carrossel, dicas e modais existentes
  participam da arbitragem; prompts de navegacao aguardam a terceira dobra e
  o intervalo de cinco conteudos. Fora da home adaptativa, os gates existentes
  permanecem inalterados.
- A cota so e consumida com pelo menos metade do card na viewport, documento
  visivel e nenhuma modal concorrente. Session storage conserva a cota no reload;
  indisponibilidade desse armazenamento suspende a pergunta, sem repeticoes.
- Aceite autenticado usa a mesclagem aditiva ja validada. Visitante usa uniao
  local, relendo dentro de Web Lock quando disponivel; sem essa API, mesclagem
  sincrona no documento. Nao promete sincronizacao entre dispositivos.
- `Agora nao` encerra a pergunta da sessao sem gravar rejeicao permanente.
  Scroll nao grava preferencia. Erro conserva retry; troca de conta invalida
  resposta tardia. Nenhum aceite segue comunidade ou autoriza medicao.
- TASK-456 consome a escolha na proxima transicao; nao reiniciamos dobra nem
  apagamos interesse previo. O consumidor continua sob os gates existentes.
- Chrome local: hook/card reais, com fronteiras de conta/API controladas;
  visibilidade, modal concorrente, reload, aceite, erro/retry, troca de conta,
  adiamento e layout em 320/390/1440px. Nao substitui smoke integrado com midia.
- Build frontend 0.1.1000 aprovado. Suite especifica: 40 testes aprovados, sem
  skips, incluindo Chrome com Manrope real e capturas em 320/390/1440px.
- Regressao de playback/armazenamento: 45 testes aprovados. `pnpm check` completo
  aprovado sem build concorrente; preserva skips de integracoes opcionais.
  A tentativa anterior excedeu o timeout de um teste existente de autenticacao
  opcional, aprovado isoladamente e na repeticao completa.
- A integracao inicial de temas
  (TASK-409), preferencias explicitas de ocultacao de temas e demais pendencias
  globais continuam separadas; este incremento nao conclui a TASK-406.
