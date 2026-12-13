# ADR-0750 - Controles explicitos para videos inline

Data: 2026-12-13
Status: Aceito

## Contexto

Entradas por navegadores de anuncios podem manter o video pausado. O controle
central de audio nao explicita a acao de reproduzir. A entrada no Reels tambem
precisa de um botao visivel, conforme previa aprovada pelo usuario.

## Decisao

Habilitar os novos controles somente nos players inline com callback explicito
de expansao para o Reels. Reutilizar o launcher e o currentTime existentes.
O play chama o toggle de reproducao atual e consome o evento, sem abrir o Reels.
O estado vem dos eventos do elemento video, inclusive pausas e bloqueio de autoplay.
O indicador central compartilha estilos entre play e volume. O play tem prioridade
quando pausado; carregamento e falha do stream preservam os estados existentes.
Nenhuma politica de mute/autoplay e alterada.

A observacao dos eventos fica em vertical-video-player-state.ts, preservando os
setters existentes e a protecao de seek. A extracao mantem o player dentro do
limite arquitetural de 700 linhas e permite testar eventos e cleanup diretamente.

Expandir fica em area de toque 44x44, acima do CC. Sua largura visual corresponde
ao recorte do CaptionIcon. A medicao existente de legendas considera o botao como
overlay superior e preserva espaco para a acao de compartilhamento quando presente.

## Consequencias

Refinamento visual de 13/12/2026: o Expand Lucide recorta a superficie branca
por mascara SVG de luminancia com useId, deixando o video visivel no desenho,
como no CC. O intervalo extra entre as areas de toque cai de 8px para 0px
somente quando o overlay superior e expandir; ambas preservam 44px sem sobrepor.

Sem novo pacote, contrato HTTP ou migration. Players nativos, diretorio e Reels
mantem seus controles anteriores. Testes locais nao comprovam o comportamento do
navegador interno da Meta em um iPhone fisico; essa conferencia permanece necessaria.
