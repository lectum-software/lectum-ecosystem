# TASK-449 - Estado compartilhado de profissionais ocultos

## Escopo
Preparar o cliente autenticado e o cache compartilhado da preferencia explicita.
Sem montar controles que o feed legado ainda nao respeita. Sem layout novo.

## Aceite
- [x] Contratos validados; falhas nao significam lista vazia nem sucesso.
- [x] Cache separado por conta e operacoes de escrita serializadas.
- [x] Atualizacao somente apos confirmacao; troca de conta invalida operacoes antigas.
- [x] Testes do cache real TanStack Query e check do repositorio.

## Operacao
Sem migration, dependencia, push, deploy ou ativacao. API real da TASK-448.
Testes unitarios isolam o transporte; nao substituem os testes HTTP/PostgreSQL
da task anterior. UI, visitante deslogado e conexao do feed continuam pendentes.
Rollback remove o consumidor sem apagar preferencias persistidas.

## Evidencias
- 11 testes novos aprovados: concorrencia, cancelamento, falha, isolamento,
  logout, reconhecimento divergente, compatibilidade aditiva e entrada estrita.
- Suite de preferencias: 19 aprovados, dois testes de browser preexistentes
  opt-in nao executados. Nenhuma mudanca visual nesta etapa.
- Check geral aprovado com ambiente local de testes; typecheck frontend
  repetido apos ajuste de compatibilidade aprovado. Versao local 0.1.990.
- Sem build visual ou smoke backend novo: nenhuma rota/tela/backend alterado.
