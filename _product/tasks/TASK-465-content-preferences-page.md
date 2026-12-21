# TASK-465 - Pagina de escolhas explicitas de conteudo

Status: validada localmente; sem publicacao.

## Escopo

Montar os tres blocos aprovados de preferencias explicitas com dados reais,
edicao e restauracao. Acesso por perfil e menu de conteudo, inclusive visitante.
Reusar fontes, tokens, cabecalho, formulario e componentes da Lectum.
Historico aprendido/limpeza depende de contrato proprio: nao mostrar botao sem
efeito nem afirmar que esta pagina encerra toda a implementacao aprovada.

## Criterios de aceite

- [x] Temas reais e selecao editavel, inclusive vazia, sem redirecionar.
- [x] Restaurar ocultacoes de conta/visitante sem misturar identidades.
- [x] Estados de erro/loading e listas longas sem centenas de consultas iniciais.
- [x] Acessos funcionais pelo perfil e menus.
- [x] Validacao mobile/desktop, fonte real, teclado, checks e build.

Fonte visual: out/content-preferences-preview/index.html aprovado; Builder
indisponivel nesta sessao. Sem migration, dependencia ou env nova.
Backend da TASK-464 deve preceder consumidor. Sem push/deploy.

Validacao: check raiz integral em .tmp/task465-root-check-final.log; build
frontend aprovado em .tmp/task465-frontend-build-final-retry.log com heap local
de 4GB, apos limite padrao esgotado. Chrome 320/390/1280 sem skips, com APIs
controladas no teste de componente; persistencia HTTP real coberta na TASK-464.
Servidor Next compilado em 3179: preferencias anonimas 200, perfil/editar e
descendente nao autorizado 307; browser local sem overflow. APIs externas
bloqueadas nesse smoke de rota; nao e validacao autenticada ponta a ponta.
