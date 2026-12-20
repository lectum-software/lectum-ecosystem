# TASK-425 - Admissao HTTP de exposicoes

Status: validada localmente; desativada.
Data: 2026-12-20.

## Escopo
Endpoint publico desativado por padrao para snapshots de entregas ja emitidas.
Reutilizar autenticacao opcional, permissao atual e sessao existente sem criar
identidade ou aceitar metadados de entrega escolhidos pelo navegador.

## Criterios
- [x] Flags ausentes recusam coleta sem consultar identidade ou banco.
- [x] Payload estrito; sessao existente e exposicao do visitante obrigatorias.
- [x] Credencial invalida nao vira medicao anonima; sem logs de identidade/tema.
- [x] HTTP real com PostgreSQL local, checks e build backend.

## Deploy e rollback
VIDEO_DISTRIBUTION_EXPOSURES_ENABLED e opcional, false por padrao; tambem exige
VIDEO_DISTRIBUTION_RESULTS_ENABLED e marco persistido. Nao ativar antes de ligar
emissao confiavel do feed e transporte com privacidade. Desligar flag e rollback
seguro, sem apagar exposicoes. Nenhuma migration, dependencia ou UI nova.
Sem push/deploy. Este endpoint nao demonstra que a integracao completa terminou.

## Evidencias locais
- Onze testes focados passaram, zero falhas/ignorados, incluindo HTTP real,
  middleware real e PostgreSQL isolado na porta 55461.
- Reenvio manteve 5000ms; sessao inexistente, sessao vinculada a uma conta,
  credencial invalida, permissao negada e campos extras foram recusados.
- Build backend passou. Aplicacao compilada iniciou com banco isolado:
  /health 200, /ready 200 e rota de exposicoes 204 com coleta desligada.
- Modelo de producao tambem recebe false; seis testes do template passaram.
- Check completo backend passou: 1763 testes, zero falhas, 79 integracoes
  opcionais ignoradas; integracao nova executada separadamente com banco real.
  Biome, dependencias e TypeScript passaram. Checks raiz de versao, tasks, ADRs,
  env, tamanho, encoding, source-safety, segredos, ciclos e diff passaram.
- Banco local de teste encerrado apos smoke. Sem processos necessarios pendentes.
- Versao local 0.1.966. pnpm aninhado ainda alerta Node 24.16 abaixo do minimo
  24.22.1; smoke compilado executou no Node 24.24. Revalidar toolchain antes de
  publicar. Nenhum provider ou banco publicado acessado.
