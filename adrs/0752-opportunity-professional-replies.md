# ADR-0752 - Contagem profissional no desempate de oportunidades

Data: 2026-12-14
Status: Aceito

## Contexto

Posts sem resposta em video eram comparados por comments.all. Duas mensagens
do proprio paciente podiam colocar uma publicacao ainda sem resposta profissional
abaixo de outra ja respondida por um psicologo em texto.

## Decisao

Usar psychologist_replies_count tambem no grupo sem video, reutilizando a metrica
profissional existente. Sem video continua antes de com video. No grupo com video,
permanecem quantidade de videos e total de respostas profissionais como prioridades.
Preservar janela de 90 dias, score temporal/atividade posterior, desempate estavel
e ordenacao anterior a paginacao. Participacao de pacientes nao aumenta a contagem
de cobertura; sinais de atividade em empates permanecem como antes.

## Consequencias

Correcao apenas no backend, sem schema, migrations, dependencias ou configuracao.
Contagem visual de comentarios e modo Mais comentados nao mudam.
Regressoes cobrem mensagens do autor, multiplos periodos, ordem de entrada,
paginacao e menos respostas profissionais apesar de muitos comentarios.
Rollback por reversao do commit; nenhuma alteracao de dados necessaria.
