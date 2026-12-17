# ADR-0755 - Foto opcional para autores editoriais com nome

- Status: Aceita
- Data: 2026-12-17
- Task: TASK-392

## Contexto

A Lectum ja apresenta iniciais quando o autor nao tem avatar. A integracao exigia foto para nomes comuns; o mapper tambem exigia avatar editorial, expondo a identidade da conta interna se somente o nome fosse salvo.

## Decisao

Foto vazia e permitida para qualquer nome valido. Apps Script normaliza espacos no campo de foto e gera revisao sem consultar ou baixar arquivo quando vazio. Fotos preenchidas continuam sujeitas a pasta, tipo, tamanho e digest. A ponte exige consistencia entre link vazio e photo nulo para autores com nome. O servidor armazena string vazia na fila legada e null no avatar do post, preservando o nome editorial e anonymous=false. O mapper usa a identidade editorial mesmo sem imagem, para reutilizar as iniciais do frontend. Anonimo/Anônimo continuam nativos e ignoram fotos. Nao ha mudanca visual, migration ou nova dependencia.

## Consequencias e rollout

Backend primeiro; depois atualizar a mesma implantacao Apps Script com o bundle completo. Sem novo gatilho, OAuth ou variavel. Fotos invalidas preenchidas continuam bloqueando a linha: nao sao convertidas silenciosamente em ausencia. Revisao muda ao adicionar/remover foto em post ainda nao publicado; itens publicados continuam imutaveis. Rollback exige pausar ponte/publicacao e reconciliar fila sem foto antes de voltar o backend. Validacao Google em producao permanece separada dos testes locais.
