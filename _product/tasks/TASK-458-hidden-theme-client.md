# TASK-458 - Cliente de temas ocultados

Status: validada localmente; controles visuais pendentes, sem ativacao.

## Escopo

Conectar o contrato autenticado de ocultacao/restauracao ao estado do frontend
e impedir perguntas contextuais sobre temas ocultados. Preservar isolamento
por conta, confirmacao do servidor e preferencias de visitantes separadas.

## Criterios de aceite

- [x] Leitura e escrita privadas, com guarda apos interceptadores de autenticacao.
- [x] Estado por conta; ocultar/restaurar serializados sem sucesso otimista.
- [x] Pergunta contextual aguarda preferencias e nao sugere tema ocultado.
- [x] Ocultacao posterior remove pergunta planejada ou ja visivel.
- [x] Testes de concorrencia, identidade, transporte e navegador local.
- [x] Checks e build frontend aprovados.

## Verificacao

- 52 testes de preferencias aprovados, sem skips, incluindo Chrome local e
  limites de 320/390/1440px; .tmp/task458-theme-tests.log.
- Transporte Axios real valida guarda tardia, metodos/endpoint, abort signal
  e ausencia de IDs de tema na URL. Revalidado apos ampliar as assercoes.
- pnpm check integral aprovado; .tmp/task458-check.log.
- Build frontend 0.1.1004 aprovado com heap local de 4GB;
  .tmp/task458-frontend-build.log. Nenhuma configuracao produtiva alterada.
- git diff --check aprovado. Sem publicacao ou coleta habilitada.

## Operacao

Backend TASK-457 deve preceder este consumidor. Falha ou rota antiga suprime
apenas a pergunta contextual autenticada, sem impedir navegacao. Sem migration,
dependencia, env ou mudanca visual. Controles do menu/perfil e preferencias de
ocultacao de visitantes continuam pendentes. Sem push/deploy ou ativacao.
