# TASK-392 - Publicacao com nome e foto opcional

## Escopo

Permitir foto vazia para autores com nome, usando as iniciais nativas da Lectum. Preservar anonimato, validacao de fotos preenchidas, revisoes e idempotencia.

## Aceite

- [x] Apps Script aceita nome sem foto sem acessar o Drive para a foto.
- [x] Ponte e servidor publicam nome com avatar nulo; identidade interna nao aparece.
- [x] Fotos preenchidas continuam validadas; anonimato preservado.
- [x] Testes, build e smoke local isolado aprovados.

## Rollout

Backend primeiro, depois nova versao da mesma implantacao Apps Script. Sem migrations, novas variaveis, permissoes ou alteracao visual. Nao reinstalar gatilhos. Risco: backend antigo rejeita foto vazia; manter ordem de rollout. Rollback: pausar processamento e reconciliar itens sem foto antes de voltar a versao anterior. Publicacao remota pendente.

## Evidencias

Oito testes de politica/ponte passaram; check Apps Script passou. Integracao PostgreSQL isolada em 127.0.0.1:55439 passou, incluindo nome sem foto, anonymous=false, avatar null, identidade editorial preservada e ausencia de duplicacao. A primeira tentativa encontrou o banco local na porta padrao; reiniciado na porta isolada e validado sem usar banco remoto. Build backend 0.1.917 aprovado; smoke local /health e /ready 200 e rota editorial sem sessao 401. Primeiro smoke expirou sob carga; repeticao com prazo maior passou. Baseline pnpm check aprovou guards/frontend/Biome/typecheck backend, mas a suite backend nao recebeu DATABASE_URL/JWT_SECRET_KEY. Repetida com URL validada do banco local e segredo efemero: 1.642 testes passaram, 68 opcionais ignorados, zero falhas. Checks admin e video aprovados separadamente (video: 100 passaram, 16 opcionais ignorados). Nenhum dado de producao alterado.
