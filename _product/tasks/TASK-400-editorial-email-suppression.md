# TASK-400 - Posts programados sem emails automaticos

## Objetivo
Posts publicados pelo agendamento administrativo nao devem gerar emails automaticos de resposta nem pedidos de avaliacao, para o autor interno ou demais participantes.

## Escopo
Backend somente. Reconhecer a origem pela relacao persistente editorial_schedule.post_id, inclusive para anonimos e autores com ou sem foto. Preservar emails de posts comuns e notificacoes in-app/push.

## Aceite
- [x] Bloquear aviso de resposta direta ou aninhada em post editorial antes de criar entrega ou chamar o provider.
- [x] Impedir enfileiramento de novo pedido de avaliacao para post editorial.
- [x] Revalidar pedidos antigos na entrega e registrar skipped com motivo sanitizado.
- [x] Validar com PostgreSQL real, casos anonimo/nomeado e controle de post comum do mesmo autor.
- [x] Executar checks, build e smoke local; registrar limites da validacao.

## Publicacao e rollback
Sem migracao, variavel de producao ou ajuste do Apps Script. Somente deploy do backend apos autorizacao. Pedidos ainda queued sao ignorados quando processados; emails ja enviados ou em envio nao podem ser recolhidos. Rollback do backend restaura o comportamento anterior para novos pedidos, sem reenviar automaticamente registros skipped.

## Estado
Validada localmente na versao 0.1.943; sem push ou deploy.

## Validacao
21 testes focados passaram, incluindo integracao PostgreSQL real e transporte local Nodemailer sem SMTP externo. Typecheck e build do backend 0.1.943 passaram. Smoke local: /health e /ready HTTP 200; API editorial sem sessao HTTP 401.

A primeira chamada pnpm check parou no guard de env porque a porta alternativa do teste nao estava documentada. O guard foi corrigido e repetido com sucesso, seguido de source-size/cycles/frontend/backend. A suite ampla do backend teve 1656 passes, 71 skips opcionais e uma falha de classificacao da nova env de teste no template de producao. A classificacao exclusiva local foi adicionada; os cinco testes desse arquivo passaram na repeticao. Nenhuma alteracao funcional foi necessaria. Checks completos de admin e video passaram; video com 100 passes e 16 skips opcionais.

O teste permite EDITORIAL_DB_TEST_PORT para evitar colisao com outras tarefas locais, mantendo host 127.0.0.1 e banco lectum_editorial_test obrigatorios. Sem configuracao nova em producao. Nenhum email externo foi enviado e nenhum dado produtivo foi alterado.
