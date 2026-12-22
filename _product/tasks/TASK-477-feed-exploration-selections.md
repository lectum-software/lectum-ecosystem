# TASK-477 - Exploracao por escolhas persistidas

Status: validada localmente; sem ativacao.

## Escopo

Conectar a politica de ate 20% ao feed real. O denominador aprovado e escolha
persistida, nao reproducao qualificada. Proteger as tres primeiras posicoes;
testar dentro do contexto e da faixa de memoria elegiveis, sem mudar a fila.
Sem consolidado elegivel, usar cold-start sem reservar credito extra.

## Criterios

- [x] Classificacao usa as 30 exposicoes qualificadas ja aprovadas.
- [x] Escolha respeita tema, memoria, repeticao e primeiras tres posicoes.
- [x] Contador por profissional e ativacao compartilhado entre feeds.
- [x] Persistencia atomica; retries, retomadas e concorrentes perdedores nao cobram.
- [x] Pulos nao devolvem vaga; selecao nao gera exposicao nem clique.
- [x] Migration expansiva, testes PostgreSQL, checks, build e smoke locais.

Validacao: 324 testes do modulo, sequenciais no PostgreSQL isolado; check raiz,
build backend e smoke compilado /health, /ready e /ping 0.1.1023 aprovados.
Evidencias locais: .tmp/task477-distribution-tests.log,
.tmp/task477-root-check.log e .tmp/task477-backend-build.log.

Tabela agregada sem visitante; nao depende da retencao dos eventos individuais.
Migration deve preceder backend novo. Rollback mantem tabela e flags desligadas;
nao apagar dados. Sem dependencia, variavel, layout ou ativacao nova.
