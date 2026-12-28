# TASK-479 - Identidade e medicao da apresentacao

Status: validada localmente; sem ativacao.

## Escopo

Preparar catalogo confiavel e medicao da apresentacao real sem criar post ou
comunidade. Identidade de midia independente da superficie permite memoria
compartilhada entre diretorio, perfil e feed. Reutilizar exposicoes, retencao,
entrada no perfil e origem de contato. Integracao de selecao/DTO/player segue
separada; esta etapa nao insere cards nem habilita coleta publica.

## Criterios

- [x] Perfil publicado, verificacao e entitlement atuais; asset pronto do dono/contexto.
- [x] Identidade versionada sem URL; substituicao invalida exposicao antiga.
- [x] Heartbeat, memoria, visita e origem de WhatsApp usam catalogo revalidado.
- [x] Favorito exige mutacao real; nenhuma acao de post e inventada.
- [x] V1 de posts/respostas permanece compativel; permissao e titularidade preservadas.
- [x] PostgreSQL real, checks, build e smoke locais.

Validacao: 332 testes do modulo em PostgreSQL isolado, check raiz, build backend
e smoke compilado /health, /ready e /ping (0.1.1025) aprovados. O check raiz
preserva os skips preexistentes das suites de integracoes externas; os 332 testes
do modulo passaram sem skips. Sem push/deploy.

Sem migration, dependencia, variavel ou layout novo. Flags permanecem desligadas.
Chave nova e aditiva; backend anterior ignora exposicoes de apresentacao que nao
reconhece. Rollback preserva registros, sem reescrever ledger ou identidades.
