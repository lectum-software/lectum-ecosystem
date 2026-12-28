# TASK-501 - Retorno a listagem de psicologos

## Escopo

Preservar a posicao no fluxo Psicologos -> Inicio -> comunidade -> Psicologos.
Adaptacao sobre homolog 0.1.1047 em checkout isolado; workspace antigo preservado.
A ordem global recebida da API e a medicao/consentimento atuais permanecem intactos.
O snapshot funcional da navegacao e limitado a aba, usuario, URL e 30 minutos.

## Aceite

- [x] Salvar posicao ao navegar pelo menu, sem depender de abrir um perfil.
- [x] Restaurar por ID, incluindo paginas posteriores e indices do loop virtual.
- [x] Carregamento e previa de filtros nao sobrescrevem o snapshot.
- [x] Logout limpa o snapshot e outra conta nao herda a posicao.
- [x] Regressao em React/ReactDOM e Chrome com ambos os modos de scroll.
- [x] Etapas do check frontend e build da versao adaptada, com reexecucoes abaixo.
- [x] Checks backend, admin e video.
- [x] Smoke integrado local com API real isolada.
- [x] Confirmacao atual dos gatilhos dos provedores pelo usuario em 28/12.


## Limites e deploy

Testes de componente usam fixtures controladas; nao substituem smoke integrado.
Quando a ancora deixa de existir ou a URL muda, usa-se a fila atual do servidor.
Nao foi portada a ordenacao comportamental local da versao antiga, para nao
sobrepor a distribuicao global implantada depois dela. Nao ha nova classificacao
de desinteresse nem consumo de oportunidade no frontend.
Sem migration ou variavel nova. Rollback por reversao do commit e novo build.
Publicacao autorizada pelo usuario; promocao por PR e smoke produtivo registrados no relatorio de release.

Check amplo revelou expectativa antiga de feed bloqueado pela escolha opcional de temas.
Teste alinhado ao contrato ja implementado na TASK-497; sem mudanca de produto.

## Evidencias do ensaio

Chrome 390px: posicao 2 preservada por ID no percurso Psicologos -> Inicio ->
comunidade -> Psicologos e em novo retorno. Captura em 1440px confirma o mesmo
profissional; video publico reproduziu. Banco exclusivo lectum_public_rehearsal,
API/Next locais e guardas existentes contra escrita remota. Sem consentimento,
contagens de exposicoes, qualificacoes e resultados nao mudaram.
A amostra local existente nao possuia os campos obrigatorios do diretorio; seis
perfis importados receberam campos locais redigidos e vinculos de catalogo apenas
durante o teste. Backup restaurado ao final. Nao valida cadastro nem cobranca.
O indicador dev do Next foi ocultado no harness por cobrir o botao Inicio; nenhum
elemento do produto foi ocultado. Scripts e logs do ensaio ficam fora do commit.

Build frontend completo: 97 paginas. Build backend local aprovado para o ensaio.
O teste opt-in de gesto rapido excedeu tempo com compilacoes concorrentes;
reexecucao isolada passou com 11 testes. Nenhuma mudanca no gesto ou no teste.

Frontend: temas 71/71, reproducao 47/47 e fluxo 74/74; navegacao/logout 31/31.
Backend: 1825 aprovados, zero falhas, 105 integracoes opt-in nao executadas.

Admin check aprovado. Video check: 100 aprovados, 16 integracoes opt-in nao executadas.
