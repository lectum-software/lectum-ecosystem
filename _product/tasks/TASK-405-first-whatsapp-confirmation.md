# TASK-405 - Confirmacao no primeiro contato pelo WhatsApp

Status: pendente de auditoria e implementacao. Requisito aprovado em 2026-12-19.

## Requisito

A modal existente deve aparecer no primeiro clique do usuario para contatar um
psicologo pelo WhatsApp, independentemente da origem na Lectum: feed, reels,
respostas do post, perfil ou outros pontos de contato. O primeiro contato e
global para o usuario, nao reiniciado por superficie ou por profissional.

A mensagem esclarece que participar da comunidade e gratuito e que a consulta
com o psicologo e paga. Reutilizar a modal existente; mudancas de layout exigem
previa e aprovacao do usuario.

## Criterios de aceite

- [ ] Auditar todos os pontos de contato e a persistencia atual da confirmacao.
- [ ] Aplicar a modal nos pontos que nao respeitarem a primeira confirmacao.
- [ ] Contar o evento de WhatsApp apenas em "Entendi, continuar para o WhatsApp"
      quando houver modal; abrir, fechar ou cancelar a modal nao gera resultado.
- [ ] Sem modal, contar no botao que encaminha diretamente ao WhatsApp.
- [ ] Preservar profissional, video e superficie de origem durante a confirmacao.
- [ ] Evitar dupla contagem entre clique inicial e confirmacao, incluindo duplo clique.
- [ ] Usar o mesmo evento confirmado nas metricas de conversao e nas futuras filas,
      respeitando a deduplicacao por visitante e profissional.
- [ ] Testar visitante anonimo e autenticado, cancelamento e navegacao entre superficies.

## Limites

Esta anotacao nao confirma falha no comportamento atual. Auditar antes de alterar.
Nao implementado nem publicado neste registro. A continuidade da confirmacao
entre dispositivos e a identificacao anonima precisam ser verificadas antes de
fechar o contrato tecnico. Um encaminhamento ao WhatsApp nao comprova mensagem
enviada nem consulta contratada.
