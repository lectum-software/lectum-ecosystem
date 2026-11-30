# TASK-381 - Editor de respostas no iPhone

Status: Concluida localmente; confirmacao em iPhone pendente

## Ajuste apos retorno de 30/11/2026

- Placeholder Adicionar comentario retorna a text-sm; editor preserva 16px no toque.
- Compensacao passa a medir sobreposicao real, inclusive quando innerHeight ja encolheu.
- Teclado nativo ainda requer confirmacao no iPhone; nao declarar reproducao nativa por emulacao.
- Alteracao local, sem nova publicacao automatica.
- ADR-0744 documenta o ajuste. Os 37 testes focados passaram sem skips,
  incluindo CSS real em Chrome em 320/390/844/1440px.

## Escopo
Video fornecido pelo usuario em 2026-11-30 mostra zoom ao responder e campo
encoberto pelo teclado ao responder o primeiro comentario. O editor usava
text-sm (13.125px no mobile); o posicionamento do composer ignora viewport
ampliado para nao interferir no pinch zoom. Evitar o zoom de foco com 16px
no editor em telas pequenas ou dispositivos de toque, incluindo paisagem.
Preservar texto Responder, conteudo, cores, viewport acessivel e foco sincrono.
Desktop com ponteiro preciso mantem text-sm. Sem mudanca de API ou banco.
Referencia: video do usuario e componentes reais; Builder indisponivel.
Sem nova decisao arquitetural: correcao localizada de apresentacao.

## Aceite
- [x] Editor real mede 16px em mobile, inclusive paisagem com toque.
- [x] Desktop preserva tipografia anterior; acoes e cores inalteradas.
- [x] Regressao matematica de offset com mudancas de viewport durante resposta.
- [x] Testes, check e build locais.

## Limite de validacao
Chrome automatizado verifica CSS e geometria, nao o teclado nativo do iOS.
Confirmacao final dos dois sintomas exige repetir o video em iPhone real.
Sem publicacao automatica neste pedido.

## Evidencias
36 testes focados passaram sem skips, incluindo renderizacao do ReplyComposer
real e CSS compilado em Chrome isolado (320/390/844 com toque, 1440 desktop).
Build frontend aprovado. Fonte de 16px permanece antes e depois do foco;
Check completo do repositorio aprovado com PostgreSQL local isolado.
desktop mede 14px. Capturas locais em out/reply-editor-*.png.
A causa do campo encoberto e uma inferencia coerente com o video e com a
protecao scale != 1 no calculo existente, nao uma reproducao nativa do iOS.
