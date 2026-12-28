# TASK-500 - Contrato de arquivos do builder backend

## Evidencia

Deploy 0.1.1046 falhou no RUN pnpm build: TS2307 no auxiliar de teste
feed-flow-presentation.integration-support.ts. O script e sua declaracao
existiam no checkout local, mas nao eram copiados para o builder Docker.

## Escopo

Copiar somente feed-flow-client-check.cjs e sua declaracao d.cts para o
builder. Preservar a compilacao de testes e o smoke loopback no runner.
Nao copiar o auxiliar de contrato entre apps para o runner.

## Aceite

- [x] Regressao do contrato Docker: 6 testes aprovados.
- [x] Build em diretorio isolado apenas com entradas do builder.
- [x] Smoke compilado de transporte: 20 testes aprovados, sem frontend.

Build isolado com Node 24.22.3 e dependencias locais existentes, sem acesso
a scripts externos ao contexto copiado. Log .tmp/backend-builder-proof.log.
Os checks completos do repositorio permanecem obrigatorios no pre-push.

## Deploy e rollback

Sem migration ou variavel nova. Corrige apenas a construcao da imagem.
Manter gates de distribuicao desligados e publicar Backend antes do site.
Docker nao esta instalado neste computador; a validacao isolada nao substitui
o build Linux completo. Rollback nao requer remocao de dados.
