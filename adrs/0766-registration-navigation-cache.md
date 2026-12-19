# ADR-0766 - Reutilizar verificacao recente de cadastro entre paginas

Data: 2026-12-19

## Decisao

O guard usa staleTime de 60 segundos (mesma politica do provider) e
refetchOnMount true, sem forcar consultas de cache fresco. Uma resposta com
isSuccess e suficiente; isFetchedAfterMount nao pode bloquear remounts.
Cache antigo e atualizado em segundo plano. Sem resposta ou com erro, o guard
continua fechado nas rotas protegidas. Pendencias retornadas continuam sendo
avaliadas pelo resolvedor existente, inclusive em cache.

Mutacoes de endereco ja invalidam billing e sessao. Confirmacao de WhatsApp
passa a invalidar billing tambem. Nao existe cache persistido novo nem mudanca
nos controles do backend. Logout existente recarrega a pagina inteira.

## Trade-off

Uma alteracao externa pode ficar visivel na proxima revalidacao, com janela de
cache de um minuto; nao ha consulta obrigatoria a cada clique. A autorizacao
do backend permanece responsavel por proteger operacoes e beneficios.

## Validacao

Testes com QueryClient/QueryObserver reais para cache fresco, antigo,
invalidado, ausente e erro; testes existentes de endereco, WhatsApp e CRP.
