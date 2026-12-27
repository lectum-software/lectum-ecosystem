# TASK-498 - Fila contextual sem medicao

## Pedido
Separar a ordenacao global do feed do aprendizado individual. Nao exigir permissao
de medicao para consultar a fila, selecionar o melhor video ou respeitar temas explicitos.

## Escopo
- Feed Em destaque da home e da comunidade: catalogo elegivel, fila global,
  desempenho agregado e selecao do video antes da paginacao.
- Mesmo contrato de posts; um post por pagina completa, sem apagar conteudo.
- Sem identidade de analytics, estado adaptativo, exposicao, memoria ou resultado
  de contato produzido por esta leitura. Guards existentes permanecem.
- Ordenacoes alternativas, busca e seguindo preservados. Flag do feed preservada.
- Dobras que aprendem com o visitante continuam exigindo permissao.

## Aceite
- [x] Testes de fila, escolha de video, tema, reserva e post compartilhado.
- [x] Ensaio local sem permissao: feed responde, sem gravar medicao.
- [x] Typecheck e build do backend.
- [x] ADR e commit local; sem push/deploy.

## Operacao
Sem migration ou variavel de runtime nova. CONTEXTUAL_FEED_REHEARSAL_TEST e
opcional, false por padrao, exclusivo do teste no banco local. Usa VIDEO_DISTRIBUTION_FEED_ENABLED e ativacao
existentes. Rollback pela flag ou revert do commit. Publicacao nao autorizada
nesta task. Sem alteracao de layout.

## Evidencias locais
- Backend check: 1824 testes aprovados, 105 opt-in ignorados, zero falhas.
- Ensaio PostgreSQL executado separadamente: catalogos paginado/em lote equivalentes,
  mesma cobertura de posts, paginacao, comunidade, preferencias e ocultacoes.
  Contagens de dez tabelas de medicao/estado permaneceram iguais.
- Playwright Chrome mobile/desktop: feed antes do consentimento sem novas exposicoes;
  apos consentimento, reproducao real qualificada e contato simulado registrado.
- Backend build aprovado; /health e /ready locais saudaveis.
- Servidor de ensaio reiniciado em 127.0.0.1:3195 com backend 0.1.1045.
- Check da raiz passou pelas verificacoes estruturais e frontend; parou na
  classificacao da nova env de teste no template de producao. Exclusao local
  documentada e os seis testes desse arquivo reexecutados com sucesso.
  Etapas restantes admin/check e video/check executadas separadamente e aprovadas.
