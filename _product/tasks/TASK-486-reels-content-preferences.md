# TASK-486 - Preferencias de conteudo no modo reels

Status: planejada; sem ativacao.

## Escopo

Reutilizar o menu e as preferencias aprovados no player de reels, incluindo
resposta, post original e apresentacao. Nao criar uma segunda persistencia.
Menu aberto deve suspender reproducao/medicao e navegacao por setas; fechar
deve preservar a posicao e respeitar pausa anterior.

## Criterios

- [ ] Ocultar profissional/tema usa controles existentes e nao muda fila global.
- [ ] Apresentacao oferece profissional sem inventar comunidade.
- [ ] Teclado, toque, foco, pausa e navegacao funcionam dentro do dialog.
- [ ] Ocultacao atualiza o conteudo elegivel; falha nao finge sucesso.
- [ ] Browser mobile/desktop, checks e build com evidencias locais.

## Operacao

Sem novo direito, schema, pacote ou flag. Sem push/deploy. Usar componentes e
tipografia existentes da familia Lectum e validar o menu aprovado em contexto.
