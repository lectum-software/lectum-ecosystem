# TASK-455 - Pergunta contextual de temas

Status: em implementacao local; sem ativacao.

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
- [ ] Consumo de uma pergunta por sessao somente quando efetivamente exibida.
- [ ] Preferencias consumidas pelo motor antes da montagem publica.
- [ ] UI aprovada e persistencia sem seguir comunidade nem conceder medicao.
- [ ] Testes, checks e validacao local sem alterar producao.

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
