# Perfil: controles aprovados em 30/12/2026

## Escopo
- Manter a estrutura visual existente; sem indice lateral nem abas de secoes.
- Textos aprovados, checklist dentro do aviso, cabecalho apenas ao subir.
- Preservar controles solicitados no PDF; preservar obrigatoriedade existente.
- Referencia: previa local `out/profile-ux-preview/index.html?v=5` aprovada.
- Builder indisponivel nesta sessao; componentes existentes e previa aprovada sao a referencia.

## Aceite
- [x] Textos, checklist clicavel sem icones a esquerda, seta para baixo e estados vazios.
- [x] Cabecalho e espaco inferior em celular e desktop.
- [x] Rascunho privado aceita dados incompletos; publicar continua validado.
- [x] Ocultar independente do formulario; publicar exige confirmacao.
- [x] Aviso de alteracoes nao salvas e permanencia no editor apos salvar.
- [x] Previa privada sem publicar ou registrar conversoes.
- [x] Confirmacao antes de excluir foto/capa; midia vazia sem lapis.
- [x] Formacao com anos e em andamento, sem tornar a secao obrigatoria.
- [x] Auditar gates de navegacao e Instagram; nao inventar campo ausente.
- [x] Testes, check, build e browser local.

## Operacao
Somente localhost. Sem push/deploy. Migration aditiva `editing_draft` em JSONB;
backend antes do frontend. Reverter codigo nao exige apagar coluna ou dados.

## Evidencias locais
- Frontend check completo e build; testes especificos do formulario: 30 aprovados.
- Backend build e teste de persistencia em banco exclusivo 127.0.0.1:55469/lectum_profile_ux.
- Backend check completo: 1859 aprovados, nenhuma falha e 116 testes condicionais ignorados.
- Build final do frontend, typecheck, 30 testes do formulario e integracao local repetidos apos os ajustes finais.
- Checks de versao, tamanho, seguranca de fontes, encoding, documentacao e ciclos aprovados.
- Playwright/Chrome, 390 e 1280px: checklist, previa, salvar rascunho, sem overflow,
  cabecalho ao subir e confirmacao ao sair por link.
- Arquivos locais de evidencia: `.tmp/profile-ux-*-top.png` e `.tmp/profile-ux-*-result.json`.
- A protecao de voltar/avancar na mesma pagina usa Navigation API quando disponivel;
  fechar/recarregar usa o dialogo nativo. Gesto de voltar do Safari ainda nao validado.
- Regras de CPF/CRP, pagamento e verificacao cadastral nao foram removidas.
