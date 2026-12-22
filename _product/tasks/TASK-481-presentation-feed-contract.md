# TASK-481 - Contrato publico da apresentacao no feed

Status: em implementacao local; sem ativacao.

## Escopo

Entregar apresentacao real por capacidade explicita do consumidor, preservando
o contrato de posts dos clientes anteriores. Dados publicos do perfil, sem post,
comunidade, votos ou comentarios artificiais. Player e renderizacao seguem na
integracao visual; o cliente atual nao solicita a capacidade ate suporta-la.

## Criterios

- [ ] DTO separado com midia revalidada, bio e autor publico.
- [ ] Rota negocia capacidade sem alterar payload estrito existente.
- [ ] Clientes sem capacidade continuam recebendo somente posts.
- [ ] Testes reais de entrega, ocultacao, indisponibilidade e compatibilidade.
- [ ] Check, build e smoke locais; sem publicacao.

Sem migration, pacote ou env nova. Flags existentes continuam desligadas.
Rollback retira a capacidade do cliente; backend anterior ignora query opcional.
