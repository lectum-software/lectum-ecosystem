# ADR-0767 - Distribuicao por profissional e personalizacao contextual

Data: 2026-12-19.
Status: proposta tecnica baseada em requisitos aprovados; ativacao pendente.
Relacionados: TASK-406, TASK-405, VIDEO-DISTRIBUTION-SPEC.

## Contexto

O destaque por votos e a ordenacao atual nao atendem a distribuicao comercial por
resultados nem a continuidade entre feed, reels e diretorio.
A conversa substituiu varias propostas de lotes, pesos e exclusao por idade.
E necessario manter uma fonte unica sem transformar parametros nao confirmados
em regras aprovadas.

## Decisao

Usar a [especificacao consolidada](../_product/tasks/VIDEO-DISTRIBUTION-SPEC.md).
Separar:
1. fila comercial global do profissional e registro idempotente de resultados;
2. selecao contextual de conteudo elegivel;
3. interesse/historico/preferencias do visitante;
4. apresentacao visual e continuidade da navegacao.

A fila global nao depende de apagar conteudo consumido. Ocultacao explicita e
moderacao sao filtros diferentes de uma penalidade de ordenacao.
Apresentacao no feed e uma unidade de recomendacao, nao um post ficticio gravado.
Modelos de conversao/retencao nao determinam diagnostico clinico.

## Reuso e limites

Reutilizar os componentes de contato/aviso e os eventos existentes quando
compativeis. Auditar antes de criar um tracking paralelo.
O aprendizado automatico solicitado nao autoriza remover gates atuais de
privacidade nem exportar interesses sensiveis a plataformas publicitarias.
Identidade anonima nao equivale a pessoa identificavel eternamente.

## Consequencias

Motor testavel fora de rotas/componentes; migracoes expansivas; eventos
idempotentes; compartilhamento de estado entre superficies; snapshots estaveis;
parametros versionados e observaveis; fallback sem quebra de ocultacoes.
Mais complexidade que um score unico, mas responsabilidades auditaveis.
Nao ha pacote novo nem ativacao automatica. A etapa local adiciona tabelas
distribution_activations e distribution_initial_positions, sem alterar tabelas
de contatos nem importar resultados historicos. A data e as posicoes sao
gravadas atomicamente: insert unico concorrente escolhe um vencedor, e as demais
tentativas leem a mesma ordem. Falha na insercao das posicoes reverte a ativacao.
Profissionais excluidos removem sua posicao por FK; os demais nao sao renumerados.
O repositorio e interno e recebe candidatos ja validados pelo futuro integrador.
Nao existe rota publica ou chamada no startup para ativar o algoritmo.

## Implantacao e rollback

As politicas de retencao e atribuicao permanecem puras e separadas do saldo:
15s efetivos com metade do conteudo ou 60s efetivos qualificam interesse,
com 80% visivel. Tempo de sessao e trechos unicos de midia sao medidas distintas.
Intervalos precisam ser admitidos pelo servidor e separados em seeks/pausas;
a politica nao torna confiavel um payload arbitrario do navegador.
Contato pelo perfil usa a ultima entrada verificavel por video em ate 24h.
Visita ao perfil pelo video tambem qualifica interesse na observacao atual,
independentemente de retencao. Nao reutilizar essa visita nas dobras seguintes:
a janela de atribuicao de conversao e diferente da observacao de interesse.
Expirar atribuicao nao descarta o resultado comercial. Identidades e propriedade
do video devem ser validadas na integracao; ainda nao ha consumidor HTTP dessas
politicas. Mesmo timestamp usa ID de evento como desempate deterministico.

Backend aditivo precede consumidores novos. Validar localmente, sem dados
produtivos. Manter desativacao operacional do ranking novo sem apagar preferencias
nem saldos. Configuracao e migracoes concretas serao documentadas nas etapas
de implementacao. Nenhum deploy autorizado por esta consolidacao.
Aplicar a migration expansiva antes de integrar consumidores. Rollback do codigo
mantem as tabelas e dados, sem apagar a largada ou sortear novamente.
