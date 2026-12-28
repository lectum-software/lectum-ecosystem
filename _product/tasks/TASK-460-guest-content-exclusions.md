# TASK-460 - Preferencias de ocultacao do visitante

Status: validada localmente; sem ativacao.

## Escopo

Persistir escolhas explicitas no navegador e aplica-las ao fallback e ao fluxo
adaptativo. Conta autenticada usa apenas suas preferencias no servidor.
Nao persistir identidade, eventos ou alterar consentimento por esta escolha.

## Criterios de aceite

- [x] Ocultar/restaurar no navegador com validacao e isolamento de login.
- [x] Home respeita temas e profissionais; comunidade respeita profissionais.
- [x] Campos opcionais no corpo, nunca na URL; conta ignora escolhas de visitante.
- [x] Testes reais de API e testes de armazenamento/transporte aprovados.
- [x] Checks e builds afetados aprovados.

## Operacao

Sem migracao ou variavel nova. Backend deve preceder frontend na publicacao.
Rollback preserva escolhas locais; controles visuais continuam separados.
Sem push/deploy ou ativacao.

## Evidencias

- 69 testes integrados PostgreSQL/HTTP/cliente real; nenhum skip.
- Teste HTTP do fallback valida exclusoes de visitantes sem medicao, restauracao
  e precedencia das preferencias autenticadas.
- 56 testes de preferencias, incluindo Chrome em celular/desktop; nenhum skip.
- 26 testes de audio/reels no Chrome. Harness atualizado para carregar o
  transporte real de acoes, sem permissao de medicao ou chamadas externas.
- Build backend aprovado; compilado responde health/ready/ping 200 e rejeita
  preferencias invalidas com 400.
- Logs locais: task460-flow-tests, task460-api-tests, task460-theme-tests,
  task460-audio-tests e task460-backend-build, em .tmp.
- O check raiz passou pelas verificacoes globais e pelo frontend completo;
  a etapa backend apontou apenas formatacao no teste novo. Apos a correcao,
  checks completos de backend, admin e video passaram separadamente.
  Nao houve uma execucao unica do comando raiz com exit 0 nesta etapa.
- Backend: 1791 testes aprovados e 87 skips ambientais; video: 100 aprovados
  e 16 skips ambientais. Os testes integrados focados acima rodaram sem skips.
