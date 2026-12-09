# ADR-0746 - Diagnostico de confirmacao sem inferir erro de cadastro

## Status

Aceito em 2026-12-09.

## Contexto

Operacionais classificava todo usuario nao confirmado como erro, sem evidencia
de falha tecnica. Entrega de e-mail e confirmacao sao eventos distintos.

## Decisao

Manter os identificadores registration_error e registration_errors por
compatibilidade, mas exibir E-mail nao confirmado. Usar log__user existente com
acoes prefixadas registration_confirmation. e sem payload pessoal ou segredo.
Registrar envio aceito/falhou, codigo incorreto/expirado, dispositivo ausente e
confirmacao concluida. A auditoria nao pode impedir o fluxo se sua gravacao falhar.

A consulta administrativa carrega somente o evento mais recente por usuario;
os anteriores permanecem no historico privado. registration_confirmation e um
campo opcional e aditivo com reason, label e observed_at. Os fatos permitem busca
pelo resultado usando o filtro textual existente. Interfaces antigas continuam
funcionando; interfaces novas toleram backend anterior.

## Consequencias e limites

Nao ha migration, nova variavel nem backfill inventado. Sem historico significa
motivo desconhecido, nao abandono. Envio aceito nao significa entrega nem leitura.
Erros antes da autenticacao e validacao estrutural das rotas nao sao atribuidos a
usuarios nesta primeira instrumentacao. Dados antigos requerem logs existentes
para investigacao; os motivos novos so serao capturados apos publicacao.

## Validacao

Testes isolados das rotas e classificacao, checks de backend/admin e contrato
compativel. Nao enviar e-mails reais nem alterar contas produtivas durante testes.
