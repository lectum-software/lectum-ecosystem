# TASK-457 - Temas ocultados nas recomendacoes

Status: backend validado localmente; controles visuais pendentes, sem ativacao.

## Escopo

Persistir a escolha aprovada de nao receber um tema, separada dos interesses
declarados e reversivel. Aplicar a home sem afetar acesso direto a comunidade,
fila comercial ou outras pessoas. A interface so deve confirmar escolhas que
o consumidor consiga aplicar.

## Criterios de aceite

- [x] API autenticada e registro privado por conta/tema, sem nova permissao.
- [x] Restauracao possivel mesmo apos desativacao da comunidade.
- [x] Ocultacao prevalece sobre interesse e retomada na home adaptativa.
- [x] Fallback sem medicao respeita a mesma escolha antes da paginacao.
- [x] Consultas diretas de comunidade continuam acessiveis.
- [x] Validar banco, isolamento, concorrencia, dominio, checks e build.

## Verificacao

- 63 testes focados de dominio/catalogo/API com PostgreSQL: aprovados, sem skips.
- 67 testes de fluxo/API autenticada com PostgreSQL: aprovados, sem skips.
- 10 testes de entrega frontend: aprovados, incluindo retomada filtrada vazia
  seguida de avancar, sem fabricar observacoes ou encerrar a rolagem.
- pnpm check integral e build backend aprovados (0.1.1003).
- Smoke do backend compilado: health/ready/ping 200, API privada anonima 401.
- Primeiro build sem DATABASE_URL interrompido pelo Prisma; repetido com banco
  local isolado. Nenhuma dependencia produtiva utilizada.
- Logs locais: .tmp/task457-hidden-theme-tests.log,
  .tmp/task457-hidden-flow-tests.log, .tmp/task457-check.log,
  .tmp/task457-backend-build.log. git diff --check aprovado.

## Operacao

Contrato aditivo e armazenamento existente; sem migration, dependencia ou flag
nova. Backend precede controles visuais. Sem push/deploy. Rollback preserva
preferencias, mas consumidor anterior nao aplica ocultacao de tema; nao ativar
os controles antes de concluir os consumidores.
