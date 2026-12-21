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
- [ ] Dobra real, nunca inferida pela quantidade de videos ou revisao de rede.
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
