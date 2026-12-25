# TASK-496 - Operacao segura de largada da distribuicao

## Escopo

Concluir integracao operacional da largada ja aprovada: sorteio unico de todos
os profissionais elegiveis, contadores novos no marco persistente, sem reset
em deploys. Comando interno consulta por padrao e exige confirmacao explicita
do operador para inicializar. Nenhuma execucao produtiva nesta task.

## Contrato

Enumerar profissionais por keyset, reutilizando catalogos existentes de
apresentacao, original e resposta. Sem voto, idade ou quantidade como vantagem.
Video indisponivel nao entra; profissional com somente apresentacao participa.
Inventario e somente leitura e nao imprime identidade de visitantes.
Aplicacao exige quantidade esperada para detectar inventario desatualizado e
todos os gates de escrita/distribuicao desligados. Marco existente e preservado.
CLI nao liga flags nem publica aplicacoes.

## Aceite

- [x] Inventario real reutiliza elegibilidade sem truncar paginas vazias.
- [x] Comando consulta por padrao, valida argumentos e impede ativacao acidental.
- [x] Testes reais verificam inventario, repeticao e conservacao do marco.
- [x] Documentar sequencia de publicacao, rollback e verificacoes pendentes.
- [x] Checks e commit local, sem push ou deploy.

## Evidencias locais - 2026-12-25

- Cinco testes focados, incluindo 105 profissionais temporarios, elegibilidade
  independente, contagem alterada, gates, concorrencia e repeticao.
- Regressao PostgreSQL completa: 412 testes aprovados, nenhum ignorado.
- Check raiz completo aprovado; testes opcionais de outros subsistemas mantem
  seus skips existentes. Nao significa validacao de integracoes externas reais.
- Build backend e health/ready/ping 200 em 0.1.1040, antes do bump documental.
  Build frontend desta rodada aprovado na TASK-495; nenhum frontend alterado aqui.
- Chrome real com banco local: seis cenarios de apresentacao, 390/1440px,
  diretorio individual/pooled e perfil, reproducao qualificada e entrada no perfil.
  Rede externa bloqueada; avisos de recursos bloqueados e LCP nao sao erro JS.
- Roteiro: VIDEO-DISTRIBUTION-RELEASE.md. Sem ativacao global produtiva, push/deploy.
- Feed/comunidade e reels reais em 390/1440px: apresentacao na terceira dobra
  apos interesse, video carregado/reproduzindo e fechamento aprovados. Capturas
  inspecionadas. Sem nova alteracao de layout. Versao do commit: 0.1.1041.
- Logs locais: .tmp/task496-focused.log, .tmp/task496-distribution.log,
  .tmp/task495-root-check.log, .tmp/task496-build.log,
  .tmp/task496-ui-smoke.log e .tmp/task496-feed-ui.log.
