# TASK-454 - Continuacao adaptativa dos reels apos o post

Status: validada localmente; sem ativacao.

## Escopo

Preservar todas as paginas de videos do post aberto, com o video selecionado
primeiro e a ordem existente. Depois do post, reutilizar o ciclo adaptativo e
exibir apenas o destaque escolhido de cada proximo post, nunca todas as respostas
dos posts seguintes. Sem novo layout, contrato HTTP, permissao ou flag.

## Criterios de aceite

- [x] Conectar o contexto da comunidade e os gates existentes ao viewer de post.
- [x] Terminar o post inicial antes de consumir destaques da fila.
- [x] Nao repetir os videos do post inicial nem consumir oportunidade sem reproducao.
- [x] Aguardar ciclo pendente, respeitar esgotamento e nao misturar catalogo legado.
- [x] Preservar fallback quando o motor estiver indisponivel/desativado.
- [x] Reconciliar remocao de destaques sem apagar respostas do post aberto.
- [x] Validar testes reais React/Chrome, contratos integrados, checks e build.

## Limites

O contexto segue a comunidade do post quando conhecido e a home caso contrario.
Nao amplia o contexto para outros temas, nem altera regras de interesse, fila,
exposicao ou contagem de contatos. O caminho legado permanece nos ambientes sem
ativacao/permissao. A montagem nao significa ativacao em producao.

## Evidencias

- Check integral aprovado (.tmp/task454-check.log); suites condicionais do
  repositorio mantem seus skips, sem tratar isso como prova de integracao.
- Build final frontend aprovado (.tmp/task454-frontend-build-final.log).
  Ambos executados com Node 24.22.3, dentro do intervalo suportado.

- 54 testes React/Chrome sem skips, cobrindo o adaptador, fila e host reais com
  transporte controlado: .tmp/task454-browser.log.
- 62 testes com PostgreSQL isolado, API HTTP e transporte frontend reais, sem
  skips: .tmp/task454-integration.log. Dados temporarios removidos.
- Pageshow preserva o viewer aberto; popstate e historico fechado continuam
  restauraveis. O retorno do perfil para destaque externo nao herda o token
  de ordem do post original nem reabre todas as suas respostas.
- Sem nova interface, segredo, dependencia, migration, endpoint ou flag.
  Nenhuma chamada ao WhatsApp ou ambiente publicado durante os testes.
