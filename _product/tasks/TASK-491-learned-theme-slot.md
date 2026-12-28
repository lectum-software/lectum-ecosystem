# TASK-491 - Vaga limitada para tema aprendido

## Escopo aprovado

Na home, ate uma vaga nova por dobra pode usar um tema aprendido pela navegacao. Nao deslocar continuacoes de interesse, nao incluir temas ocultados e preservar o consentimento atual. Sem alteracao visual, push ou ativacao.

## Implementacao inicial

- Evidencia positiva: retencao ja aprovada (50% e 15s, ou 60s, com visibilidade qualificada). Passagem, perfil e contato nao inferem tema: podem refletir afinidade com o profissional.
- Consolidar apenas a ultima evidencia positiva por visitante/comunidade/ativacao; nao copiar o historico detalhado. Temas aprendidos mais recentemente sao tentados primeiro. Nao alterar escolhas explicitas nem seguir comunidades.
- Consolidacao transacional no recebimento da evidencia, antes do descarte de eventos de 90 dias. Reinicio do aprendizado remove o consolidado e impede ressuscitar evidencias anteriores.
- A vaga integra as cinco existentes, compartilha o teto de lancamento e respeita os niveis inedito/pulado/visto. Sem tema aprendido elegivel, segue a selecao existente; o fallback normal nao passa a ser proibido.
- Dentro de comunidade, nao ampliar temas. Leitura limitada ao titular e aliases comprovados, sem fingerprint.

## Aceite

- [x] Politica e regressao da vaga limitada.
- [x] Consolidacao idempotente, consentimento e reinicio testados em PostgreSQL isolado.
- [x] Integracao na home sem aceitar temas inferidos do cliente.
- [x] Migration aditiva, checks/build, ADR e commit local.

## Evidencias locais

- Migration aplicada por db:migrate no PostgreSQL isolado 127.0.0.1:55461,
  banco lectum_distribution_test; sem reset ou db push.
- Typecheck e build backend aprovados; health/ready/ping retornaram 200 no
  backend compilado 0.1.1035. Nenhum scheduler foi iniciado pelo smoke.
- Regressao completa: 382 testes PostgreSQL aprovados, zero skips, incluindo retirada
  tardia de permissao, reset concorrente com claim e composicao home/comunidade.
- Check raiz aprovado. Protecao adicional para reset emitido pelo backend anterior
  passou em 24 testes focados; check/build backend final repetidos separadamente.
- Sem layout novo, dependencia, env, push ou deploy.
- Check backend final: 1812 aprovados, 100 testes opt-in ignorados, nenhuma falha.
  Os testes de distribuicao em banco foram executados separadamente sem skips.
  Bump do commit identifica 0.1.1036; artefato/smoke local compilado em 0.1.1035.
