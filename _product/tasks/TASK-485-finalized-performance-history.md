# TASK-485 - Consolidacao definitiva antes da retencao

Status: planejada; sem ativacao.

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

- [ ] Exclusao e resumo duravel confirmam juntos ou ambos sao revertidos.
- [ ] Escritores e fechamento compartilham barreira por ativacao/dia.
- [ ] Recusas por idade, pendencia e volume nao alteram evidencias.
- [ ] Leitor identifica historico fechado sem somar dados brutos sobrepostos.
- [ ] Memoria minima, preferencias e deduplicacao vitalicia sao preservadas.
- [ ] Execucao limitada, desativada por padrao e com pausa operacional.
- [ ] Testes reais de concorrencia, rollback e repeticao; checks/build/smoke.

## Operacao

Nao executar limpeza em producao durante desenvolvimento. Ativacao depende
de publicacao aprovada e inventario/dry-run dos dias elegiveis. Consolidacao
anonima nao guarda visitante, sessao, usuario do paciente ou fonte individual.
Rollback pausa a rotina; dados ja descartados nao sao recuperaveis do resumo.
