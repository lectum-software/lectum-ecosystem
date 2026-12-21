# TASK-459 - Ocultacao de profissionais no fallback

Status: validada localmente; sem ativacao.

## Escopo

Aplicar preferencias autenticadas de profissionais ocultos ao feed em destaque
sem medicao e aos avatares auxiliares. Preservar outros respondentes do post,
contagem/paginacao e isolamento entre visitantes. Nao alterar fila comercial.

## Criterios de aceite

- [x] Posts originais e respostas ocultados antes do ranking e paginacao.
- [x] Outros respondentes continuam elegiveis, sem mutar o catalogo original.
- [x] Avatares auxiliares respeitam ocultacao no fallback e feed adaptativo.
- [x] Restauracao e isolamento de contas/visitantes verificados em PostgreSQL.
- [x] Testes, checks e build backend aprovados.

## Evidencias locais

- Oito testes focados de filtro, consulta e HTTP/PostgreSQL, sem skips.
- 68 testes integrados do fluxo, incluindo cliente frontend real, sem skips.
- `pnpm check` completo e build backend aprovados.
- Backend compilado: health/ready/ping 200; preferencias privadas 401 sem login.
- Logs: `.tmp/task459-fallback-tests.log`, `.tmp/task459-flow-tests.log`,
  `.tmp/task459-check.log` e `.tmp/task459-backend-build.log`.

## Operacao

Escolha explicita nao exige permissao de medicao. Busca deliberada, seguindo
e consultas diretas ao post conservam seus contratos; nao se trata de bloqueio
de acesso. Sem migracao, dependencia ou flag nova. Sem push/deploy.
