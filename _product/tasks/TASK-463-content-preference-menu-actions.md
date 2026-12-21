# TASK-463 - Acoes de preferencia nos menus de conteudo

Status: validada localmente; sem ativacao.

## Escopo

Conectar as duas acoes aprovadas aos menus existentes, inclusive quando o
video nao tem legenda. Reusar persistencia da conta/visitante e permitir
desfazer a escolha. Nao alterar a ordem comercial nem fabricar observacoes.
A pagina completa de preferencias e seu acesso continuam em etapa propria.

## Criterios de aceite

- [x] Ocultar profissional/tema grava antes de confirmar e permite desfazer.
- [x] Erros e mudanca de identidade nao aplicam escolhas a outra conta.
- [x] Post original e respostas usam IDs reais e menus existentes.
- [x] Menu funciona sem legenda, sem ocultar o proprio profissional.
- [x] Chrome mobile/desktop, tipografia, teclado, checks e build validados.

## Evidencias

Chrome real em 320/390/1280 px, CSS compilado e fonte Manrope carregada:
persistencia de visitante, desfazer, erro de API, troca de conta, teclado,
ausencia de legendas e preservacao da permissao de transcricao. Modo escuro
conferido visualmente; texto usa foreground e o teste aguarda a transicao.
As fronteiras de API/identidade sao controladas nesse teste de componente;
persistencia real PostgreSQL/HTTP foi exercitada na TASK-462.

Typecheck, ESLint focalizado, Biome e build frontend aprovados. O check raiz
passou gates gerais e suites frontend ate encontrar uma assercao textual antiga
de legendas. A assercao foi corrigida e os 122 testes de video/contato passaram;
as suites restantes de frontend tambem passaram. Nao se afirma uma execucao
integral verde do check raiz nesta task. Backend/admin/video nao mudaram alem
da versao; o check raiz integral anterior (TASK-462) passou.

Artefatos locais: .tmp/task463-menu-{320,390,1280}.png,
.tmp/task463-menu-dark.png e .tmp/task463-frontend-build.log.

Sem migracao, dependencia ou env nova. Sem push/deploy.
