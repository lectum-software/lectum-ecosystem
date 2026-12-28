# TASK-413 - Consumidor da fila no diretorio

Data: 2026-12-20.
Status: validada localmente; ativacao bloqueada por integracoes restantes.

## Escopo
Conectar a fila persistente ao explorar e busca, depois dos filtros e antes da
paginacao. Preservar verificados antes de gratuitos, catalogo completo e no maximo
uma vaga adicional de prioridade inicial por grupo de cinco.

## Criterios de aceite
- [x] Consumidor real conectado antes da paginacao e sem ampliar filtros.
- [x] Disponibilidade e propriedade do video de apresentacao verificadas.
- [x] Resultados globais encerram prioridade inicial no quinto contato.
- [x] Ausencia de ativacao, flag ou falha mantem caminho anterior.
- [x] Testes de dominio, PostgreSQL e checks locais: oito testes especificos e
  1.740 aprovados no check backend, zero falhas; 74 integracoes opcionais fora
  da suite padrao. A integracao desta task foi executada explicitamente.

## Validacao
Build backend aprovado. O ambiente de scripts emite aviso preexistente de Node
24.16 contra o minimo 24.22.1; validar em runtime suportado antes da publicacao.
Contagem e total de paginas usam o mesmo conjunto disponivel. A integracao real
revalida moderacao, dono, finalidade, estado de processamento e conta inativa.
Nao houve smoke HTTP/browser nesta etapa, nem alteracao visual. A validacao
integrada do produto permanece obrigatoria antes de ativar a flag.

## Operacao e limites
VIDEO_DISTRIBUTION_DIRECTORY_ENABLED=false e opcional. Exige tambem resultados
habilitados e ativacao existente; nao cria largada nem consulta provedor externo.
Sem schema ou dependencias novas. Rollback desliga flag. Nenhum push/deploy.

Ativacao continua bloqueada ate integrar os demais consumidores e o ingresso
persistente de profissionais posteriores a largada. Snapshot incompleto conserva
a ordem anterior dos candidatos disponiveis; nao inventa posicao para novatos.
Esta task nao conclui a TASK-406 nem implementa historico individual.
