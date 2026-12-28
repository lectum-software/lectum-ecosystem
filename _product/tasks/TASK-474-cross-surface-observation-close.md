# TASK-474 - Fechamento de observacoes entre superficies

Status: validada localmente em 0.1.1020; sem ativacao.

## Escopo

Conectar passagem real de videos em posts e reels a memoria pessoal, depois
do envio das medicoes. Fechar nao equivale a rejeitar: somente reproducao
confiavel inferior a dois segundos marca pulo; sem evidencia continua neutro.
Nao alterar revisao de dobra nem fila global no fechamento generico.

## Criterios

- [x] Endpoint valida identidade, consentimento e exposicao emitida pelo servidor.
- [x] Repeticoes, reset e heartbeat tardio nao fabricam penalidade.
- [x] Cliente espera medicoes e revalida permissao antes do envio.
- [x] Compatibilidade com backend anterior sem loop de retries.
- [x] Testes, checks, builds e smoke locais aprovados.

Sem layout, schema, env nova ou ativacao. Risco: fechar antes da medicao ou
confundir pausa com passagem. Usar apenas eventos existentes de passagem/fim,
nao unmount, pausa ou troca de player. Rollback remove o envio generico sem
apagar historico nem afetar o fechamento vinculado a dobra.

## Evidencias locais

- 306 testes do modulo com PostgreSQL isolado, sem skips.
- 38 testes do cliente, sem skips; Chrome real confirma passagem unica por
  rolagem e ausencia de acrescimo de tempo fora da tela.
- Modal/troca de player e ocultacao sem dimensoes nao fecham a observacao.
- Video curto assistido integralmente nao vira pulo por durar menos de 2s.
- Check integral da raiz, builds frontend/backend e check:version aprovados.
- Backend compilado: /health, /ready e /ping HTTP 200; versao 0.1.1020.

Sem push/deploy. A barreira de envio ao voltar de outra superficie e o ciclo
explicito de reload permanecem escopos seguintes, nao conclusoes desta task.
