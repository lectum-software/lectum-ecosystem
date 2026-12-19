# ADR-0763 - Suprimir emails automaticos derivados de posts editoriais

## Status
Aceita para implementacao local em 2026-12-19.

## Contexto
A fila editorial usa uma conta interna e permite nomes publicos e anonimato. Comparar nome visivel ou email do destinatario deixaria passar avisos para outros participantes e poderia bloquear conversas comuns do mesmo usuario.

## Decisao
Usar a relacao duravel editorial_schedule.post_id como origem de supressao. Consultar antes do aviso de resposta, excluir a relacao na elegibilidade de novos pedidos de avaliacao e revalidar no worker de pedidos antigos. Um pedido queued editorial passa atomicamente para skipped com editorial_post_email_suppressed. Erro na consulta interrompe o envio pelo catch existente; nao existe fallback que permita enviar sem conferir a origem.

O inventario atual de emails automaticos de comunidade contem reply-email e review-email; digests usam push e nao sao alterados. Notificacoes in-app/push e emails de conta/cobranca permanecem fora deste escopo. Uma futura rotina de email derivada de post deve reutilizar a politica de origem.

## Consequencias e validacao
Sem schema ou migracao, sem dependencia nova, sem alterar agendamento/publicacao. Teste real de PostgreSQL cobre posts anonimos/nomeados sem foto, destinatario participante, fila legada, idempotencia e post comum do mesmo autor. Transporte local Nodemailer em memoria verifica mensagens de controle sem SMTP externo.

## Rollout e limites
Publicar apenas backend apos validacao e autorizacao. Emails ja enviados ou em envio nao sao recolhidos. Rollback nao reenvia pedidos skipped. Apps Script e planilha nao precisam mudar.
