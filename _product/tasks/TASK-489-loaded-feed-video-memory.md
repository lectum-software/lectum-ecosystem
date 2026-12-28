# TASK-489 - Memoria na retomada da dobra carregada

Status: validada localmente; sem ativacao.

## Escopo

Reconhecer videos consumidos nesta visita quando a dobra ja estava carregada.
Retirar apenas a entrega consumida, sem confundir com contato ao profissional,
sem gasto de segunda chance e sem bloquear a continuacao por observacao pendente.
Preservar o video atual durante reproducao e os interesses dos demais membros.
Historico anterior a visita continua reordenando, nao excluindo o catalogo.

## Criterios

- [x] Contrato aditivo distingue retirada do video e contato ao profissional.
- [x] Retomada e avanco consultam a mesma evidencia validada de memoria.
- [x] Entrega retirada nao trava a dobra nem inventa medicao ou rejeicao.
- [x] Video atual e handoff inline/reels preservam reproducao.
- [x] Interesse anterior, identidade, reset e permissao permanecem respeitados.
- [x] Testes locais de banco, cliente, concorrencia e compatibilidade registrados.

## Operacao

Sem ativacao, novo layout, pacote ou acesso produtivo. Nenhum video removido do
catalogo. Sem assumir equivalencia entre republicacoes em posts diferentes.
TASK-490 pertence a outro trabalho e nao integra este escopo.

## Evidencias locais

88 testes HTTP/PostgreSQL/memoria passaram; 82 da suite principal repetidos apos
ajuste de limpeza. 68 testes frontend iniciais e 79 focados apos revisao passaram.
Regressao de passagem reels para inline falhou antes da correcao e passou depois.
Passagem libera protecao mesmo com observacao ja finalizada; replay a readquire.
Pausa, menu e handoff sem passagem preservam protecao e posicao.
Testes de browser usam modulos reais com transporte isolado, nao E2E integral Next.
Check raiz completo, builds backend/frontend e smoke local passaram.
Regressao completa da distribuicao: 367 testes com PostgreSQL, zero skips.
Artefatos compilados e smoke health/ready/ping 200 em 0.1.1031; bumps seguintes
identificam commits locais, sem ativacao ou publicacao de novos artefatos.

Interesse positivo de outra exposicao nao e copiado automaticamente para a dobra
original. Retirada por memoria e neutra e preserva interesse anterior; visto nao
e convertido em interesse. Essa limitacao precisa constar da auditoria global.
