# TASK-424 - Coletor de reproducao qualificada no navegador

Status: validada localmente; conexao ao feed pendente.
Data: 2026-12-20.

## Escopo
Coletor independente da telemetria legada, com snapshots cumulativos para o
contrato de exposicoes. Sem rede, armazenamento, UI, flags ou coleta habilitada.

## Criterios
- [x] Reproducao efetiva, 80% visivel, sem pausa, buffering, seek ou aba oculta.
- [x] Snapshots monotonicamente compactados, limite de 1000 intervalos.
- [x] Revogacao de permissao encerra observadores e descarta evidencia.
- [x] Testes do acumulador e adaptador DOM, check frontend.

## Limites e deploy
Consumidor deve fornecer permissao vigente, desfazer binding em troca de conta
e vincular a entrega emitida pelo servidor. Instante local inicia na montagem,
posterior a emissao, evitando depender de sincronizacao dos relogios.
Visibilidade geometrica nao prova atencao nem detecta toda sobreposicao visual.
Sem garantia contra navegador adulterado. Coleta publica e transporte continuam
pendentes. Nao altera analytics legada. Rollback remove modulo sem apagar dados.
Sem migracao, dependencia ou variavel nova; sem push/deploy.

## Evidencias
- Seis testes unitarios passaram, integrados ao check frontend. Incluem replay
  de snapshot, interrupcoes, velocidade, saturacao, revogacao e retorno a pagina.
- Chrome headless isolado via Playwright, com video real de canvas.captureStream:
  4973ms visiveis; total permaneceu 4973ms fora da tela e apos revogacao.
  Navegador sem rede e sem sessao pessoal. Chromium bundled ausente; usado Chrome
  instalado em contexto temporario, sem instalar dependencias.
- Frontend check passou (Biome, ESLint, TypeScript e suites existentes), sem
  alterar layouts/rotas. Build nao repetido nesta etapa de modulo nao conectado.
- Checks de versao, tasks, ADRs, tamanho, encoding, source-safety, segredos,
  ciclos e diff passaram. Versao local 0.1.965. pnpm aninhado ainda sinaliza Node
  24.16 abaixo do minimo 24.22.1; revalidar runtime antes da publicacao.
- Publicacao, API HTTP e consumer do feed nao executados nesta etapa.
