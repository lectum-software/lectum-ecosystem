# ADR-0747: Fila persistente de publicações internas

## Status

Accepted para a infraestrutura local. Ativação operacional bloqueada pelas pendências de integração abaixo.

## Task relacionada

[Publicações internas](../_product/tasks/EDITORIAL-PUBLISHING.md).

## Contexto

O usuário deseja importar de manhã os posts aprovados do dia e publicá-los mesmo com o computador desligado. A planilha compartilhada continua sendo o local de preparação e aprovação. Muse pode preparar o conteúdo na nuvem, mas a publicação não deve depender de uma sessão de IA nem do computador do usuário.

## Decisão

- Persistir os agendamentos em PostgreSQL. O backend verifica vencimentos a cada 30 segundos e na inicialização, somente com EDITORIAL_PUBLISHING_ENABLED=true.
- Restringir importação, consulta, cancelamento e upload à sessão administrativa vigente de admin@lectum.com.br, com conta ativa, confirmada e sem redefinição obrigatória de senha. A identidade é novamente conferida no momento da publicação.
- Reutilizar uma única conta paciente interna. Nome e foto são snapshots por post; serializers preservam as regras anteriores para usuários comuns, anônimos, excluídos e profissionais. IDs públicos desses autores são vinculados ao post, não ao login interno.
- Importar lotes de até 100 revisões completas em transação. ID estável identifica a linha; hash identifica conteúdo, imagem armazenada, comunidade, instante e fuso. Repetição idêntica não duplica. Mudança exige cancelamento explícito e nova aprovação posterior, com replaces_revision.
- Transações Serializable com retry e lock FOR UPDATE SKIP LOCKED serializam a publicação e o cancelamento. O horário é verificado também depois da seleção inicial, impedindo publicar antecipadamente uma revisão reagendada. Post, status e auditoria são gravados na mesma transação.
- Atrasos de até 15 minutos são recuperados automaticamente. Atraso maior ou perda de autorização bloqueiam o item para revisão. Não existe exclusão automática de posts já publicados.
- Upload de foto usa a infraestrutura existente com chave única e formatos/limite validados. Importação aceita apenas o prefixo editorial/avatar/ da origem pública da própria API. A IA de preparação não recebe acesso ao upload administrativo.
- Consulta paginada e por source_id retorna status e published_url somente quando existe post persistido e origem WEB_URL válida.
- A API segue controller → services → domínio/repository. Os DTOs e validadores ficam no módulo HTTP; o schema Zod estrito do lote é compartilhado com a regra de domínio porque inclui unicidade e refinamentos de revisão. Não duplicar essa regra no gerador legado de campos.
- Notificações usam o serviço existente depois do commit. São best effort: falha não desfaz a publicação nem provoca outra publicação. Outbox durável de notificações não faz parte desta etapa.

## Limite da aprovação

O campo approved_at é uma declaração do importador administrativo autorizado. Esta API NÃO comprova uma transição humana do Google Sheets. A integração que captura a revisão aprovada, congela a foto e propaga revogação ainda não existe. Não ativar o worker nem tratar uma leitura isolada de K=Aprovado como prova de aprovação do conteúdo atual. O importador também não pode aprovar por conta própria.

Uma integração futura deve demonstrar como vincula a aprovação aos dados efetivamente revisados, inclusive se outra IA editar B:J entre o clique e a leitura. Deve encaminhar cancelamentos antes do vencimento e manter retorno L:M após confirmação. A verificação matinal basta para o backend executar os horários já persistidos, mas não detecta mudanças posteriores na planilha. Para eliminarmos totalmente a dependência do PC, também essa integração precisa rodar na nuvem.

## Consequências

- A fila sobrevive ao fechamento do Codex e ao reinício do backend. Não depende de nova conta por post.
- Serviço desligado por mais de 15 minutos não publica um lote antigo inesperadamente ao voltar.
- Cancelamento e publicação têm uma ordem atômica. Se o commit de publicação ocorrer primeiro, o cancelamento retorna conflito; não promete retirar conteúdo já público.
- Ainda é necessário provisionar a integração da planilha e testar o fluxo completo antes de uso real. As conexões Google do assistente não são credenciais do servidor.

## Produção e rollout

- Migration aditiva 20261210205657_editorial_schedules: duas colunas opcionais em community_posts e tabela/index/FKs de fila. Sem backfill, sem renomeações ou exclusões; volume limitado aos lotes internos.
- Manter flag desabilitada inicialmente. Aplicar migration pelo fluxo de deploy existente antes de habilitar o backend. Frontend/admin/video continuam compatíveis sem atualização conjunta.
- EDITORIAL_PUBLISHING_ENABLED é opcional e false por padrão. EDITORIAL_DB_TEST é apenas teste, false por padrão. Nenhum segredo novo foi introduzido.
- BASE e WEB_URL devem apontar para as origens públicas já existentes. R2 precisa estar configurado para uploads reais.
- Só ativar após integração de aprovação/revogação validada, inspeção da fila, evidências locais e autorização de produção. Não houve push, deploy ou mudança em banco produtivo.
- Rollback: desabilitar flag e reiniciar backend. Preservar tabela, auditoria e posts publicados. Nunca apagar a fila ou reverter a migration de forma destrutiva.

## Validação

Registro dos comandos e resultados na task relacionada. Os testes de integração usam exclusivamente 127.0.0.1:55439/lectum_editorial_test, verificam ausência prévia de contas e removem apenas os dados temporários criados pelo próprio teste.

## Pendências

- Integração Google/servidor, captura confiável da aprovação e revogação.
- Identidade Google separada para Muse e outras IAs, sem permissão na coluna K.
- Upload real de imagem, ingestão de uma aprovação humana e teste ponta a ponta, sem exemplos publicados automaticamente.
- Autorização e implantação em produção.
