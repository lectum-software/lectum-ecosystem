# Rascunho privado do perfil e visibilidade independente

Status: implementado localmente, sem publicacao.

Uma edicao incompleta nao pode passar pela validacao de publicacao nem sobrescrever
campos verificados. O rascunho fica em coluna JSONB opcional, retornada somente pela
API privada do proprio psicologo. O schema limita forma/tamanho e remove chaves
desconhecidas e visibilidade. O frontend hidrata apenas campos conhecidos, nao
substitui CPF/CRP bloqueados por verificacao e nunca confia no rascunho para publicar.
CPF/CRP ainda editaveis podem ser preservados no rascunho privado; os campos reais
nao mudam antes de uma atualizacao validada pelo fluxo existente.

Salvar um rascunho incompleto oculta o perfil atomicamente; os campos publicos
anteriores nao recebem valores invalidos. Uma atualizacao validada limpa o rascunho
na mesma transacao. Ocultar possui acao separada que nao valida os outros campos.
Publicar permanece no endpoint validado existente, com confirmacao explicita.

Compatibilidade: coluna nullable, sem backfill ou alteracao de registros existentes.
Aplicar migration e backend antes do frontend. Clientes antigos mantem contrato.
Rollback: retornar os binarios anteriores, preservando a coluna e os rascunhos.
Nenhuma configuracao nova e nenhum envio de notificacoes.

Formacoes usam propriedades opcionais start_year e ongoing no JSON existente,
sem nova tabela. Payloads antigos continuam aceitos; o periodo estruturado novo
valida anos e ordenacao. A secao permanece opcional.

A previa usa valores locais e componentes existentes, sem contato, conversoes ou
endpoint publico. O aviso social passa a ser nao bloqueante; outros controles de
autenticacao, pagamento e verificacao de identidade permanecem.
