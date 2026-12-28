# TASK-503 — Escolhas de compartilhamento social no Muse

Base Muse 7a2a67dd1. Fonte somente leitura: commit c22cefa4d, refinamento 4a7d938d5,
checkout lectum-release. A migration 20261228210000_profile_social_sharing pertence
ao trabalho de perfil e será reutilizada intacta, sem migration paralela.
Coordenação consultada no chat 01a2bd85-f1ff-7471-8763-26188af954ad: confirmou
migration e quatro campos, sem schema pendente no último estado validado.
Banco dedicado Muse 127.0.0.1:55472/lectum_muse_test; nenhum banco alheio.

Escopo: projetar preferência atual em monitoring e content; perfil sem confirmação
é desconhecido, recusa bloqueia reuso, aceite do perfil não supera restrição do vídeo.
@ apenas se autorizado e colaboração solicitada; não comprova titularidade.
Sem UI, coleta nova, escrita de preferência, envio ao Muse, publicação ou ativação.
A futura integração entre branches deve reconciliar colisões anteriores TASK-502,
ADR-0772 e versões; nenhuma dessas referências do outro chat foi alterada.
ADR-0774.

- [x] Migration original intacta aplicada somente ao banco exclusivo.
- [x] Projeção triestado, data, colaboração e @ nos endpoints autorizados.
- [x] Recusa bloqueia mídia e atualização invalida cursor de conteúdo.
- [x] Testes de autorização, recusa, ausência e mudança de escolha.
- [x] Documentação, OpenAPI, relatório e checks atualizados.

Validação: três testes direcionados passaram (política e integrações reais HTTP/PG),
incluindo pendência, aceite, recusa, aceite posterior sem colaboração, ocultação do @,
bloqueio de transcrição/download, lista e invalidação de cursor após alteração.
Backend build, smoke health/ready 200, Muse desativado 404 e sem credencial 401.
Guards de ADRs, tasks, encoding, tamanho, segurança, ciclos, env e segredos passaram.
Migration original SHA256 B59FDA963AA8B35489C5E950BC5BE3172E65BB18E93C9268202A1D7260BAFFDE.
Aplicada sem reset; implantação futura requer essa migration antes do backend Muse.
Sem UI ou algoritmo alterados; sem push, merge, deploy, token ou ativação.
Backend check final: 1.838 aprovados, 110 condicionais ignorados, zero falhas (1.948 testes; 218 s). Os três testes direcionados de preferência/HTTP/PG rodaram explicitamente, sem skips. Versão local 0.1.1050; bump único.

Reconciliação local em TASK-506: medição Muse movida para TASK-505 e API Muse
para ADR-0776, preservando TASK-502/ADR-0772 da frente social. Versão local
passa a 0.1.1052 no próximo commit; nenhum merge realizado.
