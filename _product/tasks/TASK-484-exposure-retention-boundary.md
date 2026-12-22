# TASK-484 - Fechamento da escrita de exposicoes antigas

Status: planejada; sem descarte ou ativacao.

## Escopo

Aplicar a janela aprovada de 90 dias tambem a novas medicoes de uma entrega.
Uma aba antiga nao pode reabrir os eventos que serao consolidados. Validar
novamente dentro das transacoes que gravam reproducao, visita, acao e origem
de contato. O contato continua funcionando sem atribuicao expirada.

## Criterios

- [ ] Limite temporal unico, testado antes, no instante e depois de 90 dias.
- [ ] Heartbeat, fechamento, visita e acao recusam entrega expirada.
- [ ] Atribuicao expirada nao impede contato nem altera deduplicacao vitalicia.
- [ ] Escrita revalida validade depois de adquirir locks de concorrencia.
- [ ] Preferencias, memoria minima, fila e eventos existentes permanecem intactos.
- [ ] Testes PostgreSQL isolados, check, build e smoke de saude aprovados.

## Operacao

Sem job de limpeza nesta etapa. Consolidacao final e descarte atomico dependem
tambem da preservacao da atribuicao minima de conversao e dos leitores.
Sem schema/env/dependencia nova. Flags existentes continuam desligadas.
Rollback de codigo nao requer restaurar dados, pois nenhum evento sera apagado.
