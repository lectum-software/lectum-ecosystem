# TASK-382 - Avisos de fim da cortesia

## Ajuste visual de 18/12/2026

- [x] Usar o layout de nova resposta no email de cortesia: titulo, descricao centralizada, CTA azul e rodape.
- [x] Preservar textos de prazo/cobranca, destinos, preferencias, janelas e idempotencia.
- [x] Validar renderizacao, testes e backend antes do commit local; sem envio real ou publicacao.

Evidencias: 23 testes focados aprovados; backend check com 1646 aprovados, 69 opt-ins ignorados e zero falhas. Template real renderizado via express-handlebars em 390/1280 px, com e sem cobranca cadastrada, sem overflow. SMTP apenas streamTransport em memoria; nenhum envio externo. Preview sem logo remoto/fontes externas para isolamento; layout reutiliza a marca configurada em producao. Runtime local Node 24.16 emitiu aviso de engine (projeto pede >=24.22.1); verificacoes concluiram com sucesso. Alteracao local 0.1.935, sem deploy.

## Escopo aprovado

Avisos em 7, 3 e 1 dia antes: in-app, e-mail e push autorizado; banner discreto nos ultimos 7 dias. Sem modal e sem WhatsApp. Cobrança futura cadastrada informa data/valor sem solicitar novo cadastro. Mobile-first; reutilizar estilos existentes. Previa visual antes de publicar.

## Seguranca e dominio

- Janela de dia = ceil((fim - agora)/24h). Sem envio apos expiracao ou retrospectivo de etapas perdidas.
- Identidade por assinatura, data de expiracao, etapa e canal; uma tentativa externa por canal, inclusive timeout ambiguo. Falhas ficam auditaveis, sem retry automatico que duplique envios.
- Renovacao/prorrogacao/revogacao e conta excluida/inativa sao reavaliadas antes de cada canal.
- Feature flag opcional backend COURTESY_EXPIRY_NOTICES_ENABLED, default false. Ativar apenas apos inventario/previa/aprovacao. Sem migration nem alteracao financeira.
- Contrato sem valor confiavel informa consultar assinatura; nao inventar valor.
- Nenhum envio real em testes/preview. Dados demonstrativos apenas nos artefatos ignorados.

## Aceite

- [x] Politica e testes de limites/idempotencia.
- [x] Scheduler e canais existentes, desativados por padrao.
- [x] Banner e notificacoes internas com fallback para backend anterior.
- [x] Previas reais dos 6 estados, email e push com limites de fidelidade declarados.
- [x] Checks/builds locais; ADR; commit local.
- [ ] Aprovacao visual e ativacao em producao (fora desta execucao).

## Deploy e rollback

Publicar backend/frontend aditivamente, flag desligada. Conferir destinatarios antes de ativar. Rollback: flag false interrompe novos envios/banner; historico permanece. Env ausente nao impede boot. Provedores e conteudo produtivo nao alterados nesta task.

## Evidencias locais

Ajuste adicional aprovado em 30/11/2026: incluir 14 dias no seletor administrativo de concessao, mantendo 30/90/180/365 dias e o padrao de 90 dias. Nao altera cortesias existentes nem os avisos de 7/3/1 dia. Sem publicacao.

- Galeria ignorada out/courtesy-notices-preview/index.html: 24 variacoes, componentes reais, template transactional real, textos push sem simular fidelidade do sistema operacional.
- Playwright/Chrome isolado: 72 combinacoes (320/390/1280 px), sem overflow horizontal ou pagina vazia; screenshots mobile revisados.
- Builds backend/frontend aprovados. Testes dedicados de politica e SSR aprovados.
- Integracao PostgreSQL descartavel em 127.0.0.1:55432, banco lectum_courtesy_review_20261104: concorrencia, flag desligada, canais externos proibidos, prorrogacao e expiracao aprovados; dados da conta de teste removidos.
- Primeira rodada geral parou no backend por timeout em optional-auth-failure e classificacao da nova env. Teste de env corrigido; ambos passaram na reexecucao isolada. Nao houve envio SMTP/push nem alteracao produtiva.
- Etapas frontend, admin e video aprovadas; backend typecheck e suite dedicadas aprovadas. Suite backend geral: 1574 aprovados, 62 opt-ins ignorados, duas falhas resolvidas e reexecutadas com sucesso. Teste PostgreSQL opt-in executado separadamente e aprovado. Nao afirmar uma segunda rodada completa de pnpm check.
