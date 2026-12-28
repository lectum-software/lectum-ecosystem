# TASK-438 - Atribuicao confiavel das acoes auxiliares

Status: validada localmente; sem ativacao.
Data: 2026-12-20.

## Escopo
Persistir util, salvar, compartilhar e favoritar a partir de exposicao emitida
e acao real do mesmo usuario. Sem pontuar simples toque nem aceitar pesos,
datas, autor ou video arbitrarios do navegador.

## Criterios
- [x] Alvo, autor, midia, identidade e permissao revalidados.
- [x] Fonte real posterior a entrega, sem duplicar oportunidade nem reutilizar
      a mesma revisao da acao entre entregas.
- [x] API aditiva desligada pelas flags existentes.
- [x] Migration expansiva, PostgreSQL/HTTP real, checks, build e saude.
- [x] ADR e task atualizados para commit local; sem publicacao.

## Limites e operacao
Admissao inicial para usuarios autenticados: compartilhamento anonimo exige
vinculo confiavel entre dispositivo legado e visitante antes de entrar.
Nao altera acao original nem fila. Transporte frontend e consulta conjunta
de performance ficam pendentes. Nao altera pesos aprovados.
Tabela nova com cascade da exposicao, sem backfill/coluna obrigatoria legada.
Aplicar migration antes do backend novo; versao anterior ignora tabela.
Rollback de codigo mantem tabela. Sem flag, segredo, dependencia ou layout novo.
Nao apagar eventos em 90 dias antes da consolidacao duravel.

## Validacao local (0.1.979)
- db:migrate e db:generate em PostgreSQL isolado, sem reset.
- 55 testes reais PostgreSQL/HTTP aprovados, sem skips: catalogo, atribuicao
  auxiliar, entrada no perfil e consultas de conversao/visita.
- Backend check: 1774 aprovados, 84 skips das suites opt-in; build aprovado.
- Typecheck e integracao direta no Node 24.24.0. Scripts pnpm ainda usam
  Node 24.16.0 e emitem aviso de engine; toolchain nao alterada nesta task.
- App compilado com flags desligadas: /health, /ready e /ping 200;
  versao 0.1.979 conferida. Sem bootstrap de jobs/provedores externos.
