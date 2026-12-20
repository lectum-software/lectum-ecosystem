# TASK-419 - Candidatos do feed por profissional

Status: validada localmente; sem publicacao.
Data: 2026-12-20.

## Escopo
Preparar o catalogo real de videos para a montagem das dobras: escolher o
profissional antes do post, sem usar engajamento do post como filtro de entrada.
Consulta interna paginada por profissional e tipo (original/resposta), com
filtro opcional de comunidade. Nao ativa o feed adaptativo nesta etapa.

## Criterios
- [x] Posts originais e respostas, inclusive antigas, com identidade de midia.
- [x] Comunidade, autor, verificacao, ancestralidade e assets validados.
- [x] Paginacao keyset independente por tipo, inclusive paginas sem elegiveis.
- [x] Testes locais, checks e build; nenhum provider remoto ou dado produtivo.

## Limites
Sem schema, permissao, tracking ou layout novo. O consumidor deve percorrer
as paginas antes de concluir que o profissional nao tem videos. O catalogo
nao escolhe o melhor video nem aplica interesses; evidencia/ranking e integracao
com o motor de dobras continuam como etapas seguintes. Revalidar na entrega.

## Evidencias
- PostgreSQL isolado em 127.0.0.1:55461: oito testes passaram, nenhum ignorado.
  Dados de teste removidos e instancia local encerrada ao terminar.
- Backend Biome, dependencias de runtime, TypeScript e build passaram.
- Suite geral: 1746 passaram, 78 integracoes opcionais ignoradas e um timeout
  no teste preexistente optional-auth-failure. Reexecucao isolada: passou.
- Checks de versao, tasks, ADRs, tamanho, encoding, source-safety, ciclos,
  segredos e diff passaram. Sem mudanca de UI, sem teste visual necessario.
- pnpm aninhado ainda usa Node 24.16 e alerta minimo 24.22.1; revalidar runtime
  suportado antes da publicacao. Nenhuma flag ativada ou endpoint novo.
- Versao local 0.1.960. Nao houve push/deploy. O algoritmo completo segue parcial.
