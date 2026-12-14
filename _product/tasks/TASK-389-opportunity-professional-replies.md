# TASK-389 - Respostas profissionais em Oportunidades

## Escopo

Corrigir o desempate dos posts sem video para usar somente respostas de
psicologos. Comentarios de pacientes, inclusive do autor, nao representam
cobertura profissional. Manter regras existentes de video, texto, janela
temporal e desempates posteriores. Nao alterar a contagem exibida nem Mais comentados.

## Aceite

- [x] Caso de duas mensagens do autor antes da primeira resposta reproduzido em teste.
- [x] Posts sem video ordenados pela quantidade de respostas profissionais.
- [x] Regras de video, elegibilidade temporal e paginacao preservadas.
- [x] Checks do backend aprovados.

## Validacao

Regressoes falham antes da correcao; 32 testes focados e check completo do
backend aprovados. Testes usam a funcao real de ordenacao
com metricas controladas, sem alterar banco ou dados publicados.
Publicacao nao solicitada; commit local em homolog.
