# TASK-499 - Espera estavel de sessao e cadastro

## Evidencia e escopo

Gravacao fornecida pelo usuario em 2026-12-28: abertura da PWA no iPhone,
Carregando sua sessao, depois Verificando a proxima etapa do cadastro entre
aproximadamente 1,7 e 2,4 segundos, com desaparecimento do menu, antes do feed.
O ramo de cadastro do PrivateTemplate usava PageShell sem navegacao e sem
os mesmos espacamentos. Isso confirma o salto na abertura, nao comprova
a causa de toda repeticao relatada durante navegacao interna.

## Implementacao

- Unificar a espera de sessao e cadastro no shell existente de carregamento.
- Preservar menu e espacamentos mobile/desktop, sem montar conteudo protegido.
- Manter erro com retry, troca obrigatoria de senha e redirecionamentos reais.
- Preservar cache de consulta bem-sucedida nas transicoes, sem persistir
  autorizacao em armazenamento do navegador nem dispensar validacao.
- Referencia visual: gravacao do usuario e shell existente; sem redesenho.

## Aceite

- [x] Testes de cadastro/cache e regressao do shell: 25 aprovados.
- [x] Check e build frontend.
- [x] Navegador local: abertura, menu durante espera e transicoes com cache.

## Evidencias locais

- frontend check e build com exit 0; logs .tmp/registration-shell-{check,build}.log.
- Playwright/Chrome 390x844 e 1440x900, backend e PostgreSQL locais reais.
- Perfil -> Notificacoes -> Perfil: zero novas consultas billing/current e
  zero aparicoes do aviso antigo em ambas as transicoes.
- Capturas .tmp/registration-loading-mobile.png e
  .tmp/registration-loading-desktop.png inspecionadas.
- Resposta real de cadastro atrasada em 2,5 segundos para inspecionar o shell
  durante a consulta, sem substituir a API. Falha de rede induzida manteve
  conteudo protegido bloqueado; tentar novamente com API real restaurou acesso.
- O gateway local bloqueia sockets externos (403); esses erros de isolamento
  nao sao tratados como evidencia de falha do produto publicado.

## Publicacao e rollback

Somente frontend. Sem migration, nova variavel, mudanca de API ou efeito
em indicacoes/pagamentos. Rollback: reverter este ajuste de shell.
Sem push/deploy. A repeticao especifica no iPhone devera ser revalidada
apos publicacao; nao atribuir a cache da PWA sem evidencia.
