# Ajustes do editor e da previa do perfil

Pedido do usuario em 30/12/2026, apos conferir a versao 0.1.1058 no celular.
Implementar os onze ajustes sem alterar os requisitos para publicar.

## Aceite
- [x] Informar motivo somente na desativacao; editar preferencias existentes continua disponivel.
- [x] Distinguir pausa voluntaria e bloqueio por informacoes obrigatorias.
- [x] Teste do WhatsApp somente com icone e nome acessivel.
- [x] Remover Salvo e espaco inferior excedente.
- [x] Remover aviso global de perfil pendente.
- [x] Em andamento ao lado do ano de conclusao; retirar ano de inicio do editor.
- [x] Previa e perfil proprio pendente reutilizam a tela publica com faixa vermelha fixa quando ocultos.
- [x] Data de retorno com entrada DD/MM/AAAA; nova pausa inicia com reativacao automatica.
- [x] Validar regressao, acesso privado, navegador mobile/desktop e builds.

## Limites
Dados antigos de ano de inicio sao preservados. Nao ha migration nova.
Previa privada nao publica, nao gera contato nem conta exposicao/conversao.
Consultas de perfil oculto, publicacoes e depoimentos sao liberadas apenas ao proprio dono autenticado.
Nenhum ajuste deste lote foi publicado ainda.

## Evidencias
- Versao local 0.1.1059; bump unico nos cinco manifests.
- Gates da raiz e check completo do frontend aprovados.
- Backend: typecheck e 1980 testes, 1863 aprovados e 117 condicionais ignorados.
- Integracao opt-in em PostgreSQL exclusivo: seis testes aprovados, incluindo dono/visitante do perfil oculto.
- Checks de admin e video aprovados; builds de backend e frontend aprovados.
- Um subteste de autenticacao atingiu timeout durante build paralelo. Repeticao isolada e suite sequencial aprovadas, sem alterar limites.
- Playwright em 390px e 1280px: pendencias, ano/checkbox, previa com componentes publicos, rota do proprio perfil oculto, faixa fixa, rodape, data, opcao automatica e salvar/editar.
- Sem overflow ou erro de pagina; consultas externas bloqueadas no navegador de teste.
- Capturas locais em .tmp/profile-refinements-*.png.
- Cache HTTP das consultas privadas permanece private, no-store.
