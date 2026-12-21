# TASK-405 - Confirmacao no primeiro contato pelo WhatsApp

Status: validada localmente em 2026-12-21; sem push/deploy.

## Requisito

A modal existente deve aparecer no primeiro clique do usuario para contatar um
psicologo pelo WhatsApp, independentemente da origem na Lectum: feed, reels,
respostas do post, perfil ou outros pontos de contato. O primeiro contato e
global para o usuario, nao reiniciado por superficie ou por profissional.

A mensagem esclarece que participar da comunidade e gratuito e que a consulta
com o psicologo e paga. Reutilizar a modal existente; mudancas de layout exigem
previa e aprovacao do usuario.

## Criterios de aceite

- [x] Auditar todos os pontos de contato e a persistencia atual da confirmacao.
- [x] Aplicar a modal nos pontos que nao respeitarem a primeira confirmacao.
- [x] Contar o evento de WhatsApp apenas em "Entendi, continuar para o WhatsApp"
      quando houver modal; abrir, fechar ou cancelar a modal nao gera resultado.
- [x] Sem modal, contar no botao que encaminha diretamente ao WhatsApp.
- [x] Preservar profissional, video e superficie de origem durante a confirmacao.
- [x] Evitar dupla contagem entre clique inicial e confirmacao, incluindo duplo clique.
- [x] Usar o mesmo evento confirmado nas metricas de conversao e nas futuras filas,
      respeitando a deduplicacao por visitante e profissional.
- [x] Testar visitante anonimo e autenticado, cancelamento e navegacao entre superficies.

## Limites

Um encaminhamento ao WhatsApp nao comprova mensagem enviada nem consulta contratada.
O recibo autenticado acompanha a conta; o anonimo acompanha apenas o navegador
ou a memoria da sessao quando o armazenamento esta bloqueado. Limpar esses dados
pode fazer o aviso reaparecer. Aceitar o aviso nao concede permissao de medicao.

## Auditoria complementar

A modal compartilhada da ADR-0745 ja atende os componentes de diretorio, perfil,
feed, post, respostas e reels. Contato e contabilizado depois da confirmacao e
da verificacao real de disponibilidade. Recibos de conta e visitante sao separados.
O botao compartilhado agora protege a tentativa inteira contra cliques concorrentes
e respostas tardias. Fechar a transicao invalida a tentativa e os timers; trocar
profissional ou desmontar o componente invalida respostas pendentes. O formulario
tambem aguarda a confirmacao e a mutacao, invalidando respostas apos troca de conta,
profissional ou desmontagem e cancelando timers no fechamento. Sem mudanca de layout.

Entradas auditadas: diretorio (cards/reels/listas), perfil (cabecalho/video/CTA),
posts originais, respostas, reels de comunidades, favoritos e mentores. Todos
usam o botao compartilhado; links de suporte nao sao contatos profissionais.
O consumidor de intencao antiga de login continua exigindo aviso, mas nao inventa
atribuicao ou resultado: esse formato legado contem apenas URL, sem profissional.
O fluxo atual nao cria novas intencoes desse formato.

## Evidencias locais

- Chrome real: tres testes passaram sem skips, incluindo provider/modal em
  320/390/1440px e botao real com transporte controlado. Cancelamento, concorrencia,
  erro/retry, resposta tardia, troca de profissional e origem de exposicao cobertos.
  O teste bloqueia navegacao externa e nao envia mensagens.
- PostgreSQL isolado e rotas reais: 12 testes sem skips para recibo idempotente
  por conta, resultado confirmado/deduplicado e atribuicao direta ou via perfil.
  Fixtures removidas; nenhum dado de producao utilizado.
- Check raiz aprovado (.tmp/task405-check.log), mantendo skips opcionais existentes.
  Essa execucao usou Node 24.16.0 e emitiu aviso de engine; build final e lint dos
  arquivos alterados passaram com Node 24.22.3, compativel com o minimo do projeto.
- Build frontend aprovado (.tmp/task405-frontend-build.log); nenhum layout alterado.
- Versao 0.1.995 sincronizada nos cinco manifests. Sem flags novas, migration,
  push, deploy ou mudanca de permissao de privacidade.
