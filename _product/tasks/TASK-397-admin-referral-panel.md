# TASK-397 - Painel de indicacao recebida

## Escopo
Implementar o painel aprovado mantendo plano, pagamento, cortesia e historico financeiro. Consulta separada da indicacao, nome do indicador, codigo, datas, proxima etapa unica e historico cronologico inverso. Cancelamento pre-ativacao e encerramento de teste sao acoes distintas e auditadas.

## Aceite
- [x] Consulta real e estados derivados de registros persistidos, sem inferir autores ausentes.
- [x] Cancelamento administrativo reutiliza bloqueios transacionais existentes.
- [x] Cortesia permanece visivel e bloqueada durante teste vigente.
- [x] Historico expansivel interno com data e hora de Brasilia.
- [x] Checks, builds e validacao local responsiva.

Referencia visual: previa aprovada pelo usuario e capturas anexas. Builder indisponivel nesta sessao. Sem publicacao autorizada.

## Evidencias locais
- Backend check: 1657 testes aprovados, 71 integracoes opt-in ignoradas, zero falhas.
- Integracoes focadas em PostgreSQL isolado: 3 aprovadas (cancelamento pre-inicio, encerramento de teste, autoria do usuario e historico legado).
- Admin check aprovado; builds de backend e admin aprovados; manifests sincronizados em 0.1.940.
- Build do admin repetido com sucesso apos separar artefatos de dev da pasta de producao; limpeza de source maps e sincronizacao de manifests concluidas.
- Migration aditiva aplicada em banco isolado, sem dados produtivos.
- Playwright com API HTTP real e autenticacao normal: 1440px e 390px, sem overflow, historico expansivel, cortesia bloqueada e cancelamento administrativo preservando a conta. Fixtures removidas ao final.
- Evidencias visuais locais: .tmp/task397-desktop.png e .tmp/task397-mobile.png.
- Node local 24.16.0 emite aviso de engine (repositorio exige >=24.22.1).
