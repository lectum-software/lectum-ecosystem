# TASK-484 - Fechamento da escrita de exposicoes antigas

Status: validada localmente; sem descarte ou ativacao.

## Escopo

Aplicar a janela aprovada de 90 dias tambem a novas medicoes de uma entrega.
Uma aba antiga nao pode reabrir os eventos que serao consolidados. Validar
novamente dentro das transacoes que gravam reproducao, visita, acao e origem
de contato. O contato continua funcionando sem atribuicao expirada.

## Criterios

- [x] Limite temporal unico, testado antes, no instante e depois de 90 dias.
- [x] Heartbeat, fechamento, visita e acao recusam entrega expirada.
- [x] Atribuicao expirada nao impede contato nem altera deduplicacao vitalicia.
- [x] Escrita revalida validade depois de adquirir locks de concorrencia.
- [x] Preferencias, memoria minima, fila e eventos existentes permanecem intactos.
- [x] Testes PostgreSQL isolados, check, build e smoke de saude aprovados.

## Operacao

Sem job de limpeza nesta etapa. Consolidacao final e descarte atomico dependem
tambem da preservacao da atribuicao minima de conversao e dos leitores.
Sem schema/env/dependencia nova. Flags existentes continuam desligadas.
Rollback de codigo nao requer restaurar dados, pois nenhum evento sera apagado.

## Evidencias

- 350 testes do modulo passaram com PostgreSQL isolado, sem skips.
- Teste concorrente aguarda bloqueio real observado em pg_stat_activity, avanca
  relogio ao limite e confirma recusa apos liberacao da linha.
- Contato sem atribuicao vencida continua registrado; segunda tentativa nao
  cria outro resultado vitalicio. Eventos e memoria existentes nao sao apagados.
- Fechamento de fluxo ainda valido nao converte exposicao vencida em novo pulo.
- Check raiz integral, build backend e health/ready/ping 200 aprovados em 0.1.1030.
- Sem push/deploy ou descarte. TASK-485 trata consolidacao e barreira por dia.
