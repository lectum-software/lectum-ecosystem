# TASK-482 - Apresentacao no feed e reels reais

Status: em implementacao local; sem ativacao.

## Escopo

Integrar o DTO negociado da TASK-481 ao cliente, ao card aprovado e ao reels.
Usar layout real mobile-first da Lectum: foto/nome/selo/Favoritar, titulo de
saudacao, bio expansivel e video real. Sem rotulo Apresentacao, comunidade ou
post artificiais, votos/comentarios inventados ou Ver mais respostas.

## Criterios

- [ ] Parser e entrega aceitam apresentacao sem quebrar posts antigos.
- [ ] Card segue preview aprovado e componentes/tipografia existentes.
- [ ] Reels mistura apresentacao e respostas na ordem recebida.
- [ ] Medicao e perfil/WhatsApp/favorito usam exposicao real e consentimento.
- [ ] Retorno, revogacao e indisponibilidade nao ressuscitam video obsoleto.
- [ ] Testes, checks, builds e verificacao visual celular/desktop locais.

Referencia aprovada: out/content-preferences-preview/introduction-post.html.
Builder MCP indisponivel neste ambiente; usar preview aprovado e componentes
reais, sem inventar nova familia visual. Sem migration/env/pacote novos.
Capacidade presentation=v1 sera solicitada somente com todos consumidores
integrados. Rollback remove capacidade; flags de ativacao continuam desligadas.
