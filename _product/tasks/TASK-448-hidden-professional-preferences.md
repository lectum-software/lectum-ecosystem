# TASK-448 - Preferencia persistida de profissional oculto

## Escopo
Persistir a escolha explicita de nao mostrar um profissional para a conta autenticada,
com restauracao, isolamento entre contas e consumo no transporte das dobras.
Reutilizar user_background sem alterar a selecao de temas ou permitir IDs externos
de donos. Nao inferir consentimento de medicao a partir desta preferencia.

## Aceite
- [x] Gravar/restaurar preferencias de modo idempotente sem perder escolhas concorrentes.
- [x] API autenticada com contrato estrito e leitura privada.
- [x] Inicio, retomada e avanco respeitam a preferencia persistida atual.
- [x] Outro usuario e a fila global permanecem inalterados.
- [x] Testes reais PostgreSQL/HTTP, check geral, build e smoke aprovados.

## Limites e operacao
Sem layout novo, migration, dependencia, push ou deploy. A nova API da conta e aditiva.
Transporte adaptativo permanece desligado. Preferencias de visitantes deslogados,
mistura de temas, hidratacao e frontend continuam pendentes. A escolha explicita
nao expira junto com eventos comportamentais de 90 dias.
Rollback desliga o transporte/reverte codigo, preservando registros compativeis.

## Evidencias locais
- Check geral do repositorio aprovado.
- Suite real PostgreSQL/HTTP: 55 testes aprovados, sem skips, incluindo sessao
  autenticada, concorrencia, isolamento, retomada/avanco, restauracao e revogacao.
- Build backend aprovado; smoke compilado /health, /ready e /ping 200,
  transporte desligado 204/no-store. Versao local 0.1.989.
