# Distribuicao de videos - roteiro de publicacao

Estado: preparacao local. Este documento nao autoriza push, deploy ou ativacao.

## Antes de publicar

- Revisar TASK-406, SPEC-VIDEO-DISTRIBUTION e ADR-0767; layouts ja aprovados.
- Exigir check raiz, testes PostgreSQL de distribuicao, builds backend/frontend
  e smoke local. Registrar versao e resultados, sem confundir teste com producao.
- Confirmar nos provedores que autodeploys de homologacao estao desativados.
- Obter autorizacao de publicacao; PR revisado homolog -> main, checks obrigatorios.
- Preservar as quatro aplicacoes separadas e conferir migrations pendentes no
  ambiente destino. Backup e procedimento de restauracao devem estar disponiveis.

## Preparacao com algoritmo desligado

1. Aplicar migrations expansivas pelo fluxo existente de migrate deploy, nunca
   db push, reset ou seed. Manter colunas/tabelas novas em eventual rollback.
2. Publicar backend e conferir /health, /ready e /ping. Publicar frontend e
   conferir /version e navegacao. Admin/video somente conforme diff revisado.
3. Manter desligados em TODAS as instancias os seis gates abaixo. A verificacao
   do comando cobre apenas o ambiente do seu processo, nao outros containers:

   - VIDEO_DISTRIBUTION_RESULTS_ENABLED
   - VIDEO_DISTRIBUTION_RETENTION_ENABLED
   - VIDEO_DISTRIBUTION_EXPOSURES_ENABLED
   - VIDEO_DISTRIBUTION_FEED_ENABLED
   - VIDEO_DISTRIBUTION_DIRECTORY_ENABLED
   - VIDEO_DISTRIBUTION_POST_ENABLED

4. No diretorio backend do artefato compilado, consultar sem gravar:

   `node dist/operations/video-distribution/initialize.js`

   Sem marco, retorna inspected/eligible. Com marco, retorna already_initialized,
   data e total inscritos; nao sorteia novamente. Nao imprime dados de visitantes.

5. Somente com aprovacao de ativacao, quantidade conferida e gates ainda off:

   `node dist/operations/video-distribution/initialize.js --apply --confirm=global-v1 --expected-count N`

   Substituir N pelo total elegivel da consulta, positivo. Divergencia aborta;
   consultar novamente e investigar, nao trocar o numero automaticamente.
   Confirmar o marco com nova consulta. Chamadas concorrentes nao recriam a ordem.
   A contagem nao e um hash do catalogo: mudancas de identidade com igual total
   nao sao detectadas. Elegibilidade e revalidada pelo fluxo de entrega e entrada
   posterior, sem promessa de snapshot imutavel durante publicacoes concorrentes.

## Ativacao e verificacao

- Ligar resultados e exposicoes antes das superficies dependentes; conferir
  saude entre alteracoes. Ligar feed, diretorio e post no rollout aprovado.
- Ligar retencao somente apos verificar consolidacao e seu inventario existente;
  ela descarta detalhes vencidos, nunca posts/videos, preservando resumos e saldos.
- Conferir conta com permissao e visitante sem permissao: recusa nao gera
  historico comportamental; tema escolhido nao concede consentimento.
- Conferir resposta original, resposta de comunidade e apresentacao; destaque
  permanece primeiro ao abrir post, reels e retorno preservam continuidade.
- Conferir contato pela confirmacao da modal e retorno: retirar somente o
  profissional contatado do fluxo pessoal, mantendo interesse pelos demais.
  Nao disparar contatos reais nem inflar resultados para testar em producao.
- Monitorar erros, latencia, diversidade e cliques unicos. Cliques nao comprovam
  envio de mensagem nem consulta. Segmentos internos nao penalizam profissionais.

## Reversao

Desligar gates das superficies para voltar ao fluxo anterior; desligar exposicoes,
resultados e retencao se houver suspeita de escrita incorreta. Conferir todas as
instancias e a saude antes de reativar. Nao excluir marco, posicoes, contatos,
preferencias, resumos, posts ou videos. Nao executar initialize para reiniciar
contadores. Investigar a causa e preservar evidencias sem exportar dados pessoais.
