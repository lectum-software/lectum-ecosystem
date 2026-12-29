# ADR-0772 — Confirmação de compartilhamento social no perfil

Status: Aceita para implementação local.

## Contexto
TASK-502: distinguir defaults visuais de autorização efetivamente salva, incluindo os psicólogos existentes.

## Decisão
Campos aditivos no perfil com booleans false e confirmação nula no banco. O formulário inicial mostra ambos marcados por decisão expressa do usuário. Somente PUT autenticado com o bloco completo registra a escolha e horário no servidor. Payload legado sem o bloco preserva o estado. @ normalizado, obrigatório apenas para colaboração, nunca comprova titularidade. Não expor preferências no diretório público.

A hidratação da sessão sinaliza pendência; frontend antigo ignora o novo campo e frontend novo tolera ausência no backend antigo. O gate respeita cadastro e troca de senha, permite editar perfil e gerenciar conta/assinatura, e conclui também com recusa. Sem integração de publicação com Meta.

## Rollout e rollback
Migration aditiva sem backfill de autorização, seguida por backend e frontend. Nenhuma env. Testar em PostgreSQL local isolado. Rollback do código não remove escolhas nem colunas.
