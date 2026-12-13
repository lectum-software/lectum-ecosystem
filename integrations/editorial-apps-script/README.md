# Apps Script privado: conexão da planilha Lectum

Estado: código local preparado. O projeto Google contém apenas o verificador de leitura executado pelo usuário; esta ponte não foi instalada nele. Não habilitar publicação antes do teste real completo.

## Arquivos e instalação

Core.gs, Approval.gs, Bridge.gs e Calendar.gs podem ser concatenados nessa ordem em Code.gs. Copiar também appsscript.json. Não compartilhar o projeto com a IA preparadora. Mantê-lo separado da planilha.

Depois de revisão do código:

1. Configurar LECTUM_OWNER_EMAIL nas propriedades do script com o e-mail da conta proprietária da planilha, a mesma que executou o verificador. Criar chave aleatória de 32 bytes (64 caracteres hex) em armazenamento privado. Configurar LECTUM_BRIDGE_SECRET nas propriedades do script e EDITORIAL_BRIDGE_SECRET no ambiente do backend. Nunca colar chave em células, código versionado, logs, URLs ou chat.
2. Configurar LECTUM_ENABLED=true no script apenas para instalação/teste. LECTUM_CALENDAR_ENABLED continua false até validar eventos. Definir EDITORIAL_BRIDGE_ENABLED=false e EDITORIAL_PUBLISHING_ENABLED=false no servidor até a liberação da respectiva etapa.
3. Executar instalarIntegracao com a conta proprietária. Revisar o consentimento: Sheets com escrita para proteções e retorno, Drive leitura para a foto, Calendar leitura/eventos próprios e gatilhos. Nenhuma publicação acontece nessa função. Não conceder à IA preparadora a identidade proprietária.
4. Criar implantação Web app que execute como o proprietário e permita chamada sem login Google, autenticada pelo protocolo HMAC do próprio handler. Não compartilhar o projeto fonte. Configurar a URL /exec retornada em EDITORIAL_BRIDGE_URL. Uma URL /dev não é aceita. Atualizações de código exigem atualizar a versão implantada.
5. Implantar a versão de backend revisada seguindo o fluxo do repositório. A ponte deve ser testada primeiro com publicação desativada. Os conectores do Codex não instalam automaticamente este script nem fornecem credenciais ao servidor.

## Uso da planilha

A IA preenche B:J e deixa K=Pendente. A rotina prepara a revisão e exibe Pronto para sua aprovação em L. Nesse ponto B:J está protegido contra outros editores, vinculando a revisão exibida ao próximo ato de aprovação. O responsável confere a foto e os dados e muda apenas a célula K para Aprovado. Colar intervalos múltiplos ou preencher por API não substitui esse ato.

Para editar uma linha preparada/aprovada, o responsável seleciona Pendente novamente em K, liberando B:J para revisão. A rotina preparará uma nova versão. Dados ou arquivo de foto alterados após aprovação invalidam a revisão. Se a aprovação nova ocorrer antes de o servidor confirmar o cancelamento anterior, é necessária nova transição Pendente → Aprovado posterior ao cancelamento.

Recomendado manter imagens aprovadas sem edição. Link aceito: arquivo direto do Google Drive dentro da pasta de fotos, não pasta, atalho ou caminho local. Comunidade deve corresponder exatamente ao nome ou slug de uma comunidade ativa; ambiguidade bloqueia. Data dd/MM/yyyy ou yyyy-MM-dd; horário HH:mm ou HH:mm:00; fuso America/Sao_Paulo. Fórmulas em B:K não são aceitas.

## Validação real ainda pendente

- Autorizar o script completo e conferir o escopo efetivamente concedido; o teste anterior verificou somente leitura.
- Conferir gatilho humano e identidade e.user na conta usada. Se Google omitir a identidade, não habilitar e não remover a conferência para contornar.
- Preparar uma linha de teste autorizada, aprovar individualmente e confirmar a mesma revisão no banco sem publicar.
- Editar conteúdo/foto, retirar aprovação, remover linha e duplicar ID: provar que nenhuma revisão inválida publica.
- Simular indisponibilidade do Google: fila permanece sem publicar. Recuperação fora da janela exige revisão.
- Confirmar imagem no armazenamento isolado, agendamento, publicação única, L:M e calendário. Não usar dependências produtivas no teste local.
- Habilitar produção somente após validação e autorização de publicação. Rollback: desligar ambas as flags do backend antes de voltar a uma versão anterior. Para pausar Google, LECTUM_ENABLED=false; preservar estados privados.

O arquivo check.mjs verifica sintaxe e contrato criptográfico local, sem simular acesso real a serviços Google. Os testes de banco e imagem do backend são separados. Quotas Google, qualidade da rede e o limite inicial de volume precisam ser observados no teste.

Limites iniciais: 300 linhas com conteúdo, grade de até 5.000 linhas, 10 preparações/importações por passagem e 20 alterações de calendário. Datas que exigem mais de dez janelas anuais de busca abortam a sincronização de calendário para revisão, sem varredura ilimitada. Uma linha inválida ou falha Google pode interromper a passagem do servidor, que permanece sem publicar até a correção.
