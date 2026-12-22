# TASK-485 - Consolidacao definitiva antes da retencao

Status: validada localmente; sem ativacao.

## Escopo

Fechar dias UTC que ultrapassaram a janela de 90 dias, salvando estatisticas
por video/profissional/contexto antes do descarte atomico das exposicoes e
acoes individuais. Dias incompletos, contatos pendentes, excesso de volume ou
falha transacional impedem descarte. Resumos fechados nao podem ser sobrescritos.

Separar relatorio historico do saldo vitalicio de contatos. Historico fechado
representa o que estava confirmado no fechamento; conciliacao futura de
identidades continua corrigindo o saldo vivo da fila, sem reter novos detalhes
individuais apenas para reescrever o passado.

## Criterios

- [x] Exclusao e resumo duravel confirmam juntos ou ambos sao revertidos.
- [x] Escritores e fechamento compartilham barreira por ativacao/dia.
- [x] Recusas por idade, pendencia e volume nao alteram evidencias.
- [x] Leitor identifica historico fechado sem somar dados brutos sobrepostos.
- [x] Memoria minima, preferencias e deduplicacao vitalicia sao preservadas.
- [x] Execucao limitada, desativada por padrao e com pausa operacional.
- [x] Testes reais de concorrencia, rollback e repeticao; checks/build/smoke.

## Validacao local

- Suite real de distribuicao no PostgreSQL isolado: 359 testes, zero falhas/skips.
- Snapshot/historico/fechamento: 24 testes reais apos extracao do validador comum.
- pnpm check completo: aprovado; skips opt-in nao substituem a suite real acima.
- Build backend e health/ready/ping 200 na versao 0.1.1031.
- Inventario compilado somente leitura confirmou estado inativo.
- Sem acesso, limpeza, push, deploy ou alteracao de flags em producao.

## Operacao

Nao executar limpeza em producao durante desenvolvimento. Ativacao depende
de publicacao aprovada e inventario/dry-run dos dias elegiveis. Consolidacao
agregada nao guarda visitante, sessao, usuario do paciente ou fonte individual;
isso nao equivale a uma garantia de anonimizacao.
Rollback pausa a rotina; dados ja descartados nao sao recuperaveis do resumo.

Env opcional backend-only VIDEO_DISTRIBUTION_RETENTION_ENABLED=false exige tambem
VIDEO_DISTRIBUTION_RESULTS_ENABLED=true. Uma rodada fecha no maximo um dia a cada
dez minutos. O inventario nao modifica dados, mesmo com flags habilitadas:
node --enable-source-maps dist/operations/video-distribution/inspect-retention.js.
Ativar somente apos atualizar todos os escritores/leitores, revisar inventario
e receber autorizacao operacional. Sem migration ou pacote novo.
