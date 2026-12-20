# TASK-418 - Ordem da fila na discussao

Status: validada localmente; sem publicacao.
Data: 2026-12-20.

## Escopo
Preservar o video de origem e ordenar as outras respostas profissionais pela
fila global ao abrir o post. Congelar a ordem durante a paginacao e compartilhar
o snapshot com reels da discussao. Nao desmontar arvores de comentarios.

## Criterios
- [x] Destaque do feed transportado e priorizado se ainda elegivel.
- [x] Fila aplicada antes de paginar respostas, sem alterar filhos.
- [x] Snapshot estavel, limitado; respostas removidas nao deslocam paginas.
- [x] Reels reutilizam a ordem profissional e preservam o video explicitamente aberto.
- [x] Compatibilidade com consumidores e servidores anteriores.
- [x] Testes, checks e builds locais; ressalvas abaixo.

## Operacao
Sem schema ou dependencia nova. VIDEO_DISTRIBUTION_POST_ENABLED e opcional,
false por padrao; exige tambem RESULTS_ENABLED e marco persistido.
Sem push/deploy. Rollback desativa a flag; snapshots em curso preservam a ordem.
Snapshots locais ao processo expiram explicitamente; reinicio exige reabrir.
Layout existente preservado, Builder indisponivel. Algoritmo completo pendente.

## Evidencias
- Frontend check completo passou (Biome, ESLint, TypeScript e todas as suites).
- Checks de versao, tasks, ADRs, tamanho, ciclos, encoding, source-safety,
  envs, segredos e diff passaram.
- Dominio/snapshot e repositorio de reels: 18 testes passaram.
- Hook de snapshot em React/Chrome: refetch, troca de post, erro e reabertura passaram.
- Queue React/Chrome: 43 testes passaram; contrato de token repetido apos ajuste:
  compartilhado apenas na primeira pagina do post original, nao no seguinte.
- Builds frontend e backend passaram; versao 0.1.959.
- Backend check: 1745 passaram, 77 integracoes opcionais puladas, duas falhas.
  Template de producao corrigido; teste de autenticacao teve timeout sob carga.
  Reexecucao isolada dos dois arquivos: 7 passaram, nenhuma falha.
- Runtime pnpm aninhado ainda avisa Node 24.16 abaixo do minimo 24.22.1.
  Revalidar em runtime suportado antes da publicacao.
- Testes de componente isolam HTTP; nao comprovam o funil adaptativo completo
  contra API/DB reais. Nao houve teste em producao nem ativacao de flags.

