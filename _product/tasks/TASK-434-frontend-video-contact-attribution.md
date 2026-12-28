# TASK-434 - Conexao frontend da origem de contatos por video

Status: validada localmente; desativada no servidor.
Data: 2026-12-20.

## Escopo
Conectar links de perfil e CTA de contato dos componentes compartilhados de
posts/respostas/reels ao contrato TASK-433. Sem alterar layout, score ou fila.
Contato no perfil solicita resolucao da ultima origem valida no servidor.
Nenhum ID de entrega e inventado para superficies ainda sem entrega.

## Criterios
- [x] Links enviam somente entrada explicita com entrega existente e permissao.
- [x] Navegacao nao aguarda medicao; contato pode aguardar envio pendente limitado.
- [x] Apenas confirmacao de WhatsApp envia origem; recusa/troca de identidade a invalida.
- [x] Contato direto nao usa origem de outro video nem fabrica origem em perfil.
- [x] Testes focais, check e build frontend; documentacao de limites.

## Validacao
- Seis testes do transporte: permissao/identidade, confirmacao, ambiguidades,
  janela de envio, erro e timeout. Incluidos no check frontend.
- Nove testes PostgreSQL/HTTP sem skips, incluindo transporte real do frontend
  contra as rotas reais: entrada e clique imediato preservam o video de origem.
  Fixtures isoladas no banco local 55461, removidas ao terminar.
- Check integral e build frontend aprovados; sem alteracao visual.
- Check backend aprovado: 1774 testes passaram, 82 skips, nenhuma falha.
- Smoke com next start local: /version respondeu HTTP 200 com 0.1.975.
- Versao local 0.1.975. Nenhuma nova migration nesta task.
- Revalidar scripts em Node >=24.22.1 antes de publicar: pnpm local ainda
  reporta Node 24.16.0 em scripts do backend.

## Publicacao e limites
Sem push/deploy/ativacao. Backend TASK-433 e migration primeiro; frontend
posterior. Servidor antigo/desativado pode ignorar medicao sem bloquear navegacao.
Sem novo armazenamento persistente, dependencias ou permissao.
Fallback: contato sem atribuicao. Rollback de codigo frontend.
Integracao adaptativa e consolidacao de dados permanecem fora desta task.
onNavigate cobre navegacao interna; nova aba via menu/modificadores nao
registra nova entrada. Respostas no detalhe sem entrega emitida e videos de
apresentacao/diretorio ainda nao possuem esta atribuicao. Nenhuma medicao
e ativada em producao por esta alteracao.
