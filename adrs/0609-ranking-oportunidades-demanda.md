# ADR-0609 - Oportunidades como demanda nao atendida

## Status

Aceito.

## Contexto

A aba profissional `Oportunidades` priorizava menos respostas de psicologos e, em
seguida, menos comentarios totais. Com isso, uma conversa ativa descia no feed mesmo
quando os comentarios demonstravam demanda ainda pouco atendida. A contagem bruta
tambem nao distinguia varias pessoas de repeticoes entre poucos participantes.

## Decisao

Calcular no backend um score de oportunidade antes da paginacao. O score soma:

- recencia do post, com decaimento linear na janela existente de 90 dias;
- ate cinco pacientes distintos, com peso principal de engajamento;
- comentarios adicionais com ganho logaritmico e teto baixo;
- recencia do ultimo comentario de paciente em uma janela de 14 dias.

Cada resposta de psicologo aplica penalidade progressiva, limitada para nao tornar o
score indefinidamente negativo. Empates favorecem menos respostas profissionais,
mais pacientes distintos e, por fim, o post mais recente.

O frontend deixa de recalcular `Oportunidades` sobre as paginas ja carregadas e
preserva a ordem global enviada pela API. As metricas novas sao aditivas e opcionais
no consumidor para manter compatibilidade durante rollout misto.

## Revisao de cobertura (2026-12-05)

Em Oportunidades, a penalidade de 35 pontos por resposta (teto de quatro) e o
desempate passam a considerar psychologist_video_replies_count. Respostas em
texto nao equivalem a cobertura em video. A nova metrica conta respostas nao
excluidas de psicologos verificados e ativos com media_type video e URL nao vazia.
psychologist_replies_count permanece total, preservando os demais consumidores.
O score temporal e de demanda nao muda: nao existe prioridade absoluta de posts
antigos sem video sobre posts recentes com video. Ordenacao anterior a paginacao.
Campo aditivo na resposta; backend apenas, sem migration e sem novo pacote.

## Desempate dos posts com video (2026-12-07)

Nos posts com video, ordenar por quantidade de videos profissionais crescente e,
em seguida, pelo total existente psychologist_replies_count crescente (video e
texto). O score temporal/de demanda permanece como desempate para cobertura igual.
Comparar quantidade de videos antes do total garante uma ordem transitiva mesmo
quando tres posts tem combinacoes diferentes de recencia e cobertura.
Substitui a regra abaixo que mantinha posts com video ordenados apenas pelo score.
Preservar a prioridade e comments.all dos posts sem video, a janela de 90 dias,
os sinais de pacientes e a ordenacao compartilhada anterior a paginacao.
Sem mudanca de contrato, consulta, banco, env ou dependencias. Publicacao funcional
apenas backend; rollback por reversao revisada. Sem deploy automatico.

## Consequencias

### Correcao apos validacao do usuario (2026-12-05)

A revisao anterior apenas penalizava videos no score, permitindo que atividade
e recencia colocassem posts respondidos acima dos sem resposta. Esta regra fica
substituida por grupos explicitos: primeiro ausencia de video profissional; entre
esses posts, comments.all crescente (todas as respostas nao excluidas, incluindo
pacientes e psicologos). Nao usar apenas respostas profissionais nem periodo da UI.
Depois desses criterios, aplicar o score existente e os desempates estaveis.
A janela temporal de 90 dias permanece; recencia nao ultrapassa esses grupos.
Posts com video mantem a ordenacao por score. Ordenar antes de paginar tanto no
feed global quanto na comunidade, usando o comparador compartilhado.
Sem alteracao de contrato ou dados persistidos; somente backend precisa publicar.

Posts novos sem cobertura continuam visiveis, enquanto conversas com demanda coletiva
e pouca atencao profissional podem subir. Repeticoes da mesma pessoa ajudam pouco e
nao equivalem a novos participantes. Nao ha migration, escrita de dados, env ou pacote
novo. Backend e frontend podem ser publicados em qualquer ordem; rollback por reversao
revisada em `homolog`.
