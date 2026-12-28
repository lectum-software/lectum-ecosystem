# TASK-446 - Profissionais do feed resolvidos no servidor

## Escopo
Remover a lista de profissionais do contrato do ciclo persistido. Consultar os
inscritos da ativacao e validar videos originais/respostas pelo catalogo real,
incluindo tema, titularidade, disponibilidade e cadeia de respostas.

## Aceite
- [x] Pool obtido do banco, sem aceitar IDs de profissionais do chamador.
- [x] Sem video disponivel ou sem selo elegivel nao participa; video antigo participa.
- [x] Comunidade, ativacao e paginacao preservadas, inclusive paginas vazias.
- [x] Ciclo persistido usa o pool em inicio, retomada e avanco.
- [x] Integracao real, check, build e smoke local aprovados.

## Operacao
Sem schema, dependencia, env, ativacao ou publicacao. Rollback somente de codigo.
Leitura paginada e exaustiva, sem teto global que exclua silenciosamente a cauda;
ainda requer medicao de custo antes de ligar no feed publico. A fila continua
responsavel pela ordem; este catalogo nao altera posicoes nem contabiliza resultado.
Transporte HTTP de inicio/retomada/avanco, idempotencia de inicio e conexao frontend
permanecem pendentes, assim como preferencias completas e mistura de temas.

## Evidencias locais (0.1.987)
- 40 testes reais PostgreSQL/HTTP aprovados sem skips, incluindo sete novos
  cenarios do pool e retomada que ignora lista externa de profissionais.
- pnpm check integral e build backend aprovados.
- Backend compilado: /health, /ready e /ping retornaram 200.
- Aviso preexistente de engine do pnpm; integracao e smoke usaram Node 24.24.0.
- Sem alteracao visual, schema, flags, dependencias ou publicacao.
