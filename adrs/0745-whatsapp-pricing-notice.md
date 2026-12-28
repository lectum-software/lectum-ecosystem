# ADR-0745 - Aviso de valores no contato WhatsApp

## Status
Aceita em 2026-12-03.

## Contexto
Visitantes confundem publicacao gratuita com acompanhamento gratuito. Previa aprovada.

## Decisao
Gate compartilhado antes do contato profissional, incluindo comentarios, reels, diretorio,
perfil e formulario de contato. Apenas confirmacao positiva libera o fluxo existente.
Recibo versionado em user_backgrounds com ID deterministico por conta, como o recibo
de video verificado. Endpoints autenticados usam req.auth.id e nao recebem identidade externa.
Sem migration. Visitante usa localStorage; contas distintas nao herdam recibos de visitante.
PRICING_NOTICE_DB_TEST e exclusivo da integracao local e fica excluido do template de producao.
API indisponivel nao impede contato apos confirmacao: recibo local por conta, com nova
tentativa de sincronizacao no proximo contato. Armazenamento bloqueado usa memoria da sessao.
Troca de rota/conta cancela continuacoes pendentes. Um unico aviso pode estar pendente.
Icone Paid de Google Material Symbols (Apache-2.0), selecionado pelo usuario.

## Consequencias
Deploy backend antes do frontend; compatibilidade com backend antigo preservada.
Sem disparo de analytics de contato antes do aceite e sem alterar WhatsApp pre-preenchido.
Recibo nao constitui contrato, consentimento de marketing ou aceite de termos.

## Correcao do retorno do WhatsApp (2026-12-03)

A continuacao positiva do gate so e liberada depois do commit de fechamento do
dialog nativo. Isso impede que o portal da transicao escolha o dialog que esta
sendo fechado como host e fique invisivel enquanto bloqueia a pagina.
A transicao usa useModalScrollLock, sem snapshots independentes de overflow.
No retorno por visibilitychange ou pageshow (inclusive bfcache), fecha a transicao.
Sem saida da pagina, preserva o fallback manual. Nao remove locks de outras modais.
Sem alteracao de recibo, API, texto, analytics ou envio de mensagens.

## Auditoria e concorrencia (TASK-405, 2026-12-21)

A exclusao mutua do provider protege o aviso, nao a chamada de disponibilidade
que vem depois dele. O botao compartilhado passa a manter uma unica tentativa
ate o encerramento da transicao; erro permite retry. Respostas de tentativas
fechadas/desmontadas ou de outro profissional nao podem disparar redirecionamento.
Timers sao cancelados ao fechar ou desmontar. O formulario aguarda mutateAsync
com identidade da tentativa e cancela timers de transicao, sem mudar o layout.

Nao ha nova contagem no gate: resultado continua vindo do contato confirmado
real, com permissao de medicao e deduplicacao existente. O recibo e independente
do profissional/superficie; visitantes nao herdam recibos de outra conta.
Intencoes antigas de login contendo somente URL preservam a confirmacao, sem
fabricar um resultado ou inferir profissional pelo telefone.

Chrome real cobre o provider e a concorrencia do botao; PostgreSQL local cobre
recibos, ledger e atribuicao com rotas reais. O transporte controlado no teste
de UI nao substitui esses testes de integracao. Nenhuma mensagem e enviada.
