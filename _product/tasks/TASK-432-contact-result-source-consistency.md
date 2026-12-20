# TASK-432 - Origem consistente do resultado unico

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Preservar o contato de origem junto da data do primeiro resultado, inclusive
quando cliques chegam fora de ordem ou visitante e conta sao conciliados.
Pre-requisito para atribuir o resultado ao video correto; nao implementa ainda
a navegacao video/perfil nem atribui conversoes retroativamente.

## Criterios
- [x] Contato mais antigo atualiza data e origem atomicamente.
- [x] Empates usam ID de contato, sem depender da ordem de processamento.
- [x] Uniao visitante/conta transfere origem sem violar unicidade nem duplicar resultado.
- [x] Testar concorrencia, repeticao e uniao em PostgreSQL real; check/build/smoke.

## Evidencias
- Regressao reproduzida em PostgreSQL isolado antes da correcao.
- Apos a correcao: 9 testes de integracao passaram sem skips, incluindo
  resultados, concorrencia, uniao de identidade e retomada apos WhatsApp.
- Backend check: 1774 testes passaram, 81 ignorados; build concluido.
- Backend compilado: /health e /ready locais responderam 200.
- Checks de tarefas, ADRs, encoding, segredos, fontes, ambiente e ciclos passaram.
- Aviso existente de Node 24.16 em scripts aninhados, abaixo do requisito
  >=24.22.1: revalidar no runtime suportado antes da publicacao.

## Limites
Sem esquema, migracao, rota, layout ou dependencia nova.
Sem backfill de resultados ja processados, push, deploy ou ativacao.
Rollback de codigo; nenhuma acao manual de deploy nesta etapa.
