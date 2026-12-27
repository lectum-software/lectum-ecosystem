# ADR-0768 - Ordenacao contextual independente de medicao

Status: aceita e implementada localmente; sem publicacao.

## Decisao
Os endpoints paginados de posts consultam a fila global e o desempenho agregado
quando o feed Em destaque esta ativo. A consulta nao recebe identidade de medicao
nem cria estado de navegacao. A elegibilidade usa o mesmo catalogo validado de
videos originais e respostas, inclusive respostas aninhadas.

A politica pura de dobras reutiliza a reserva de no maximo um iniciante e os
temas explicitos. Na API de posts, cada post aparece uma vez com o video escolhido;
os demais posts permanecem no retorno. O algoritmo individual com repeticoes,
exploracao medida e continuidade de interesse permanece no fluxo com permissao.

## Consequencias
Recusar medicao nao retorna obrigatoriamente ao ranking por votos do post.
Tambem nao autoriza medir uma visita anonimamente por outro caminho. Recarregar
pode mostrar novamente os mesmos videos: nao existe memoria de visualizacao
nesse modo. A fila pode mudar entre paginas se outros visitantes gerarem resultados,
como em qualquer listagem viva; nao criamos snapshot persistido de visitante.

Sem mudanca de schema, permissao, contrato publico ou configuracao obrigatoria.
Flag desligada ou ativacao ausente preservam o ranking anterior. Nenhum deploy.
