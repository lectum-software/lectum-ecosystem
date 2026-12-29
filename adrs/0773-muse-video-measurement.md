# ADR-0773 — Medição independente por entrega de vídeo

- Status: aceita para implementação local; ativação pendente
- Data: 2026-12-28
- Task: TASK-505

## Contexto
Exposições existentes têm duração efetiva e retenção, mas a emissão de um ID não
comprova aparição na tela. Estados do feed substituem membros e não conservam a
associação histórica de motivo/dobra/exposição. Não atribuir campos retroativamente.

## Decisão
Criar ledger Muse com FK para a exposição existente e snapshots por observação
do player, sem armazenar conta, visitante, IP, UA ou texto. Sessão diária
pseudonimizada com chave exclusiva. Metadados de seleção vêm somente do servidor.
Novas tabelas não são lidas por seleção, memória de interesse ou fila.

Ledger do feed adaptativo só é registrado depois do commit bem-sucedido do estado.
Falha de telemetria não muda o resultado nem aguarda a reprodução. Fila de escrita
em memória limitada, sem promessa de entrega sob queda do processo; perda é lacuna,
nunca zero. Recebimento pelo navegador é evidência separada.

Snapshots completos monotônicos, identidade por observação e revisão, limite de
tamanho e tempo, relógio monotônico relativo e horário de recebimento no servidor.
Ações de produto continuam nas fontes existentes, vinculadas por exposure_id;
sem cópia de dados de paciente ou soma com analytics legado.

Coleta exige MUSE_VIDEO_MEASUREMENT_ENABLED, chave configurada, gates existentes e
permissão existente; frontend exige NEXT_PUBLIC_MUSE_VIDEO_MEASUREMENT_ENABLED.
Tudo desligado por padrão. Retenção proposta de 30 dias, gate de ativação dependente
de confirmação do usuário. Nenhuma rotina automática adicionada.

## Consequências e rollout
Migration somente aditiva; fontes existentes e seu histórico intocados.
Backend compatível com frontend antigo e frontend ignora API desligada.
Ativação futura: migration, chave no cofre, decisão de privacidade/retenção,
backend e por último frontend. Rollback desliga gates e conserva schema.
Nenhum token/chave real gerado. Simulações são somente exemplos de revisão.
