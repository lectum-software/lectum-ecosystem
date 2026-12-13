# TASK-387 - Icone vazado e espacamento dos controles

## Escopo

Refinamento mobile-first solicitado na captura de 13/12/2026: expandir vazado
como CC e aproximacao dos botoes, sem alterar audio, play ou navegacao.
Referencia ativa: captura enviada pelo usuario; sem uso de Builder nesta correcao.
Decisao registrada na ADR-0750.

## Aceite

- [x] Simbolo interno transparente, sem preenchimento cinza e com IDs unicos.
- [x] Intervalo extra reduzido em 8px sem sobrepor as areas de toque 44x44.
- [x] Testes, typecheck, build e conferencia visual local aprovados.

Frontend check e build aprovados. Sete testes focados aprovados, incluindo IDs
unicos e mascara de luminancia. Playwright Chromium conferiu componentes reais
renderizados em 390 e 1280px, sobre fundos verde e escuro, e mediu areas de 44px
adjacentes. Evidencias locais em out/video-controls-preview/cutout-*.png.
Conferencia isolada dos icones; nao substitui validacao em Safari/iPhone real.

Sem publicacao automatica; confirmar em iPhone real apos deploy autorizado.
