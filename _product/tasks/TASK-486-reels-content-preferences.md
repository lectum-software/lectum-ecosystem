# TASK-486 - Preferencias de conteudo no modo reels

Status: validada localmente; sem ativacao.

## Escopo

Reutilizar o menu e as preferencias aprovados no player de reels, incluindo
resposta, post original e apresentacao. Nao criar uma segunda persistencia.
Menu aberto deve suspender reproducao/medicao e navegacao por setas; fechar
deve preservar a posicao e respeitar pausa anterior.

## Criterios

- [x] Ocultar profissional/tema usa controles existentes e nao muda fila global.
- [x] Apresentacao oferece profissional sem inventar comunidade.
- [x] Teclado, toque, foco, pausa e navegacao funcionam dentro do dialog.
- [x] Ocultacao atualiza o conteudo elegivel; falha nao finge sucesso.
- [x] Browser mobile/desktop, checks e build com evidencias locais.

## Operacao

Sem novo direito, schema, pacote ou flag. Sem push/deploy. Usar componentes e
tipografia existentes da familia Lectum e validar o menu aprovado em contexto.

## Evidencias locais

- Nove casos de menu com componentes reais em 320/390/1440px.
- 71 regressoes de audio, ownership, layout, sessao, menu e desfazer.
- Dois casos com MP4 local em 390/1440px.
- Oito testes integrados HTTP/PostgreSQL local, sete cenarios de ocultacao.
  Post aberto preserva catalogo explicito; recomendacoes respeitam exclusoes.
  HTTP 401 preserva estado/menu; repetir apos recuperar permissao persiste.
- Capturas em .tmp/task486-reels e .tmp/task486-hide-queue.
- Harness integrado nao equivale a E2E completo do Next; teste de midia separado.
- Build frontend e check geral passaram sobre o conjunto estabilizado.
