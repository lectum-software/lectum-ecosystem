# TASK-407 - Nucleo e largada persistente da distribuicao

| Campo | Valor |
| --- | --- |
| Status | Validada localmente; sem ativacao |
| Data | 2026-12-19 |
| Dependencia | TASK-406 e ADR-0767 |

## Escopo

Primeira etapa tecnica da TASK-406: politicas puras de resultados/dobras e
persistencia atomica do sorteio inicial aprovado. Nao integra telas ou tracking.

## Aceite

- [x] Reserva inicial de no maximo uma vaga nova sem deslocar interesse.
- [x] Contadores iniciam do zero no marco de ativacao sem apagar o historico.
- [x] Sorteio unico sem duplicar chances por quantidade de videos.
- [x] Data e ordem persistidas juntas, sem ativacao automatica no startup.
- [x] Migration expansiva aplicada por db:migrate em PostgreSQL local isolado.
- [x] Oito ativacoes concorrentes, retry, reconexao e rollback testados no banco.
- [x] Check e build do backend com configuracao exclusivamente local.
- [x] Validacoes documentais; etapa preparada para commit local sem push.

## Limites

O repositorio interno recebe elegiveis validados pelo futuro integrador.
Nao altera ordenacao produtiva, nao inicia jobs, nao grava resultados novos
em producao, nao cria endpoints publicos. Identidade, medicao, persistencia de
resultados e integracao visual seguem na TASK-406. A politica pura ja ordena
a fila pela conclusao de rodadas de tres contatos e aplica exposicao de 5s/80%.

## Evidencias

- Backend check: 1692 testes aprovados, zero falhas, 71 condicionais ignorados.
- Build backend e geracao Prisma aprovados.
- Teste PostgreSQL real: oito inicializacoes concorrentes, rollback, retry e
  reconexao preservando o sorteio.
- Suite especifica do dominio: 34 testes aprovados.
- Verificacoes de tasks, ADRs, encoding e source-safety aprovadas.
- Primeira tentativa do check tinha JWT local ausente e um timeout; repeticao
  com configuracao descartavel e sem build concorrente passou sem alterar testes.

## Operacao

Migration 20261220014452_distribution_initial_activation adiciona duas tabelas.
O rollback do codigo conserva essas tabelas; nao apagar o marco nem refazer o
sorteio. Nenhuma variavel nova obrigatoria e nenhum pacote novo.
Banco de teste: somente loopback, porta 55461, lectum_distribution_test.
