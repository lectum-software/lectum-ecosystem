# TASK-427 - Emissao de exposicoes nas entregas do feed

Status: validada localmente; coleta desativada.
Data: 2026-12-20.

## Escopo
Emitir IDs a partir da pagina construida pelo servidor para home/comunidade e
transportar a mesma entrega ao player e reels. Nao alterar a ordenacao nesta etapa.

## Criterios
- [x] Entrega medida opcional, sem IDs de video escolhidos pelo cliente.
- [x] Permissao, sessao existente, disponibilidade e identidade da midia validadas.
- [x] GET permanece sem efeitos; POST privado no-store, fallback sem coleta.
- [x] Feed e reels preservam o mesmo ID, sem compartilha-lo em URLs.
- [x] Integracao com HTTP e PostgreSQL isolado, checks e build afetados.

## Evidencias locais
Checks completos de backend e frontend aprovados. Backend: 1763 testes passaram,
79 condicionais ignorados. Integracao HTTP/PostgreSQL isolado: 12 testes passaram.
Build backend e smoke compilado /health e /ready: HTTP 200.
Player real no Chrome validou contagem, pausa fora da tela, remontagem e revogacao.
Testes de ownership cobrem retomada inline apos fechar reels sem dupla contagem.
Primeiras execucoes tiveram timeouts; casos isolados e checks completos repetidos
passaram. Banco isolado encerrado; nenhum servico publicado foi modificado.

## Deploy e rollback
Flags existentes continuam false; contratos aditivos. Backend antigo recebe GET
como fallback. Sem migration ou dependencia nova. Nada sera publicado nesta task.
Desligar a flag interrompe emissao/admissao, preservando o feed antigo.

## Limites
Nao liga ranking adaptativo, retencao nem consolidacao de 90 dias. Sessao ainda
nao registrada pela analytics existente resulta em pagina sem coleta; nao se cria
identidade como efeito colateral de assistir. Emissao desta pagina nao e prova de
visualizacao. So heartbeat qualificado pode incrementar oportunidades.
