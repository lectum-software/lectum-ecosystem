# TASK-478 - Continuidade entre visitas sem ID anterior

Status: validada localmente; sem ativacao.

## Escopo

Recuperar o fluxo valido mais recente do mesmo titular, ativacao e contexto
quando uma nova visita nao fornece previousStateId. Usar o reinicio existente:
preservar interesse, reavaliar contatos/catalogo e recomecar entregas sem excluir
videos vistos. ID anterior explicito continua tendo precedencia, sem fallback
para contexto ou pessoa diferente. Nao unir identidades desconhecidas.

## Criterios

- [x] Recuperacao deterministica, privada e limitada ao contexto.
- [x] Novo fluxo preserva interesse e segunda chance sem fabricar observacao.
- [x] Contatados continuam excluidos; demais interessados permanecem.
- [x] Recusa, expiracao, reset e origem alterada nao restauram progresso antigo.
- [x] PostgreSQL real, check raiz, build e smoke locais.

325 testes do modulo (78 no fluxo integrado), check raiz, build backend e
smoke compilado /health, /ready e /ping 0.1.1024 aprovados. Evidencias locais:
.tmp/task478-distribution-tests.log, .tmp/task478-feed-tests.log,
.tmp/task478-root-check.log e .tmp/task478-backend-build.log.

Sem migration, dependencia, variavel ou layout novo. Flags permanecem desligadas.
Rollback pelo backend anterior; snapshots continuam compativeis. Sem push/deploy.
