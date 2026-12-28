# TASK-480 - Apresentacao na selecao interna do feed

Status: validada localmente; sem ativacao.

## Escopo

Conectar apresentacao real ao terceiro encontro com interesse, ocupando a vaga
do proprio profissional. Persistir entrega sem post artificial. Habilitacao
interna explicita e desligada por padrao; contrato publico permanece apenas
com posts ate a integracao visual posterior.

## Criterios

- [x] Duas dobras com interesse antes da apresentacao, com catalogo revalidado.
- [x] Entrega, memoria e retomada persistem sem post/comunidade ficticios.
- [x] Apresentacao nao gasta exploracao de respostas nem altera fila por si.
- [x] Contrato publico antigo nao recebe o novo tipo inadvertidamente.
- [x] Migration aditiva aplicada apenas no PostgreSQL isolado.
- [x] Testes reais, checks, build e smoke locais.

Migration torna post_id anulavel; nenhum backfill necessario. Publicar schema
antes do novo backend. Rollback desliga selecao e preserva a coluna anulavel,
sem apagar entregas; o leitor anterior rejeita snapshots de tipo desconhecido.
Nenhum pacote, segredo, env obrigatoria ou layout novo nesta etapa.

Validacoes: 335 testes do modulo em PostgreSQL real, sem skips;
typecheck, build e smoke compilado /health, /ready, /ping 0.1.1026 aprovados.
Check raiz integral aprovado (.tmp/task480-root-check-retry.log). A primeira
execucao teve um timeout no teste existente de autenticacao opcional; repeticao
isolada e check integral passaram sem alterar teste, codigo ou timeout.
Integracao publica e visual ainda pendente. Sem push/deploy.
