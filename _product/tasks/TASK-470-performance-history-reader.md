# TASK-470 - Leitura historica sem dupla contagem

Status: validada localmente, sem publicacao.

## Escopo

Ler resumos diarios persistidos em intervalos UTC de ate 31 dias. Validar formato,
cobertura e totais antes de oferecer metricas. Separar video/profissional/contexto
e baseline; nunca somar resumo com eventos brutos do mesmo periodo. Dias ausentes
nao equivalem a zero. O resultado permanece explicitamente provisorio: nao ativa
ranking, descarte, job ou endpoint publico.

## Criterios

- [x] Cobertura distingue dias vazios de dias nao consolidados.
- [x] Totais e baseline seguem o contrato atual sem sobreposicao.
- [x] Formato invalido, overflow e intervalos invalidos falham fechado.
- [x] Leitura em nova instancia recupera dados persistidos no PostgreSQL real.
- [x] Checks, build, smoke e ADR registrados; sem publicacao.

Sem schema, dependencias ou env novos. Rollback remove uso do leitor, mantendo
resumos e fonte. Consulta limitada a 31 dias por chamada; periodos maiores devem
ser paginados pelo consumidor. Nao afirmar que captura revisavel autoriza descarte.

24 testes PostgreSQL passaram sem skips, incluindo os contratos anteriores
de desempenho e captura, recuperacao persistida, baseline independente e recusa
de cobertura parcial. Log: .tmp/task470-postgres.log. Typecheck aprovado.

Check raiz integral aprovado (.tmp/task470-root-check.log), build backend
aprovado (.tmp/task470-backend-build.log). App compilado: /health, /ready e
/ping responderam 200 no banco isolado, versao 0.1.1016. Sem push/deploy.
