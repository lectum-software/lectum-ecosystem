# TASK-428 - Pesos aprovados dos sinais de video

Status: validada localmente; integracao publica pendente.
Data: 2026-12-20.

## Escopo
Implementar os pesos explicitamente fornecidos pelo usuario, sem alterar a fila
comercial. Compor ordem auxiliar por oportunidade e conectar a politica de
conversao existente. Retencao usa apenas maior faixa atingida, mantendo a regra
de interesse na proxima dobra independente da pontuacao.

## Criterios
- [x] Tabela aprovada e faixas 25/50/75/100 sem soma cumulativa.
- [x] Taxas deduplicadas por oportunidade/contexto; pequena amostra suavizada.
- [x] Conversao primaria, auxiliares somente no desempate/ausencia de referencia.
- [x] Validacao de coortes, entradas imutaveis e testes de regressao.
- [x] Checks locais e registro de limites de integracao.

## Evidencias
19 testes focados de pesos, retencao e classificacao passaram. Backend check
completo passou: Biome, dependencias, TypeScript, 1770 testes aprovados e 79
integracoes condicionais ignoradas. Build e smoke do modulo compilado passaram.
Checks de tasks, ADRs, encoding, source-safety, segredos, tamanho e ciclos passaram.
Sem alteracao visual ou rota nesta task; nenhum teste usa contato real.
Runtime pnpm aninhado ainda avisa Node 24.16 abaixo do minimo 24.22.1;
revalidar runtime suportado antes de publicar, conforme tarefas anteriores.

## Limites
Politica pura: nao cria eventos, nao muda contadores nem liga ranking publico.
O agregador deve fornecer acoes deduplicadas por oportunidade e faixas exclusivas
da maior retencao. Referencia exclui todos os candidatos; denominadores iguais
para interesse/conversao. Continua pendente a coleta/consolidacao persistente
dos sinais auxiliares e sua ligacao ao consumidor adaptativo do feed.
Nao usa telemetria legada sem evidencia de visibilidade. Sem UI, endpoint,
migration, flag ou dependencia nova. Sem push/deploy. Rollback por reversao
do modulo; a politica fica versionada para futuras calibracoes auditaveis.
