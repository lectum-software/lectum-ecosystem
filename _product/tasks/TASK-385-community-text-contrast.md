# TASK-385 - Contraste de descricoes e comentarios

## Escopo

Aplicar somente a cor aprovada na previa local: foreground (#0f172a no tema
claro). Preservar tipografia, dimensoes, truncamento, metadados e botoes.
Usar o token existente para manter legibilidade no tema escuro.
Referencia: previa aprovada pelo usuario em 2026-12-13; componentes reais.

## Aceite

- [x] Conteudo compartilhado de descricoes e comentarios usa foreground.
- [x] Fallback de resposta no feed usa a mesma cor.
- [x] Ver mais/ver menos continuam com a cor anterior.
- [x] Testes especificos e build do frontend aprovados.

## Evidencias

- Cinco testes do componente aprovados, incluindo cor, truncamento e expansao.
- Renderizacao dos componentes reais conferida em 390px e 1280px no Chromium.
- Cor computada #0f172a no claro e #e2e8f0 no escuro, sem override da previa.
- Build frontend aprovado; checks de versao e indice de tasks aprovados.
- Previa aprovada preservada em out/text-color-preview; resultado implementado
  separado em out/text-color-implemented. Servidor local na porta 3149.
- Sem nova decisao arquitetural: reutiliza o token foreground existente.

## Publicacao

Somente implementacao local; sem push ou deploy.
