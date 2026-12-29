# Lectum → Muse — resumo diário e operação local, versão 0.1.1052

> Estado histórico anterior à versão 0.1.1053. Limites, retenção e rotas atualizados em [MUSE-STRUCTURED-MEDIA.md](MUSE-STRUCTURED-MEDIA.md).

28/12/2026, America/Sao_Paulo. Complemento ao relatório da versão 0.1.1051.
Implementação exclusivamente local. Preferências sociais e algoritmo preservados.
Nenhum push, merge, deploy, ativação, token real ou chamada ao provedor.

## O que muda para o Muse

A rota adicional `GET /api/private/ai-read/v1/feed/daily`, escopo `feed:read`,
entrega fotografias persistidas por dia civil, vídeo, psicólogo, superfície,
comunidade, versão da política de medição e versão do algoritmo.
Tema retorna null com motivo quando não existe informação autoritativa.

Filtros: `from`, `to` exclusivo, `video`, `psychologist`, `surface`,
`community`, `cursor`, `limit` (1–100, padrão 25). Intervalo máximo 366 dias,
apenas dias civis encerrados. A leitura ao vivo continua nas rotas
`/feed/videos` e `/feed/psychologists`, incluindo dia parcial identificado.

Exemplo de consulta:
`/api/private/ai-read/v1/feed/daily?from=2026-12-01&to=2026-12-28&limit=25`.

Cada linha contém os mesmos numeradores, denominadores, cobertura, amostra e
motivos de indisponibilidade do projetor ao vivo: entrega, recibo, exposição,
reprodução, qualificação, tempo efetivo, duração única, retenção, marcos,
fechamento, pulo, falha, ações e resultados vinculados. Guarda esses agregados,
sem sessão, visitante, exposição, texto, contato ou identidade de paciente.

**As séries diária e ao vivo não devem ser somadas.** Para combinar dias e
dimensões do agregado, somar numeradores e denominadores compatíveis, depois
calcular a taxa; nunca tirar média simples das taxas diárias. Separar versões
de política antes de comparar definições. Duração única continua sendo união
dentro de cada observação, somada entre observações, não pessoas únicas.

A resposta informa os dias disponíveis, instante de cada fotografia, expiração
e motivo dos dias ausentes. Nenhum dia ausente é convertido em zero. Um dia
preparado sem evidência indica ausência de registros, não prova tráfego zero.
O cursor fica vinculado aos filtros e revisões dos dias: reprocessamento durante
a paginação exige reinício (400), cursor ausente/vencido segue 410.
Exclusão/inativação de profissional também é respeitada na leitura atual; não
se promete snapshot imutável de elegibilidade entre páginas.

## Persistência e validade

Migration aditiva `20261229020000_muse_daily_rollups`, reservada com a frente
social após reconferência de HEAD/schema. Aplicada somente em
`127.0.0.1:55472/lectum_muse_test`.

- `muse_daily_runs`: dia, revisão, instante da fotografia, expiração, contagens
  operacionais e versão da definição.
- `muse_daily_rollups`: dimensões autorizadas e JSON dos agregados.
- Índices de dia, profissional/dia, vídeo/dia e expiração. Exclusão de profissional
  remove suas linhas por FK; exclusão do dia remove seus agregados.

O preparo usa transação Repeatable Read e lock por dia. Reprocessar substitui
a fotografia inteira, sem acrescentar contagens repetidas; erro desfaz o lote.
Não grava resumo parcial quando alcança o limite. Redução inesperada da população
fonte bloqueia a substituição para evitar apagar histórico após perda da fonte.

Um lote cobre um dia fechado recente, até 28 dias antes da execução. Isso deixa
margem antes da retenção individual atual de 30 dias. Fontes já expiradas bloqueiam
o lote, e o passado sem registro não é reconstruído. Eventos recebidos depois da
fotografia só entram em novo preparo enquanto a fonte ainda está disponível.
Dia civil encerrado **não significa** todos os eventos definitivamente fechados.

Limites iniciais: até 100 códigos de vídeo e 1.000 grupos por dia, em páginas
de 5 vídeos; máximo 5.000 entregas/10.000 observações por página interna,
statement timeout 10 s e transação 60 s. Excesso falha atomicamente.
O piloto precisa confirmar que esses limites comportam seu volume; agregação SQL
para volumes maiores continua fora desta entrega.

## Retenção: preparada, sem prazo aprovado

`MUSE_DAILY_RETENTION_DAYS` permanece vazio. A implementação aceita 31–730 dias
como faixa técnica, **não como aprovação de qualquer prazo**. Sem valor explícito
e flag de preparo, não grava agregados. Expiração é ancorada no fim do dia de
referência, e não prorrogada a cada reprocessamento com o mesmo prazo.

Os 90 dias usados no teste são exclusivamente uma fixture, não uma decisão de
privacidade. A retenção de agregado por psicólogo ainda depende de aprovação.
Excluir evidência individual no prazo aprovado tem prioridade: nunca retardar
a exclusão para esperar o agregado; se o preparo falhou, alertar a perda de
comparabilidade. Não existe scheduler novo.

## Alertas e operação

Comando local de avaliação, somente leitura, saída JSON e sem chamar o provedor:
`pnpm --dir backend exec tsx src/operations/observability/muse-local.ts check`.

Também funciona no build:
`node backend/dist/operations/observability/muse-local.js check`.

Códigos de saída: 0 = nenhum limiar excedido, 2 = alerta, 3 = avaliação/operação
indisponível. Saída 0 com amostra insuficiente **não significa coleta saudável**.
Uma falha do banco emite apenas código fixo, sem SQL ou exceção interna.

Regras iniciais, explicitamente propostas para o piloto:

| Sinal | Janela / limiar |
|---|---|
| Recibo de player | Coorte das últimas 24 h, excluindo 10 min recentes; <80%, mínimo 20 entregas |
| Fechamento confiável | Mesma coorte; <80%, mínimo 20 observações |
| HTTP 422 | Pelo menos 1 em 15 min |
| HTTP 429 | Pelo menos 5 em 15 min |
| HTTP 503 | Pelo menos 1 em 15 min; crítico |
| Retenção individual/agregado/auditoria | Qualquer vencido; auditoria usa prazo atual preparado de 90 dias |
| Readiness | Evidência ready com mais de 24 h, lease preparing vencido, ou unavailable com 3 tentativas |
| Dias não preparados | Dia com entrega observada e sem fotografia, nos últimos 27 dias |
| Fotografia desatualizada | Mais de 48 h sem atualizar fotografia recente |

Backlogs são contados até 1.001 e declarados limitados, não apresentados como
totais exatos acima desse limite. Fechamentos tardios podem afetar o alerta;
80% não é taxa de conversão nem meta de negócio.

O código do backend agora emite eventos locais de código fixo para falha/descarte
do gravador, rejeição/falha de medição e respostas 422/429/503. A emissão começa
desligada por `MUSE_OPERATIONAL_ALERTS_ENABLED=false`. Quando explicitamente
habilitada, no máximo um log por código/minuto/processo, com contador acumulado
e início do processo. Nenhum payload, URL, IP, user-agent, token ou ID de pessoa.

Esses contadores reiniciam com o processo: **perda global durável continua
desconhecida**. A CLI separada não consegue ler o contador da aplicação e retorna
null com motivo. O operador precisa consumir logs de todas as instâncias.
Falha de auditoria pode impedir o próprio registro no banco; o sinal local
503 cobre essa limitação enquanto logs estiverem habilitados e disponíveis.

O coletor de logs, destino de notificações, periodicidade, deduplicação externa
e teste de alerta em ambiente real permanecem etapa operacional autorizada.
Não foi criado cron, webhook, rotina em provedor nem enviado aviso externo.

## Comandos preparados

Executar a partir da raiz do clone, depois de verificar que DATABASE_URL aponta
para o ambiente expressamente autorizado. Aqui só foi usado o banco dedicado.

- Prévia de um dia: `pnpm --dir backend exec tsx src/operations/observability/muse-local.ts daily AAAA-MM-DD`.
- Aplicação: mesmo comando com `--apply`, somente após configurar a flag e o
  prazo aprovado. Não é autorização para executar em produção.
- Prévia de exclusão: `pnpm --dir backend exec tsx src/operations/observability/muse-local.ts purge`.
- Exclusão: mesmo comando com `--apply`, exigindo flag separada; lote de até 31
  dias vencidos. Não apaga dados individuais nem chama provedor.

Após futura ativação, o operador deverá preparar D-1 e reprocessar dias recentes
antes de completar 28 dias, conferir alertas e executar exclusão conforme política.
Concorrência ou timeout retorna falha sem gravação parcial; repetir o lote após
inspecionar a causa. A CLI usa códigos de erro permitidos, sem mensagens cruas.

Flags backend, todas false por padrão:
`MUSE_DAILY_ROLLUP_ENABLED`, `MUSE_DAILY_RETENTION_ENABLED`,
`MUSE_OPERATIONAL_ALERTS_ENABLED`. Prazo: `MUSE_DAILY_RETENTION_DAYS`, vazio.
Flags anteriores de captura, medição, histórico e download continuam desligadas.
Sem preparo no GET. Rollback desliga as rotinas e volta ao leitor anterior;
mantém as tabelas aditivas, sem apagar nem reverter migration aplicada.

Custo esperado depende de grupos/dia × tamanho do JSON × dias retidos; evidência
individual não é copiada. Não há custo de provedor de mídia nesse preparo.
Medir bytes reais/índices e latência no piloto antes de ampliar prazo/volume.

## Reconciliação local entre frentes

Outra frente: HEAD `4a7d938d5`, versão 0.1.1050, TASK-502 e ADR-0772 sociais,
workspace limpo e nenhuma mudança de schema pendente, conforme confirmação.
Neste clone a medição Muse foi renumerada para TASK-505 e o ADR da API para
ADR-0776. Nova tarefa TASK-506 / ADR-0777. Links e índices locais atualizados.
As cinco versões de manifest foram incrementadas uma vez para 0.1.1052.
Nenhum merge, cherry-pick ou alteração do checkout da outra frente.

A eventual consolidação ainda precisa verificar novamente HEAD e novas colisões,
pois esta conferência não reserva globalmente números para trabalhos futuros.

## Validação e pendências

Validação local concluída; evidências abaixo.
Permanecem externos: privacidade, aviso, recusa/revogação, retenção, Google, export
de 18/12/2026, credenciais, provedor/proxy/logs/custos, publicação e ativação.
Sequência de sessão, jornada completa exposta, sessões diárias, snapshot global
do monitoring e cancelamento/renovação fora do Stripe continuam fora desta fatia.


## Evidência executada nesta rodada

- Um comando completo `pnpm check` concluído com exit code 0, cobrindo guards da
  raiz e frontend, backend, admin e vídeo. Log: muse-daily-root-check.log.
- Backend: 1.956 testes, 1.843 aprovados, zero falhas, 113 condicionais ignorados.
  Serviço de vídeo: 100 aprovados, zero falhas, 16 condicionais ignorados.
- Suíte direcionada: 7 aprovados, zero falhas e zero ignorados. PostgreSQL/HTTP
  reais; snapshot, retenção, limites atômicos, escopo, revisão de cursor,
  privacidade, readiness, alertas, autenticação, medição e volume.
  Log: muse-daily-tests.log. Fixtures sintéticas, sem substituir aceite real.
- Ensaio de 10.000 entregas: consultas limitadas concluídas em 931 ms nesta
  execução. EXPLAIN da consulta auxiliar: 3,192 ms, Seq Scan escolhido pelo
  PostgreSQL para essa população sintética. Índices presentes; não é SLA de
  produção nem evidência de um plano único obrigatório.
- Smoke local da aplicação: /health 200, /ready 200, rota diária 404 com integração
  desligada. Sem iniciar bootstrap/schedulers. Log: muse-daily-smoke.log.
- Avaliação operacional real: saída 0, nenhuma evidência coletada, cobertura null,
  amostra insuficiente e perda global null. Não rotulada como coleta saudável.
  Arquivo: muse-daily-health.json.
- Migration aplicada, schema sincronizado. Estado final: histórico disabled,
  activation_count=0; zero fixtures restantes de entregas, observações e resumos.
  Arquivo: muse-daily-db-state.json.
- git diff --check aprovado. Versões sincronizadas em 0.1.1052.

Janela medida desde a criação da TASK-506: 20:14–20:31, cerca de 17 minutos,
America/Sao_Paulo. Inclui implementação, validação e documentação a partir desse
marco; inspeção/coordenação anteriores e fechamento do commit não estão somados.
Não foi medido tempo separado de cada subitem.

Build final do backend aprovado (exit code 0), incluindo geração Prisma, TypeScript
e resolução de aliases. Log: muse-daily-build.log.
