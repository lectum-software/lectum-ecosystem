# TASK-436 - Conversao real na composicao interna do feed

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Conectar consulta de conversao da TASK-435 ao classificador e compositor interno
da dobra. Preservar fila de profissionais e posicoes dos temas; comparar videos
somente dentro de profissional/contexto. Usar identidade da midia emitida,
nao votos do post nem apenas o ID do post. Sem ativar o feed publico.

## Criterios
- [x] Conversao real suavizada ordena videos originais e respostas.
- [x] Sem referencia/ativacao, preservar ordem recebida sem fabricar evidencia.
- [x] Tema, superficie, troca de midia e portfolio acima de 100 sao tratados.
- [x] Integracao real com catalogo, fila e exclusoes do visitante.
- [x] Checks, build, saude local e ADR; entrega em commit local.

## Validacao
Versao 0.1.977. Integracao PostgreSQL/HTTP: 27 testes, zero skips,
incluindo catalogo real com 101 videos. Politicas: 23 testes, zero skips.
Ambas as rodadas e typecheck executados diretamente em Node 24.24.0.
Check padrao do backend: 1774 passaram, 83 skips, nenhuma falha; scripts
pnpm ainda usam Node 24.16.0, sem alteracao incidental do toolchain.
Build passou; app compilado respondeu 200 em /health, /ready e /ping,
com versao conferida, banco local isolado e sem bootstrap de schedulers.
Guards de raiz e git diff --check passaram. Sem publicacao.

## Limites e operacao
Nao implementa ainda sinais auxiliares completos, reserva atomica de exploracao,
persistencia das dobras ou consolidacao duravel. Empates mantem ordem de entrada.
Limite tecnico de 10000 candidatos por consulta; acima disso erro explicito,
sem truncar catalogo. Nao e limite de videos do profissional nem cota de exposicao.
Sem migration, dependencia, flag, endpoint publico, layout ou permissao nova.
Rollback de codigo. Sem push/deploy/ativacao.
