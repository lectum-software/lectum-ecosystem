# TASK-456 - Temas explicitos da conta na selecao do feed

Status: validada localmente; sem ativacao.

## Escopo

Aplicar a mistura aprovada em 21/12/2026 para escolhas persistidas na conta
ou escolhas explicitas locais do visitante:
preservar interessados, alternar temas nas vagas novas, respeitar fila por tema,
e recorrer aos demais temas somente quando nao houver outra escolha elegivel.

## Criterios de aceite

- [x] Ler preferencias da conta autenticada, nunca identidade/ordem do cliente.
- [x] Visitante envia somente IDs de temas; conta autenticada ignora escolhas anonimas.
- [x] Resolver IDs contra comunidades ativas e nao excluidas.
- [x] Preservar interessados, disponibilidade, contatos, vistos e reserva de uma vaga.
- [x] Alternar temas mantendo o ranking dos videos dentro do tema.
- [x] Nao mudar a fila global ou afetar outra conta.
- [x] Nao aplicar preferencias da home ao filtro rigido de uma comunidade.
- [x] Validar o caminho real API/autenticacao/PostgreSQL e testes de dominio.
- [x] Check integral e builds backend/frontend.

## Evidencias e limites

- 24 testes de selecao aprovados e 63 testes reais API/PostgreSQL/frontend
  aprovados sem skips: .tmp/task456-themes-integration-final.log.
- 15 testes do cliente de transporte, incluindo temas apenas na home,
  alteracao de escolhas entre requisicoes e recusa sem permissao.
- Montagem da modal/pergunta ainda depende da TASK-409/455.
  Nenhum desses componentes foi montado prematuramente.
- Continuacao usa o ultimo tema entregue como ponto de partida para alternancia.
  Atualizar preferencia nao embaralha a dobra entregue nem remove interessados.
- Contrato HTTP aditivo: themeCommunityIds opcional, ate 500 IDs, validado contra
  catalogo ativo apenas para visitantes. Conta usa estado do banco, nunca herda
  as escolhas locais do visitante. Slugs e ordem de profissionais sao recusados.
- Cliente envia temas somente na home e depois do gate de permissao existente;
  nao copia temas para o estado persistido da fila nem concede medicao.
- Sem nova permissao, schema, dependencia ou ativacao. Nao publicado.
- Builds backend e frontend aprovados: .tmp/task456-backend-build-final.log
  e .tmp/task456-frontend-build.log.
- Primeira checagem encontrou falso positivo do guard em callback de teste de
  reels; callback reescrito como bloco sem mudar comportamento ou enfraquecer
  guard. Rerun intermediario encontrou formato de arquivo ainda em edicao.
  Execucao final integral aprovada: .tmp/task456-check-complete.log.
  Suites externas condicionais mantiveram seus skips; as 63 integracoes locais
  especificas foram executadas sem skips.
