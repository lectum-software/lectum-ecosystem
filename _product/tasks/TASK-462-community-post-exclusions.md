# TASK-462 - Preferencias na consulta tradicional da comunidade

Status: concluida e validada localmente; sem ativacao.

## Escopo

Aplicar profissionais ocultados antes da selecao de destaque e da paginacao
da comunidade. Visitantes enviam escolhas explicitas no corpo, sem permissao
de medicao implicita. Preferencias da conta prevalecem sobre as do visitante.

## Criterios de aceite

- [x] Conta e visitante filtram antes da paginacao e da contagem.
- [x] Destaque e avatares auxiliares respeitam a exclusao.
- [x] Busca e ordenacoes nao personalizadas preservam contrato.
- [x] Cliente tolera backend anterior sem importar escolhas entre identidades.
- [x] Testes locais e checks afetados aprovados.

Sem migracao, dependencia ou variavel nova. Sem push ou deploy.

## Evidencias locais

- PostgreSQL/HTTP real: visitante, conta, isolamento, restauracao, busca,
  limites de payload, contagem/paginas e substituicao do destaque.
- Transporte real Axios: escolhas fora da URL, identidade alterada durante
  interceptacao, fallback 404, erro 503 preservado e ausencia de escrita.
- Teste de onboarding em Chrome: duas verificacoes aprovadas, nenhum skip.
- Typecheck frontend, pnpm check completo e build backend aprovados.
- Smoke do backend compilado: /health, /ready e /ping responderam 200,
  usando PostgreSQL isolado, sem iniciar bootstrap/jobs.
- Primeira compilacao identificou apenas tipagem de JSON no teste novo;
  resposta passou a ser validada com Zod, e teste PostgreSQL repetido com sucesso.
- Rollback: frontend tolera 404/405; backend anterior ignora o recurso novo.
  Risco: durante rollout anterior, projecao local nao corrige contagem remota.
  Ordem de publicacao: backend antes de frontend; nenhuma acao manual agora.
