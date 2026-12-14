# ADR-0751 - Email unico de avaliacao por publicacao

Data: 2026-12-13
Status: Aceito

## Contexto

As notificacoes internas de avaliacao agrupam por paciente e podem abrir janelas
sucessivas. O email aprovado deve ser unico por publicacao e listar profissionais
que responderam em video durante uma janela de 24 horas.

## Decisao

Usar notification_delivery como outbox persistente: chave primaria deterministica
por paciente/publicacao, trigger video_review_request, createdAt igual ao instante
da primeira resposta. Enfileirar no evento existente, dentro de transacao serializavel.
Nao alterar os lotes internos ou seus pushs. Somente respostas diretas a publicacao
do paciente; comentarios aninhados nao iniciam esta solicitacao de email.

O scheduler existente consulta queued apos 24h, seleciona videos no intervalo
[inicio,fim), deduplica por profissional e revalida preferencia de nova_resposta,
email confirmado, conta ativa, post/comunidade visiveis, silenciamento, plano e
ausencia de avaliacao anterior usando a politica existente. O primeiro video
historico impede abrir uma nova janela em publicacao antiga; nao ha backfill.

O claim atomico queued -> sending ocorre antes de SMTP. Falhas/resultado ambiguo
nao sao reenviados automaticamente: priorizar nao duplicar. Uma queda apos claim
pode deixar sending; investigar antes de qualquer intervencao manual. Nao apagar
registros terminais, pois preservam a unicidade. Falhas anteriores ao claim podem
ser tentadas novamente pelo scheduler. Nenhum conteudo do post entra no email.

Reutilizar transactional.hbs com slot exclusivo de HTML construido internamente,
escapando nomes e URLs. Singular/plural conforme lista final. Selo somente quando
isVerifiedProfessionalEntitlement confirma; PNG derivado do SVG existente enviado
como attachment CID para compatibilidade, nao SVG inline ou base64 remoto.
Titulo por genero do perfil, sem CRP. Link privado individual com view=modal abre
TestimonialComposer e preserva fluxo de login. Avaliacao segue sendo do profissional,
conforme dominio existente, nao uma nova avaliacao por video/post.

## Rollout e rollback

Sem schema novo. Backend/frontend toleram versoes mistas: view=modal e opcional,
frontend antigo abre formulario existente. Flag opcional REVIEW_EMAIL_ENABLED=false
desabilita enfileiramento e entrega. Publicar ambos, inspecionar pendentes e so entao
ativar com autorizacao; NOTIFICATION_DIGESTS_ENABLED deve estar ativo. Rollback por
flag false pausa sem apagar historico. SMTP ou origem publica ausentes impedem envio.
Nenhuma configuracao produtiva ou campanha foi ativada nesta implementacao local.
