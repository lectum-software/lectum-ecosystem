# ADR-0744 - Sobreposicao do editor de respostas (TASK-381)

Status: implementado localmente; validacao nativa iOS pendente.

O retorno do usuario em 30/11/2026 confirma que a fonte de 16px nao resolveu
o campo encoberto pelo teclado. O placeholder tambem ficou maior que o aprovado.

Manter 16px no elemento editavel em toque e aplicar text-sm somente ao
pseudo-elemento do placeholder. Assim o aviso volta ao tamanho anterior sem
reduzir a fonte utilizada pelo navegador para decidir o zoom de foco.

Usar a sobreposicao medida entre o rodape e visualViewport (altura mais offsetTop),
sem exigir innerHeight - visualViewport.height >= 100. As alturas podem encolher
juntas enquanto o rodape permanece fora da area visivel. Preservar foco,
protecao de pinch zoom, clamp e compensacao nao acumulativa. Nao alterar Reels
embutido nem composer inline, que nao usam esta correcao de rodape.

Testes cobrem janela reduzida, pan, fechamento e medidas repetidas; Chrome
confere CSS real em 320/390/844/1440px. Isto nao reproduz o teclado nativo:
confirmacao final exige iPhone real. Sem publicacao automatica.
