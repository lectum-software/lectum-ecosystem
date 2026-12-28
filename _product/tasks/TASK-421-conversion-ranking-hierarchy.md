# TASK-421 - Hierarquia de conversao na classificacao

Status: validada localmente; integracao pendente.
Data: 2026-12-20.

## Escopo
Registrar a hierarquia aprovada e implementar sua politica pura: conversao
suavizada precede a ordem auxiliar de interesse. Sem referencia ou em empate,
preservar ordem auxiliar fornecida pelo servidor, sem somar acoes a cliques.

## Criterios
- [x] Conversao precede interesse auxiliar, sem alterar ordem dos profissionais.
- [x] Referencia comum do mesmo contexto, sem taxa bruta como fallback.
- [x] Ordem estavel, entradas imutaveis e validacao de identidade/evidencia.
- [x] Testes e checks locais.

## Limites e operacao
A politica nao e ainda o classificador conectado ao feed. Faltam repositorio
de evidencias qualificadas, composicao dos sinais auxiliares e integracao com
orcamento de exploracao. O chamador fornece referencia que exclui todos os
candidatos e ordem auxiliar confiavel; dados arbitrarios do cliente nao servem.
Nao cria pesos auxiliares nem compara contextos diferentes. Sem schema, UI,
endpoint ou flag nova. Nenhuma ativacao ou publicacao. Rollback: reverter este
modulo sem efeito em dados; nenhuma acao manual de deploy nesta etapa.

## Evidencias
- 13 testes focados de suavizacao/hierarquia passaram.
- Backend check: Biome, dependencias e TypeScript passaram; 1760 testes
  passaram, zero falhas, 78 integracoes opcionais ignoradas. Build passou.
- Checks de versao, tasks, ADRs, encoding, tamanho, ciclos, source-safety,
  segredos e diff passaram. Sem migracao ou UI alterada; sem smoke HTTP/browser.
- Contrato atual ContentVideoWatchBody nao comprova visibilidade de 80%; seus
  segundos nao serao convertidos retroativamente em exposicoes qualificadas.
- Versao local 0.1.962. pnpm aninhado alerta Node 24.16 abaixo de 24.22.1;
  revalidar runtime suportado antes de publicar. Sem push/deploy.
