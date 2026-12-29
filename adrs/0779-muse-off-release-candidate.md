# ADR-0779 — Consolidação e publicação Muse desligado

Status: validado localmente; gate remoto e reversão pendentes; publicação e ativação não executadas.

Consolidar em clone novo a base Muse e o fluxo social aprovado. Preservar schema Muse, que contém adições sociais, e todas as migrations originais. Unir índices TASK/ADR; manter validação de publicação e acrescentar validação social existente. Nenhuma mudança do algoritmo.

Decisão de 29/12/2026: triggers internos de manutenção de catálogo/revisão podem escrever com Muse OFF. Não autoriza clique, sessão, exposição ou histórico. Controle persistido muse_history_coverage desabilitado, independentemente das variáveis.

Publicação futura: runtime RUN_DB_MIGRATIONS=false, executor único separado e somente migrations revisadas contra baseline remoto. Aplicações separadas; evitar builds concorrentes. Reversão de build preserva tabelas aditivas e escolhas sociais, sem down migration. URLs assinadas anteriores podem valer até 30 minutos desde emissão, sem revogação retroativa por flag.

Gates locais precedem inspeção remota somente leitura. Credenciais Muse vazias, flags e rotinas OFF. Ausência de acesso não equivale a confirmação. Backup/restore e artefatos anteriores exigem evidência antes do go/no-go.
