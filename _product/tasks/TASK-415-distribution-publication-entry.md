# TASK-415 - Ingresso por publicacao e retomada

Data: 2026-12-20.
Status: validada localmente; sem ativacao.

## Escopo
Conectar apresentacao, post original e resposta ao ingresso persistente depois
da publicacao. Revalidar permissao profissional, contexto e disponibilidade.
Retomar ingressos perdidos sem depender de abrir o diretorio.

## Criterios
- [x] Hooks posteriores a persistencia para criacao/edicao de posts e respostas e apresentacao.
- [x] Sem ingresso para upload solto, video indisponivel, contexto errado ou conteudo removido.
- [x] Respostas aninhadas exigem ancestrais visiveis, sem depender de apresentacao.
- [x] Reconciliacao paginada, idempotente, sem ativacao implicita.
- [x] Testes locais PostgreSQL, check e build.

## Operacao
Sem schema novo. Requer migration da TASK-414 e ativacao existente; flag de
resultados permanece desligada. Rollback desliga VIDEO_DISTRIBUTION_RESULTS_ENABLED.
Nenhum push/deploy. Nao conclui consumidores de feed/reels ou personalizacao.

## Validacao
Tres testes especificos aprovados, incluindo PostgreSQL isolado em 127.0.0.1:55461,
lectum_distribution_test. Cobre ausencia de ativacao, finalidade/contexto/dono,
processamento, post bloqueado, comunidade inativa, ancestral removido, CRP rejeitado,
upload nao anexado, repeticao, ingresso tardio e continuidade apos falha individual.
Checks de ciclos e tamanho das fontes aprovados. Nenhum provider remoto acionado.
Check backend: 1.743 aprovados, 76 integracoes opcionais ignoradas, zero falhas.
A integracao PostgreSQL desta task foi executada explicitamente e repetida apos
os ajustes finais. Build backend aprovado na versao 0.1.956.
O runner pnpm ainda emite aviso de Node 24.16 abaixo do minimo 24.22.1; runtime
suportado e smoke HTTP/browser integrado continuam gates antes de ativar/publicar.
