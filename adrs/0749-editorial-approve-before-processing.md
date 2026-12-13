# ADR-0749 — Aprovação editorial antes do processamento

Data: 2026-12-13. Status: correção implementada e verificada localmente; instalação e validação no Google pendentes.

## Contexto

A primeira versão exigia que a rotina de cinco minutos preparasse a linha antes de aceitar a aprovação humana. A pessoa podia revisar e marcar Aprovado, mas receber uma solicitação para voltar a Pendente apenas porque a preparação ainda não havia ocorrido. O usuário determinou que a revisão termina ao marcar Aprovado; a espera e as tentativas posteriores pertencem ao sistema.

## Decisão

O gatilho individual de edição, com identidade proprietária e triggerUid válidos, grava primeiro um recibo privado com status processing, instante original de aprovação e hash de B:J e das fórmulas de B:K. Não exige estado ready, preparação anterior nem transição prévia de Pendente: uma célula ainda vazia pode ser aprovada diretamente. A simples leitura de K=Aprovado pelo timer ou uma escrita de API continuam sem produzir recibo humano.

Depois de persistir o recibo, protege B:J, relê os dados, valida os metadados da foto, fixa source_revision antes do download e verifica novamente a linha e a foto antes de liberar a revisão para o servidor. A data de modificação da foto não pode ser posterior ao recibo. O hash do arquivo efetivamente baixado é conferido pelo mesmo mecanismo anterior. A identidade da IA preparadora continua separada da proprietária.

Falhas temporárias após o recibo persistido deixam processing e preservam approved_at. O timer retoma até dez aprovações por passagem, ordenando pela última tentativa para que falhas recorrentes não impeçam o processamento das demais. A operação no Google ainda depende das quotas e da entrega do evento; erros antes de persistir o recibo não podem ser reconstruídos com base apenas no valor da célula. Isso exige diagnóstico operacional, não autorização automática por polling.

Erros de validação recebem uma mensagem objetiva; mudança no conteúdo, versão da foto ou retirada da aprovação bloqueia a revisão anterior. Corrigir dados públicos ou horário requer uma nova revisão humana. Atraso de processamento não muda silenciosamente o horário nem autoriza publicar um item vencido. A proteção da coluna K:M permanece restrita à conta responsável.

## Compatibilidade e rollout

Estados approved emitidos pela versão anterior e o contrato HTTP da ponte continuam válidos. Não mudar a aprovação atual da planilha durante a atualização. Não há nova variável, scope OAuth, migration ou alteração de backend. Substituir Code.gs e atualizar a versão da implantação existente da web app; manter URL, propriedades e gatilhos. Não executar instalarIntegracao novamente.

A versão anterior não retoma recibos processing; em rollback pausar a integração, preservar os estados e reconciliar esses recibos antes de retomar. Nenhum deploy do backend, publicação na Lectum ou mudança de calendário foi autorizado por esta correção.

## Evidência e limites

check.mjs executa os helpers reais de política sem simular serviços Google. Cobre aprovação direta sem preparação, ator inválido, ausência de recibo, retomada sem renovar approved_at, mudança em cada campo B:J, fórmulas, foto alterada, retirada de aprovação, horário inválido e preservação de L:M. Mantém as verificações de sintaxe, HMAC entre runtimes e restrições de URL.

A validação ponta a ponta de evento, proteção, arquivo e timer depende da instalação no projeto Google e continua pendente. A ferramenta de navegador falhou ao iniciar nesta sessão; nenhum código remoto foi alterado. Não apresentar o teste local como confirmação da implantação.

Referências: [eventos do Apps Script](https://developers.google.com/apps-script/guides/triggers/events) e [gatilhos instaláveis](https://developers.google.com/apps-script/guides/triggers/installable).
