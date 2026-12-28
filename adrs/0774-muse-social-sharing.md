# ADR-0774 — Preferência social autoritativa na leitura Muse

Status: aceita para implementação local; publicação pendente.
Data: 2026-12-28. Task: TASK-503.

Reutilizar os quatro campos do perfil implementados em c22cefa4d. Booleans false
sem social_sharing_confirmed_at significam não respondido, não recusa explícita.
Expor social_sharing em monitoring e conteúdo público elegível, com instante da
última confirmação e sem supor histórico ou versão de documento não registrados.
Somente compartilhar o @ quando a autorização e a colaboração estão confirmadas.
A decisão de reuso é false se perfil ou vídeo recusam, true se perfil autoriza e
não há recusa do vídeo, null quando perfil não respondeu. Conteúdo com recusa vira
tombstone; o gatilho existente de perfil atualiza catálogo e invalida cursores.
Pendente mantém a seleção interna anterior, sem conceder publicação.
Autorização de redes não representa consentimento para analytics e não ativa coleta.
URLs assinadas antes de retirada podem sobreviver por até 30 minutos.
Migration de perfil preservada; nenhum merge ou escrita no outro checkout.
