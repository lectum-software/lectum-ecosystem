# TASK-466 - Reinicio do aprendizado do funil

Status: contrato backend validado localmente; interface ainda pendente, sem publicacao.

## Escopo

Contrato real para limpar o estado pessoal aprendido pelo funil, inclusive
visitante verificado. Preservar escolhas explicitas, evidencias estatisticas e
deduplicacao de contatos. Nao equivale a apagar eventos brutos de 90 dias.
Interface e reinicio dos controladores serao conectados apos validar o contrato.

## Criterios de aceite

- [x] Conta e visitante so reiniciam o proprio estado; credencial invalida nao vira visitante.
- [x] Todos os contextos sao encerrados; chamadas antigas nao reabrem o estado.
- [x] Preferencias, exposicoes e contatos permanecem intactos.
- [x] Limpeza continua disponivel apos recusar medicao, sem conceder permissao.
- [x] Testes PostgreSQL/HTTP, checks e build locais.

Sem schema, migration, dependencia, env ou ativacao nova.

Validacoes: 6 testes reais de reset PostgreSQL/HTTP, 6 de identidade/consentimento,
68 regressoes reais do funil sem skips; check raiz integral em
.tmp/task466-root-check.log e build em .tmp/task466-backend-build.log aprovados.
Smoke compilado local: health/ready/ping 200, reset sem identidade 401.
Primeira tentativa isolada de typecheck faltou DATABASE_URL; reexecutada com
o banco local isolado, sem editar env do produto. Sem push/deploy.
