# Medição por vídeo — revisão local para ativação futura

28/12/2026. TASK-502 / ADR-0773. **Coleta nova desligada. Endpoints Muse do feed adiados.**

## Base e isolamento

Clone: work/lectum-muse-feed, branch homolog. Base local confirmada:
95c02e51460e92f5fe823281b3594059a34883dd (0.1.1048), incluindo retorno ao diretório.
O trabalho Muse anterior foi reaplicado no clone; a ADR Muse foi renumerada para
0772 para evitar colisão com a ADR da correção de navegação. Sem merge.

Coordenação recebida das duas frentes em 28/12: não havia nova migration/reserva
conflitante. Propriedade das novas tabelas Muse confirmada.
Migration reservada: 20261228180000_muse_video_measurement_v1.
Aplicada apenas em 127.0.0.1:55472/lectum_muse_test, após as três migrations do feed
pendentes nesse banco. Nenhum reset. Na reaplicação inicial, a conversão de finais
de linha dos dois SQLs Muse antigos causou divergência de checksum; restaurei os
bytes originais do clone anterior e só então o migrate dev passou. Não alterei
o conteúdo lógico nem o histórico aplicado dessas migrations.

## Definições — muse-video-v1

| Termo | Regra |
|---|---|
| Entrega | Uma seleção/recibo emitido pelo servidor, identificado por exposure_id. Reenvio do mesmo recibo não cria outra entrega. |
| Recebimento no player | Existe snapshot admitido de observação daquele recibo; não significa que apareceu na tela. |
| Exposição efetiva | Pelo menos 80% do player visível por 1.000 ms contínuos, documento visível e sem modal visível encobrindo-o. |
| Reprodução mensurável | Pelo menos 250 ms de avanço real do vídeo, visível a 80%, sem buffering, pausa ou aba oculta. |
| Visualização qualificada | Pelo menos 5.000 ms efetivos na observação; preserva o limiar existente. |
| Tempo efetivo | Tempo real assistido em intervalos válidos; reprodução acelerada não multiplica tempo de atenção. |
| Duração única assistida | União dos trechos de mídia vistos na observação; rever um trecho não aumenta essa duração. |
| Percentual | Duração única / duração confiável do arquivo. Sem duração confiável: null. |
| Marcos | 25%, 50%, 75% e 100% de conteúdo único observado; marcos cumulativos. |
| Chegada ao final | Evento ended separado de 100% assistido; avançar pelo seek até o fim não comprova conteúdo assistido. |
| Repetição | Novo playing após ended ou volta do fim ao começo em loop; seek isolado não conta como replay. |
| Pausa / sair do mudo | Eventos observados do player. Não se presume intenção humana: pausa pode ser programática. |
| Fechamento confiável | Passagem real por rolagem para fora da tela, ou término observado, sem falha técnica posterior ao início nem truncamento. |
| Pulo rápido | Exposto, reprodução mensurável, encerrado por rolagem, menos de 2.000 ms efetivos e conteúdo incompleto, com duração conhecida e fechamento confiável. |
| Passou sem reprodução | Rolagem observada sem reprodução mensurável. Não é pulo rápido nem desinteresse. |
| Falha técnica | Error observado; waiting/stalled depois de começar a reprodução. Espera inicial é registrada separadamente nos eventos. |

Observações de players transferidos entre inline e tela cheia são separadas e
não se sobrepõem pelo mecanismo existente de propriedade do player. Voltar ao
mesmo recibo pode produzir outra observação; não duplica a entrega. O resumo
distingue denominadores de entregas e observações.

Posição/dobra do feed adaptativo são as decisões lógicas do servidor, não uma
medição de pixels da tela. Motivos preservados exatamente: queue, launch,
continuation, presentation. Versão de seleção: distribution-0.1.1048, a base
cuja política foi preservada. Outras superfícies recebem catalog_delivery;
posição/dobra ficam null onde não há vínculo servidor autoritativo. Não usar
essas linhas para comparar desempenho por posição do feed adaptativo.

## Estados e cobertura

- Sem entrega registrada: desconhecido. Catálogo sem linha não equivale a zero.
- Entrega sem snapshot: entregue, sem recebimento/exposição observada.
- Snapshot sem exposição: recebimento observado; exposição efetiva não comprovada.
- Exposto sem reprodução mensurável: separar passagem observada de permanência.
- Reprodução sem fechamento confiável: tempo disponível, desfecho desconhecido.
- Medição parcial: limite atingido ou relógio inconsistente; não classifica pulo.
- Falha técnica: não se presume rejeição do conteúdo.

Cada taxa usa numerador e denominador explícitos. Tempo médio usa observações com
tempo mensurado; retenção usa observações com duração confiável; pulo rápido usa
somente observações elegíveis e encerradas. Não comparar a taxa de pulo novo com
o diagnóstico antigo sem conferir suas definições/coortes.

## Tabelas e cadeia

muse_video_deliveries:
exposure_id (PK/FK), professional_id, video_key, video_asset_id quando conhecido,
community_slug, surface, flow_ref pseudonimizada, position, fold, reason,
algorithm_version, policy_version, delivered_at e expires_at.

muse_video_measurements:
id da observação (PK), exposure_id (FK), session_ref pseudonimizada, revision,
payload_hash, snapshot validado, métricas derivadas, first_received_at e received_at.

O snapshot guarda apenas tempos relativos, intervalos de mídia, visibilidade,
eventos enumerados, encerramento e cobertura. Sem nome/conta de paciente,
texto, IP, user-agent, URL de mídia ou campos livres.

Resultados reutilizam os vínculos já registrados:
distribution_profile_entries.exposure_id, distribution_video_actions.exposure_id
e contact_requests.distribution_exposure_id. Contatos sem vínculo ficam fora.
Salvamento/voto contam pela fonte autoritativa existente; não se somam eventos
GA4/Meta ou snapshots canônicos de analytics a esses resultados. Clique não
comprova mensagem, consulta, paciente adquirido nem causalidade do vídeo.

## Admissão e falhas

Nova rota de coleta interna:
POST /api/public/analytics/distribution-exposure/measurement.
Não é um endpoint de leitura Muse. Exige os gates existentes, nova flag,
permissão atual, sessão existente e posse válida da exposição.

Identidade idempotente: observação + revisão. Mesmo payload retorna aceito sem
duplicação; revisão igual com conteúdo diferente é conflito; revisão atrasada
é no-op. Snapshot monotônico, sem apagar eventos/intervalos anteriores.
Máximo de 1.000 intervalos, 128 eventos, 6 horas por observação e 500 observações
por entrega. Saturação no browser é explicitamente parcial.

Horário absoluto vem do servidor. O cliente usa performance.now; timestamps de
relógio civil não são aceitos. Crescimento relativo fica limitado ao tempo do
servidor, com tolerância de 2 segundos, e à idade da exposição.

Transporte: um envio ativo e um snapshot cumulativo pendente, timeout de 5 segundos,
até três tentativas; nenhuma espera adicionada à navegação ou reprodução.
Sem outbox persistente no browser. Recusa interrompe coleta/envio; não fabrica
um fechamento nem replay retroativo.

O ledger é escrito após a confirmação do estado do feed, em uma fila local
limitada a 32 operações e com timeout curto. Essa escolha preserva reprodução e
distribuição sob falha de telemetria. **Queda de processo/falha persistente pode
perder a entrega de medição.** Contadores internos failed/dropped registram o
problema enquanto o processo vive; não existe garantia de captura de 100% nem
denominador do tráfego sem permissão. Esses limites precisam constar na leitura
Muse. Não interpretar uma linha ausente como não entregue.

## Histórico e retenção

Não há backfill nem reconstrução de motivo, dobra, exposição ou sessão antigos.
As novas métricas só existem após futura ativação e recebimento efetivo.
Histórico antigo aproveitável permanece nas fontes anteriores, identificado
separadamente, sem ser convertido em recibos novos.

Sessão: HMAC com chave exclusiva sobre a identidade interna da sessão validada e
dia America/Sao_Paulo da primeira admissão. A mesma observação conserva a referência
durante seu limite de 6 horas; novas observações no dia seguinte recebem outra.
Nenhum valor de chave real foi criado.

Proposta para revisão: 30 dias de registros individuais. expires_at limita a leitura;
a exclusão física requer operação manual preparada em lotes de até 500 entregas,
com cascade apenas para suas observações Muse. A função inicia em dry-run,
não existe agendamento. Sem operação aprovada/executada, não prometer exclusão
física automática em 30 dias.

Flags:
- MUSE_VIDEO_MEASUREMENT_ENABLED=false
- MUSE_VIDEO_MEASUREMENT_KEY: vazia, configurar depois no cofre do backend
- NEXT_PUBLIC_MUSE_VIDEO_MEASUREMENT_ENABLED=false
- MUSE_VIDEO_MEASUREMENT_RETENTION_ENABLED=false

Faltam antes de ativar: confirmação de finalidade/base de privacidade, aviso,
retenção, recusa/revogação, plano de operação de exclusão e aceite de cobertura.
Revogar impede novas coletas; a política de tratamento dos registros já coletados
continua decisão de ativação, não foi presumida aqui.

## Revisão

Diff de instrumentação: duas novas tabelas; módulo video-measurement; rota de
admissão; coletor/transportes independentes; hooks apenas depois da emissão ou
commit; testes e documentação. As funções de seleção/ordenação, pesos, fila,
memória, repetição e cálculo de interesse não foram alteradas.

Simulação: arquivo separado, números sintéticos identificados, calculados pelas
funções reais de definição e resumo. Não é evidência de produção ou substituto
do export agregado de 18/12/2026. Esse dia permanece pendente e nunca terá a
instrumentação nova reconstruída.

## Validação local e fechamento das fatias

Fatia A entregue: definições, duas tabelas aditivas, recibos e admissão idempotente.
Migration coordenada e aplicada no PostgreSQL exclusivo. Fatia B entregue: coletor
independente, transporte limitado, visibilidade real e vínculo com a exposição
existente. Fatia C entregue: testes, builds, smoke e simulação para revisão.

Evidências de 28/12/2026:
- Backend check: 1.947 testes, 1.837 aprovados, 110 condicionais ignorados, zero falhas (253 s).
- Nova medição com MUSE_DB_TEST=true: 5 testes aprovados, nenhum ignorado; PostgreSQL e HTTP reais (7 s na repetição final).
- Browser/cliente: 5 testes aprovados, nenhum ignorado, incluindo Chrome real em viewport 390 × 844 (12 s).
- Frontend check, admin check e video check aprovados. Video: 100 aprovados, 16 condicionais ignorados.
- Builds backend e frontend concluídos; compilação webpack do frontend: 2,5 min, mais TypeScript e geração de páginas.
- Componentes do baseline pnpm check executados separadamente: version, container-logging, secrets, encoding, ADRs, tasks, source-safety, env, source-size, cycles e checks das quatro aplicações.
- Backend compilado: health/ready 200; coleta desativada 204; Muse desativado 404 e acesso sem autenticação 401.
- Invariância: mesmas seleções com observador desativado, bem-sucedido ou lançando exceção. Diff de distribuição contém somente 49 linhas aditivas nos dois pontos de observação.

Tempo: as fatias A/B não foram cronometradas separadamente da coordenação e
preparação do clone. O intervalo verificável de criação dos novos módulos até
fechamento das validações foi aproximadamente 15:08–15:37 (29 min), excluindo a
preparação anterior. Os tempos de execução acima são os medidos pelas ferramentas,
não estimativas de esforço humano. Não houve extrapolação do teto de 1–2 dias.

Os testes condicionais ignorados não são apresentados como aprovados. O teste
novo de PostgreSQL e o teste novo de Chrome foram executados explicitamente,
com seus gates de teste, e não ficaram entre os ignorados. Avisos preexistentes
sobre pg, carregamento TS de testes e Sentry não impediram os checks.

## Simulação numérica (somente exemplo)

Todos os vídeos têm 20 s. Não são dados da Lectum nem aceite de produção.

| Grupo | Entregas | Expostas | Com reprodução | Tempo efetivo | Retenção média por observação mensurada | Pulos rápidos/elegíveis | Falhas observadas | WhatsApp vinculado | Sem recebimento |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Vídeo A | 4 | 3 | 2 | 11 s | 27,5% (2 observações) | 1/2 | 0 | 1 | 1 |
| Vídeo B | 2 | 2 | 2 | 23 s | 57,5% (2 observações) | 0/1 | 1 | 0 | 0 |
| Vídeo C | 2 | 1 | 1 | 5 s | 25% (1 observação) | 0/0 → null | 0 | 0 | 1 |
| Psicólogo 1 (A+B) | 6 | 5 | 4 | 34 s | 42,5% (4 observações) | 1/3 | 1 | 1 | 1 |
| Psicólogo 2 (C) | 2 | 1 | 1 | 5 s | 25% (1 observação) | 0/0 → null | 0 | 0 | 1 |

A: inclui uma passagem sem reprodução; B: inclui um vídeo assistido até o fim,
um salvamento e um voto útil, além de outra observação com falha; C: reprodução
sem fechamento confiável. Nenhuma ausência foi classificada como pulo. As duas
últimas linhas agrupam as anteriores; não somar os dois níveis.

O JSON anexo inclui cada entrega e todos os numeradores, denominadores e
coberturas, calculados pelo módulo real. Reprodução desta simulação:
`cd backend; node --import tsx ../work/muse-measurement-simulation.ts <arquivo-json>`.

## Pendências de aceite

Ativação e operação de retenção continuam pendentes. Endpoints de leitura do feed
não foram acrescentados nesta fatia. O resumo interno já consulta registros reais
no banco, mas a publicação de sua projeção para o Muse é a etapa posterior.
A simulação não substitui o export agregado autorizado de 18/12/2026.