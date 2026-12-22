# TASK-482 - Apresentacao no feed e reels reais

Status: validada localmente; sem ativacao.

## Escopo

Integrar o DTO negociado da TASK-481 ao cliente, ao card aprovado e ao reels.
Usar layout real mobile-first da Lectum: foto/nome/selo/Favoritar, titulo de
saudacao, bio expansivel e video real. Sem rotulo Apresentacao, comunidade ou
post artificiais, votos/comentarios inventados ou Ver mais respostas.

## Criterios

- [x] Parser e entrega aceitam apresentacao sem quebrar posts antigos.
- [x] Card segue preview aprovado e componentes/tipografia existentes.
- [x] Reels mistura apresentacao e respostas na ordem recebida.
- [x] Medicao e perfil/WhatsApp/favorito usam exposicao real e consentimento.
- [x] Retorno, revogacao e indisponibilidade nao ressuscitam video obsoleto.
- [x] Testes, checks, builds e verificacao visual celular/desktop locais.

Referencia aprovada: out/content-preferences-preview/introduction-post.html.
Builder MCP indisponivel neste ambiente; usar preview aprovado e componentes
reais, sem inventar nova familia visual. Sem migration/env/pacote novos.
Capacidade presentation=v1 solicitada com os consumidores de feed e reels
integrados. Rollback remove capacidade; flags de ativacao continuam desligadas.

## Evidencias locais

- Contrato, sessao, seletor e fila React exercitam a uniao, revalidacao e pruning.
- Chrome real 390/1440, API compilada e PostgreSQL isolado: interesse nas duas
  primeiras dobras, apresentacao na terceira, card, reels com midia reproduzindo
  e fechamento passaram. Sem overflow horizontal ou excecao JavaScript.
- Fixture temporaria removida no finally; nenhuma conexao a producao.
- Check integral do frontend e build 0.1.1028 aprovados. Build exige limite local
  de heap de 4096 MB; primeira tentativa com 2048 MB esgotou memoria. Nenhuma
  configuracao de producao foi alterada. Check raiz integral aprovado; suites de
  integracao condicionais nao relacionadas mantiveram seus skips existentes.
- Sem push/deploy.
