# TASK-464 - Edicao explicita dos temas preferidos

Status: validada localmente; sem ativacao.

## Escopo

Preparar a edicao e limpeza de temas para a pagina aprovada de preferencias.
Separar substituir selecao de Pular, que continua preservando escolhas.
Conta e visitante ficam isolados; nenhuma escolha segue comunidades,
altera exclusoes, permite medicao ou apaga resultados de contato.

## Criterios de aceite

- [x] Contrato aditivo aceita lista vazia e valida comunidades ativas.
- [x] Edicao persiste sem reabrir onboarding; Pular continua nao destrutivo.
- [x] Cliente serializa edicoes com interesse contextual e verifica identidade.
- [x] Visitante usa lock existente; limpeza nao afeta contas.
- [x] Testes reais de persistencia/HTTP e checks aprovados.

Sem migration, dependencia ou env nova. Backend antes do futuro consumidor;
falha do endpoint nao deve simular sucesso nem usar Pular como fallback.
Rollback de codigo preserva selecoes no formato anterior. Sem push/deploy.

## Evidencias locais

Cinco testes backend (politica e PostgreSQL/HTTP real) aprovados sem skips.
HTTP usa middleware real de autenticacao, token e device da fixture; cobre
401/400/409, private/no-store, persistencia, isolamento e concorrencia.
Quinze testes de estado/armazenamento frontend aprovados. Transporte Axios
real confirma a guarda apos interceptor assincrono; teste Chrome de onboarding
tambem aprovado. Menu anterior revalidado em Chrome apos ajustar a assercao
de modo escuro para consultar tokens, sem cor fixa no teste.

Build backend aprovado. App compilado respondeu 200 em /health, /ready e /ping
com banco isolado, sem iniciar jobs. Check raiz integral aprovado apos corrigir
a assercao de cor fixa do teste anterior (TASK-463), sem alterar tokens de produto.
Logs: .tmp/task464-check-retry.log e .tmp/task464-backend-build.log.
