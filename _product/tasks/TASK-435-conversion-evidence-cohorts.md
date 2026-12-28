# TASK-435 - Consulta de conversao por video e contexto

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Consultar exposicoes e resultados unicos persistidos, preservando a origem
canonica do primeiro contato. Referencia exclui todos os videos candidatos.
Oportunidade e a uniao de exposicao qualificada e entrega que converteu antes
dos cinco segundos. Exposicoes qualificadas continuam separadas.

## Criterios
- [x] Consulta consistente por ativacao, contexto, profissional e periodo.
- [x] Clique direto e via perfil usam somente a origem canonica do ledger.
- [x] Repeticoes, contatos sem origem e dados fora do periodo nao inflam taxas.
- [x] Testes PostgreSQL reais, checks e documentacao.

## Validacao
Oito testes novos em PostgreSQL real, sem skips, e 21 testes na rodada conjunta
de conversao, origem e retencao. Fixtures isoladas no banco local 55461 e removidas.
Check backend: 1774 passaram, 83 skips opt-in, nenhuma falha. Build aprovado.
Guards raiz e check de versao aprovados. Versao 0.1.976.
Smoke do app compilado sem bootstrap de schedulers: /health, /ready e /ping 200.
Integracao, typecheck e suite integral (1774 passaram, 83 skips) tambem
repetidos diretamente com Node 24.24.0 suportado;
pnpm ainda reporta Node 24.16.0 nos scripts aninhados. Nenhuma troca de toolchain.

## Riscos e limites
Consulta interna somente leitura, sem endpoint, flag, migration ou layout novo.
Nao e consolidacao duravel: nao autoriza apagar dados brutos apos 90 dias.
Integracao com classificador publico e demais sinais auxiliares permanece pendente.
Sem push/deploy. Rollback de codigo; sem acao operacional ou dependencia nova.
