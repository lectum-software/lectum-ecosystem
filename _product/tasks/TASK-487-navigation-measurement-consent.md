# TASK-487 - Consentimento nas acoes de navegacao

Status: validada localmente; sem ativacao.

## Escopo

Corrigir entradas de analytics de navegacao que ignoram a recusa de medicao.
Usar o gate de permissao interna existente, sem modal ou categoria nova.
Sem permissao, filtros, abas e contatos continuam funcionando, mas nao criam
identidade/sessao/evento comportamental nem vinculam historico anonimo.
Com permissao valida, preservar medicao e contratos atuais.

## Criterios

- [x] Frontend verifica permissao antes de obter identidade e enviar eventos.
- [x] Backend recusa persistencia sem permissao para todas as acoes cobertas.
- [x] Conta/convidado e permissao ausente/negada/valida cobertos por testes.
- [x] WhatsApp confirmado e navegacao funcional nao sofrem regressao.
- [x] Testes HTTP/banco local, checks e builds registrados.

## Operacao

Sem schema, pacote ou flag nova. Deploy backend antes do frontend para gate
autoritativo. Clientes antigos sem comprovacao nao sao medidos; navegam normalmente.
Sem producao, push/deploy, limpeza de historico ou alteracao do fluxo de permissao.

## Evidencias locais

18 testes focados passaram, incluindo HTTP/PostgreSQL isolado e Chrome.
Todas as dez acoes usam gate autoritativo, nao apenas WhatsApp.
NAVIGATION_CONSENT_DB_TEST e opt-in local, default false, sem uso em runtime.
Builds backend/frontend, check raiz completo e smoke local passaram.
Flag de teste classificada explicitamente como ausente da configuracao produtiva.
