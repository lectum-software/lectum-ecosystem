# TASK-408 - Retencao e atribuicao de contato pelo perfil

| Campo | Valor |
| --- | --- |
| Status | Validada localmente; integracao pendente |
| Data | 2026-12-19 |
| Dependencia | TASK-406, TASK-407 e ADR-0767 |

## Escopo

Politicas de dominio aprovadas para interesse por retencao e atribuicao
video -> perfil -> WhatsApp. Nao ativa ranking nem altera telas.

## Aceite

- [x] Metade do conteudo com 15s efetivos ou 60s efetivos, com 80% visivel.
- [x] Pausa, buffering e aba oculta excluidos; retransmissoes sem duplicacao.
- [x] Percentual por trechos unicos assistidos, nao posicao maxima alcancada.
- [x] Ultima entrada no perfil por video do mesmo profissional, por ate 24h.
- [x] Janela expirada nao descarta resultado global; modal aberta nao e clique.
- [x] Separacao por visitante/profissional e gates de privacidade preservados.
- [x] Visita ao perfil basta para interesse na proxima dobra, sem reutilizacao
  em dobras posteriores e sem exigir retencao minima.
- [x] Suite ampliada: 54 testes aprovados, incluindo integracao pura com
  selecao da proxima dobra a partir da visita ao perfil.
- [x] Observacao pendente sem video elegivel nao bloqueia a proxima dobra.
- [x] Check completo aprovado; suite focal repetida apos ajuste da dobra.
- [x] Etapa preparada para commit local, sem push ou deploy.

## Limites

Politicas recebem eventos normalizados e confiaveis do servidor, nao payloads
arbitrarios. Persistencia, admissao dos eventos e ligacao ao frontend permanecem
na TASK-406. O rastreador atual tem metricas de posicao maxima; nao reutilizar
esse valor como percentual assistido para decidir interesse.

Nao ha schema, package, variavel obrigatoria, endpoint ou deploy novo.
Visita ao perfil tem peso menor que favoritar; valor numerico ainda depende
de fechamento. A suficiencia para manter a proxima dobra foi aprovada.
