# TASK-410 - Evidencia minima de videos

Data: 2026-12-20.
Status: implementada localmente; integracao pendente.

## Escopo
Registrar aprovacao do minimo de 30 exposicoes qualificadas e da suavizacao
contextual. Criar contratos puros testaveis, sem ativar feed ou telemetria.

## Criterios de aceite
- [x] Minimo de 30 exposicoes qualificadas, com fronteira 29/30 testada.
- [x] Consolidacao de amostra nao equivale a bom desempenho.
- [x] Suavizacao exige contexto correspondente e peso explicito, sem default oculto.
- [x] Ausencia de media contextual retorna desconhecido; zero observado e valido.
- [x] Contato precoce pode integrar denominador de conversao sem fabricar exposicao qualificada.
- [x] Testes de dominio: 64 aprovados, incluindo seis novos casos.
- [ ] Integrar agregados reais, selecionar peso versionado e conectar ranking (TASK-406).

## Contrato
ConversionEvidence representa oportunidades deduplicadas e quantas converteram,
na mesma janela/contexto. O conjunto contextual exclui o proprio video para nao
duplicar sua evidencia. O chamador fornece priorWeight positivo e versionado.
Inicialmente o valor 30 nos testes era somente uma fixture. A aprovacao posterior
do usuario definiu 30 oportunidades como peso inicial configuravel (TASK-412).
O minimo de 30 exposicoes continua sendo uma constante independente.

Oportunidades de conversao incluem contatos confirmados antes de cinco segundos;
o minimo de consolidacao usa somente exposicoes qualificadas. Nenhum clique bruto
ou abertura da modal constitui resultado confirmado. Falta de baseline nao vira
taxa zero nem autoriza ranquear por uma taxa bruta de amostra pequena.

## Validacao e operacao
Sem schema, migration, dependencia nova, layout ou configuracao de producao.
Suite de dominio e Biome passaram. Check completo backend aprovado: 1.731 testes
passaram, nenhum falhou e 72 integracoes opcionais permaneceram desativadas.
Checks de versao, tasks, ADRs e encoding passaram; nenhuma alteracao visual.
Sem push/deploy. Detalhes da integracao permanecem na TASK-406.
