# TASK-412 - Peso inicial aprovado da suavizacao

Data: 2026-12-20.
Status: validada localmente; integracao geral pendente.

## Escopo
Aplicar a aprovacao explicita de 30 oportunidades equivalentes como peso inicial
da media contextual. Esta etapa nao ativa o algoritmo nos feeds.

## Criterios de aceite
- [x] Default nomeado de 30 oportunidades, independente do minimo de consolidacao.
- [x] Peso pode ser substituido explicitamente pelo consumidor da politica.
- [x] Contexto sem evidencia permanece desconhecido, sem taxa bruta substituta.
- [x] Testes e checks locais aprovados: backend check com 1.732 testes aprovados,
  zero falhas e 73 integracoes opcionais desativadas; versao, tasks e ADRs aprovados.

## Limites
Sem schema, migracao, dependencia nova ou alteracao visual. Agregados reais e
consumidores HTTP continuam no escopo pendente da TASK-406. Sem push/deploy.
