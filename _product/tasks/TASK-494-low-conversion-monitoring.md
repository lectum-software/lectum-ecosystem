# TASK-494 - Acompanhamento interno de baixa conversao

## Regra aprovada

Janela movel de 30 dias, minimo de 100 oportunidades qualificadas comparaveis,
pelo menos 5 cliques esperados pela referencia e resultado menor que metade do
esperado. Nao alterar prioridade nem enviar mensagens.

## Implementacao

Relatorio somente leitura por profissional, acessivel por operacao interna,
sem endpoint publico ou layout novo. Referencia exclui todos os videos do proprio
profissional, separa contexto existente (superficie/comunidade) e exige tambem
100 oportunidades na referencia para nao promover uma amostra insignificante.
Contextos sem referencia suficiente nao entram na comparacao.

Contatos canonicos de todas as origens na janela protegem contra falso alerta:
se o profissional ja teve resultado fora dos videos medidos, esse resultado
tambem conta. Nao atribuir esses cliques a videos ou temas sem vinculo.
Nao afirmar ajuste por posicao/origem publicitaria ainda ausente neste contexto.

## Aceite

- [x] Politica pura com fronteiras aprovadas e protecao de amostra.
- [x] Leitura real isola autor, contexto, ativacao e periodo; deduplica resultados.
- [x] Operacao sem mutacao, mensagens ou dados pessoais de visitantes.
- [x] Checks/build e ADR; fechamento em commit local, sem ativacao produtiva.

## Operacao

Com ambiente de banco explicitamente verificado pelo operador:

```sh
pnpm --dir backend exec tsx src/operations/video-distribution/inspect-low-conversion.ts <professional-id>
```

Retorna null para profissional/ativacao ausente e agregados com status
insufficient_data, low_conversion ou not_flagged nos demais casos. Erro de
historico indisponivel interrompe a operacao, sem classificar como zero.
Nao imprime detalhes de visitantes. Nao foi executado em producao.

## Validacao

Dez testes focados passaram, incluindo PostgreSQL isolado, fronteiras 99/100,
deduplicacao, origem sem atribuicao e ausencia de mutacoes.

Regressao completa de distribuicao: 398 testes reais PostgreSQL, sem skips.
Check backend: 1816 testes aprovados, 102 opt-in ignorados, nenhuma falha.
Build aprovado. Health/ready/ping locais retornaram 200 na versao compilada
0.1.1038, antes do bump do commit. Sem alteracao de schema, push ou deploy.
