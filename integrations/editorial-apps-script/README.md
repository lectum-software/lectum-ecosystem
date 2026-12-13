# Apps Script privado: conexão da planilha Lectum

Estado: versão inicial instalada pelo usuário. A correção de aprovação sem espera está preparada localmente e ainda precisa substituir a versão instalada. Publicação no servidor continua pendente de validação e ativação.

## Arquivos e instalação

Core.gs, Approval.gs, Bridge.gs e Calendar.gs podem ser concatenados nessa ordem em Code.gs. Copiar também appsscript.json. Não compartilhar o projeto com a IA preparadora. Mantê-lo separado da planilha.

Depois de revisão do código:

1. Configurar LECTUM_OWNER_EMAIL nas propriedades do script com o e-mail da conta proprietária da planilha, a mesma que executou o verificador. Criar chave aleatória de 32 bytes (64 caracteres hex) em armazenamento privado. Configurar LECTUM_BRIDGE_SECRET nas propriedades do script e EDITORIAL_BRIDGE_SECRET no ambiente do backend. Nunca colar chave em células, código versionado, logs, URLs ou chat.
2. Configurar LECTUM_ENABLED=true no script apenas para instalação/teste. LECTUM_CALENDAR_ENABLED continua false até validar eventos. Definir EDITORIAL_BRIDGE_ENABLED=false e EDITORIAL_PUBLISHING_ENABLED=false no servidor até a liberação da respectiva etapa.
3. Executar instalarIntegracao com a conta proprietária. Revisar o consentimento: Sheets com escrita para proteções e retorno, Drive leitura para a foto, Calendar leitura/eventos próprios e gatilhos. Nenhuma publicação acontece nessa função. Não conceder à IA preparadora a identidade proprietária.
4. Criar implantação Web app que execute como o proprietário e permita chamada sem login Google, autenticada pelo protocolo HMAC do próprio handler. Não compartilhar o projeto fonte. Configurar a URL /exec retornada em EDITORIAL_BRIDGE_URL. Uma URL /dev não é aceita. Atualizações de código exigem atualizar a versão implantada.
5. Implantar a versão de backend revisada seguindo o fluxo do repositório. A ponte deve ser testada primeiro com publicação desativada. Os conectores do Codex não instalam automaticamente este script nem fornecem credenciais ao servidor.

## Uso da planilha

A IA preenche B:J. Depois de revisar conteúdo, foto e agendamento, o responsável marca a célula K como Aprovado uma única vez. Pode aprovar diretamente uma célula vazia ou Pendente, sem esperar preparação. O sistema registra a aprovação, protege a revisão e processa a foto e o agendamento. Colar intervalos múltiplos ou preencher por API não substitui o evento humano individual.

L mostra Aprovado: processando agendamento e depois Aprovado: aguardando confirmação do servidor. Falhas temporárias após o registro ficam como processamento pendente e são retomadas automaticamente, preservando a aprovação. Datas vencidas ou campos inválidos recebem um motivo específico; não há publicação automática em horário diferente.

Para editar uma linha aprovada, o responsável seleciona Pendente, liberando B:J para revisão. Depois da alteração, aprova a nova versão sem espera prévia. Dados ou arquivo de foto alterados após aprovação invalidam a revisão anterior. Se a aprovação nova ocorrer antes de o servidor confirmar o cancelamento anterior, é necessária nova transição Pendente → Aprovado posterior ao cancelamento.

Recomendado manter imagens aprovadas sem edição. Link aceito: arquivo direto do Google Drive dentro da pasta de fotos, não pasta, atalho ou caminho local. Comunidade deve corresponder exatamente ao nome ou slug de uma comunidade ativa; ambiguidade bloqueia. Data dd/MM/yyyy ou yyyy-MM-dd; horário HH:mm ou HH:mm:00; fuso America/Sao_Paulo. Fórmulas em B:K não são aceitas.

## Validação real ainda pendente

- Autorizar o script completo e conferir o escopo efetivamente concedido; o teste anterior verificou somente leitura.
- Conferir gatilho humano e identidade e.user na conta usada. Se Google omitir a identidade, não habilitar e não remover a conferência para contornar.
- Preencher uma linha de teste autorizada, aprovar individualmente sem preparação prévia e confirmar a mesma revisão no banco sem publicar.
- Editar conteúdo/foto, retirar aprovação, remover linha e duplicar ID: provar que nenhuma revisão inválida publica.
- Simular indisponibilidade do Google: fila permanece sem publicar. Recuperação fora da janela exige revisão.
- Confirmar imagem no armazenamento isolado, agendamento, publicação única, L:M e calendário. Não usar dependências produtivas no teste local.
- Habilitar produção somente após validação e autorização de publicação. Rollback: desligar ambas as flags do backend antes de voltar a uma versão anterior. Para pausar Google, LECTUM_ENABLED=false; preservar estados privados.

O arquivo check.mjs verifica as regras de aprovação, sintaxe e contrato criptográfico local, sem simular acesso real a serviços Google. Os testes de banco e imagem do backend são separados. Quotas Google, qualidade da rede e o limite inicial de volume precisam ser observados no teste.

Limites iniciais: 300 linhas com conteúdo, grade de até 5.000 linhas, 10 retomadas/importações por passagem e 20 alterações de calendário. Datas que exigem mais de dez janelas anuais de busca abortam a sincronização de calendário para revisão, sem varredura ilimitada. Uma linha inválida ou falha Google pode interromper a passagem do servidor, que permanece sem publicar até a correção.
