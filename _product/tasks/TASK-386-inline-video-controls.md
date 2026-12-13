# TASK-386 - Controles explicitos dos videos inline

## Escopo

Frontend mobile-first: expandir acima do CC para entrar no Reels e play central
quando pausado, reutilizando exatamente os estilos do indicador de audio atual.
Referencia: previa visual aprovada em conversa em 2026-12-13. Sem nova biblioteca,
sem alteracao do comportamento de audio, sem backend ou publicacao automatica.

## Aceite

- [x] Expandir reutiliza o launcher do Reels no video e instante atuais, sem duplicar a acao do card.
- [x] Play reproduz inline e desaparece com o evento play; pause/ended o restauram.
- [x] Play e volume nunca ocupam o centro simultaneamente; estilos sao identicos.
- [x] Expandir e CC tem a mesma largura visual; controles nao se sobrepoem.
- [x] Videos sem legendas continuam tendo play e expandir.
- [x] Checks, build e verificacao local realizados; limites em aparelho real registrados.

Decisao: ADR-0750. Publicacao depende de autorizacao posterior.

## Evidencia local

Playwright em Chromium, viewports 390 e 1280: componente real com MP4 local,
play/pausa, ativacao de som, espacamento do CC, ausencia de legendas e callback
de expansao. Recusa NotAllowedError simulada somente no teste manteve o play.
A rota temporaria de validacao foi removida. O launcher existente e seu currentTime
foram preservados e cobertos por teste de integracao de fonte; a navegacao completa
com fila real e a abertura pelo navegador interno da Meta precisam de conferencia
em aparelho real. Capturas e logs em out/video-controls-preview (nao versionados).

Validacao final: frontend check com Playwright habilitado e build aprovados;
guards de versao, ADRs, tasks, source-size, source-safety, ciclos e segredos aprovados.
Versao local 0.1.904. Sem push/deploy.
