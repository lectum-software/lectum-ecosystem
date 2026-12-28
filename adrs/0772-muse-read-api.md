# ADR-0772: API de leitura por domínio para Muse

## Status

Accepted

## Task relacionada

TASK-490

## Contexto

Muse precisa de conteúdo profissional público e observações de contato sem acesso
genérico ao banco. O trabalho do feed está em outro checkout, com commits locais
ainda não publicados. A revisão 2 e os dois marcos foram aprovados; ativação,
publicação e novos usos de dados continuam pendentes.

## Decisão

Prefixo /api/private/ai-read/v1, somente GET/JSON, Bearer próprio por domínio.
O backend recebe hash SHA-256 e identificador operacional da credencial; nunca
o token claro. Comparação estabelecida com timingSafeEqual. Escopos independentes.
Nada de autorização por cookies ou identidade administrativa.

Admissão/auditoria persistida e fail closed, orçamento por credencial de 30/min,
1000/dia São Paulo, duas consultas simultâneas, dez detalhes/min.
Cursores UUID com estado mínimo, vinculados ao fingerprint da credencial, filtros,
ordem, revisão e cutoff; vencem em 24h. Mudança na origem invalida com 410.
Não materializar export completo nem manter transações entre chamadas.

Inventário de IDs públicos e tombstones mantido por triggers aditivas, com
revalidação da elegibilidade atual antes de entregar. As projeções excluem dados
do autor da pergunta e dados privados do profissional. Legendas prontas existentes.
Autorização de reuso ausente permanece null; nunca presumida pelo aceite genérico.
False/ineligibilidade bloqueiam o payload. Coleta do campo é outra tarefa.

Readiness independente, observada fora do GET; no máximo 10 IDs por execução e
3 tentativas até intervenção. Preparação e retenção desligadas por padrão.
Preparo verifica disponibilidade do recurso original assinado via HEAD depois da
preparação do provider; readiness expira em 24h. GET somente assina localmente
por 1800s. URL emitida pode permanecer válida até expirar após revogação do token.

Captura canônica opcional dentro da transação do contact_request; chave de
idempotência vinculada a ator, profissional e evento. Gate atual preservado.
Somente snapshot da entrada existente da mesma sessão, UTMs permitidas pelo
catálogo vigente, booleanos de click IDs e sinais mínimos pseudonimizados.
Campos legados não são reconstruídos. Tráfego test/internal/known_bot excluído;
restante explicitamente unclassified, sem alegar exclusão completa.
Séries legadas separadas, sem casar por nome/tempo nem somar ambas.

Pool Muse limitado a quatro conexões com timezone UTC; captura define timezone
local da transação como UTC quando habilitada. Isso evita dependência da
normalização timestamptz do adapter Prisma na timezone do servidor. Não altera
o pool geral ou o banco compartilhado.

## Consequências

- Snapshot invalidado por alteração concorrente pode exigir repetir páginas.
- Triggers conservadoras invalidam também alterações sem efeito na projeção.
  Medir volume/locks com dados autorizados antes de publicar; não há benchmark produtivo.
- Catálogo inicial consulta todos os vídeos para registrar os já públicos.
  Planejar janela/volume na publicação coordenada; não houve execução produtiva.
- Não existe métrica confiável de primeiro dia real sem export/runtime evidence.
- Revogação e retenção da captura exigem decisão antes de habilitar; o switch impede
  novas observações e não apaga automaticamente histórico.
- Readiness/testes locais não comprovam disponibilidade real no provider.

## Produção e rollout

Duas migrations expansivas e novos índices/triggers; sem editar migration existente.
Nomes reservados com o chat do feed. Aplicadas apenas em PostgreSQL próprio
127.0.0.1:55472/lectum_muse_test. Sem backfill de atribuição nem contração de schema.

Todas as envs Muse são opcionais e começam desligadas/vazias; consultar MUSE-READ.md.
Provisionamento futuro: revisão/volume/migrations, hashes por domínio no backend,
token claro apenas no cofre Muse, leitura de conteúdo; captura tem aprovação separada.
Frontend antigo tolerado pelo backend, frontend novo não envia snapshot sem flag.
Admin/video sem mudanças funcionais. Publicação somente em fluxo autorizado de
LOCAL-TO-PRODUCTION.md. Rollback: desligar flags/remover hash, preservar expansão.
Nenhum push, merge, deploy ou rotina remota nesta execução.

## Validação

db:migrate no banco dedicado confirmou schema sincronizado.
Testes HTTP/SQL verificam escopos, paginação, retirada, legendas, assinatura local,
revogação, limites, concorrência, fuso e projeções sem campos privados.
Fixtures são testes, não evidência de aceite real. Checks/builds finais constam
no relatório de execução e em MUSE-READ.md.

## Pendências

Export agregado do dia 18/12/2026; preparo e download real sob autorização futura;
decisão de privacidade para captura; teste de carga/locks com volume representativo.

## Acompanhamento individual — decisão adicional de 28/12/2026

Domínio monitoring separado, sem reutilizar token de leads/analytics. Lê somente fatos
existentes com projeções explícitas; não modifica schema, feed ou coleta. Snapshot de
leitura RepeatableRead por página, GET sem processamento externo. Cursor vinculado à
credencial e filtros, full refresh obrigatório para mudanças temporais e remoções físicas.
updated_since rejeitado até existir um change log completo. Não usar revisão do conteúdo
como se cobrisse sessões, assinaturas ou catálogos. Períodos civis completos e fixados
na primeira página; estado cadastral/assinatura atual declarado separadamente.
Rollback: remover hash do domínio ou desligar MUSE_READ_ENABLED. Sem migração ou backfill.
Comparações de pares, demanda, feed e automação de mensagens ficam fora desta etapa.
