# TASK-445 - Encerramento validado da observacao da dobra

## Escopo
Admitir o encerramento de uma entrega atual por identidade, snapshot e revisao.
O cliente informa somente IDs; retencao e interesse continuam calculados no servidor.
Rota aditiva de analytics, protegida pelas flags e permissoes existentes.
Nao conecta nem ativa a paginacao adaptativa publica nesta etapa.

## Aceite
- [x] Encerramento monotono e idempotente, sem aceitar contadores do cliente.
- [x] Concorrencia, entrega antiga, outro visitante e falta de permissao tratados.
- [x] Encerramento sem medicao nao implica desinteresse nem oportunidade.
- [x] Retencao/perfil posteriores ao encerramento preservam interesse no avanco.
- [x] HTTP e PostgreSQL reais, check geral, build e saude local aprovados.

## Operacao
Sem migration ou dependencia nova. Rota inerte sem as flags de exposicoes e
resultados; clientes antigos continuam compativeis. Nenhum push/deploy.

## Evidencias locais (0.1.986)
- Integracao PostgreSQL/HTTP real: 33 testes aprovados sem skips; oito novos
  cenarios de encerramento e cobertura adicional de permissao revogada/conta
  inativa/visitante vinculado/ativacao incorreta no repositorio.
- pnpm check integral aprovado. Build backend aprovado apos corrigir duas
  verificacoes de nulidade no helper de testes, sem alteracao de comportamento.
- Smoke do backend compilado: /health, /ready e /ping retornaram 200.
- Aviso preexistente de engine do pnpm; integracao e smoke usaram Node 24.24.0.
- Sem mudanca visual, schema, flags ou dependencias. Emissao frontend e
  transporte da paginacao adaptativa permanecem pendentes.
