# TASK-423 - Emissao e admissao de exposicoes

Status: validada localmente; integracao publica pendente.
Data: 2026-12-20.

## Escopo
Emitir exposicao persistida a partir de entrega confiavel, revalidando o catalogo.
Admitir snapshot somente por ID ja emitido, com visitante vinculado. Manter
fingerprint da midia para impedir que troca de video herde medicao antiga.

## Criterios
- [x] Consulta pontual reutiliza todos os gates do catalogo.
- [x] Emissao idempotente e sem identidade escolhida pelo payload de reproducao.
- [x] Snapshot rejeita campos extras, outro visitante e conteudo indisponivel.
- [x] Testes com PostgreSQL real e checks/build locais.

## Limites
Servico interno ainda nao montado em rota publica. O emissor exige IDs estaveis
gerados na entrega do feed, nao recebidos do navegador. Adaptador HTTP, emissor
do feed e tracker de reproducao ainda pendentes. Sem migracao, flag, UI ou
coleta habilitada. Sem publicacao. Rollback remove servico sem apagar registros.

## Evidencias
- 14 testes focados passaram, nenhum ignorado, incluindo catalogo, persistencia,
  concorrencia de emissao e revalidacao com PostgreSQL local isolado.
- Testado video substituido, asset em processamento, ancestral removido, tema
  alterado, visitante diferente, permissao revogada, snapshot futuro e restart.
- Backend check passou: Biome, dependencias e TypeScript; 1763 testes passaram,
  zero falhas e 79 integracoes opcionais ignoradas. Integracoes novas executadas
  separadamente com banco real. Build passou.
- Versao, tasks, ADRs, tamanho, ciclos, encoding, source-safety, segredos e diff
  passaram. Sem UI alterada ou smoke HTTP/browser nesta etapa interna.
- Versao local 0.1.964. pnpm aninhado alerta Node 24.16 abaixo do minimo 24.22.1;
  revalidar runtime suportado antes da publicacao. Sem push/deploy.
