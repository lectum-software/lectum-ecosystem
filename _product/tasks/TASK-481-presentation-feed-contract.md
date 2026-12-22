# TASK-481 - Contrato publico da apresentacao no feed

Status: validada localmente; sem ativacao.

## Escopo

Entregar apresentacao real por capacidade explicita do consumidor, preservando
o contrato de posts dos clientes anteriores. Dados publicos do perfil, sem post,
comunidade, votos ou comentarios artificiais. Player e renderizacao seguem na
integracao visual; o cliente atual nao solicita a capacidade ate suporta-la.

## Criterios

- [x] DTO separado com midia revalidada, bio e autor publico.
- [x] Rota negocia capacidade sem alterar payload estrito existente.
- [x] Clientes sem capacidade continuam recebendo somente posts.
- [x] Testes reais de entrega, ocultacao, indisponibilidade e compatibilidade.
- [x] Check, build e smoke locais; sem publicacao.

Sem migration, pacote ou env nova. Flags existentes continuam desligadas.
Rollback retira a capacidade do cliente; backend anterior ignora query opcional.

87 testes focados e 336 testes do modulo em PostgreSQL real passaram, sem skips.
Incluem requisicoes HTTP em home/comunidade, query ausente/desconhecida/repetida,
ordem de entrega, perfil ocultado, midia substituida e indisponivel, sem expor
campos privados nem fabricar post. Versao local 0.1.1027; check raiz e build
backend aprovados. Smoke compilado: health, ready e ping 200; feed desativado
204. Sem push/deploy. Integracao visual continua na TASK-482.
