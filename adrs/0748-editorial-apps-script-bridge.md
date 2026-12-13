# ADR-0748 — Ponte privada Apps Script para a fila editorial

Data: 2026-12-13. Status: implementada localmente; implantação e teste Google completo pendentes.

## Contexto

O usuário não administra um projeto Google Cloud e criou um Apps Script standalone privado. A verificação somente leitura foi executada pela pessoa responsável e confirmou acesso à planilha, metadados da pasta e calendário; zero linhas preenchidas. Esse resultado não prova ingestão, aprovação, upload ou publicação.

## Decisão

O Apps Script mantém o acesso Google na conta proprietária; o backend consulta uma web app por POST autenticado com HMAC-SHA256. Uma chave aleatória exclusiva de 32 bytes em hexadecimal fica nas propriedades privadas do script e no ambiente do backend. Não reutilizar OAuth de login, senhas administrativas ou tokens do assistente. Requisição inclui timestamp (janela 60 segundos), nonce e payload; resposta é assinada e vinculada ao nonce. Cache de nonce limita repetições no Google, mas é degradável; operações de retorno são idempotentes. Redirect de ContentService só admite GET na origem script.googleusercontent.com, sem reenviar corpo/segredo. Resposta limitada e timeout de 15 segundos.

Antes de aprovar, uma rotina prepara linhas completas em Pendente, protege B:J contra os demais editores e guarda hash da revisão, versão Drive e hash dos bytes da foto nas propriedades privadas. K:M fica protegida para a proprietária. A aprovação depende do evento individual Pendente → Aprovado, ID do gatilho instalado, identidade humana proprietária, hash preparado e proteção ainda válidos. Valor Aprovado por API não produz aprovação. Ausência de identidade no evento bloqueia e exige revisão; não substituir pela identidade do executor do gatilho. Proprietária deve usar outra identidade para a IA preparadora e não compartilhar o projeto Apps Script.

Mudança nos dados/foto, retirada de aprovação, remoção ou duplicidade bloqueia a importação/publicação. Uma nova aprovação exige Pendente e nova preparação. O ID de origem não muda em tentativas após timeout. A imagem vem da pasta autorizada, com bytes e digest aprovados; servidor verifica assinatura de arquivo, limite 5 MiB e decodificação antes de guardar chave imutável por conteúdo no bucket público existente. Nenhum fetch de URL arbitrária da célula é executado no backend.

O servidor importa até 10 novos itens por execução, reconcilia a cada cinco minutos e consulta a aprovação novamente dentro da transação de publicação. Erro da consulta aborta a transação. Resposta negativa cancela a revisão com auditoria. Conferência remota e commit não formam uma transação distribuída: a revisão é confirmada imediatamente antes do commit, e uma revogação que chega depois desse ponto pode já encontrar um post publicado. Não prometer cancelamento retroativo ou precisão absoluta de segundos.

A migration aditiva acrescenta source_revision nullable. Registros do importador administrativo anterior preservam o comportamento. Importação manual não pode remover a exigência de confirmação de um registro gerenciado pela ponte. Em rollback desabilitar EDITORIAL_PUBLISHING_ENABLED antes de executar versão antiga que desconhece source_revision.

## Calendário e retorno

Rotina Google a cada cinco minutos prepara pendentes e, se habilitada separadamente, sincroniza eventos privados de 15 minutos. Marcadores exatos, busca anual paginada desde dezembro de 2026, ID determinístico para criação, releitura de escritas, bloqueio de duplicidade, sem convidados/conferências/lembretes e sem exclusões. Preserva passado e marca alterações como revisão pendente. O calendário não autoriza publicação. L:M recebe apenas resultado assinado do backend e link publicado confirmado. Falha de retorno é retomável sem republicar.

## Rollout e limites

- EDITORIAL_BRIDGE_ENABLED=false por padrão, URL e segredo opcionais. Ausência impede integração sem impedir boot do produto. EDITORIAL_PUBLISHING_ENABLED permanece false.
- Script privado: LECTUM_ENABLED e LECTUM_CALENDAR_ENABLED só aceitam true explícito. Nenhum gatilho é instalado ao colar o código. A função instalarIntegracao faz a instalação após configuração e autorização.
- Limite inicial de 300 linhas/itens gerenciados e 5.000 linhas de grade; exceder exige evolução, não truncamento silencioso. Preparação e importação limitam novas linhas a 10 por passagem; calendário limita 20 escritas. Quotas e latência Google podem atrasar a execução. Atrasos superiores a 15 minutos bloqueiam para revisão.
- Deploy da web app executa como proprietário e expõe somente o handler HMAC; o código e suas propriedades continuam privados. URL não contém a chave. Tráfego não autenticado é recusado antes de ler a planilha, mas pode consumir quota de invocação.
- Permissões de escrita Sheets são necessárias para proteções e L:M; Drive apenas leitura; calendário somente leitura e eventos próprios; script.scriptapp para gatilhos. Não solicita envio de e-mail, escrita no Drive ou gestão de compartilhamento de calendários.
- Não houve implantação, compartilhamento, gatilho real ou publicação. Teste ponta a ponta Google/servidor/R2 permanece obrigatório antes da ativação produtiva.

## Evidência

Migration aplicada somente no PostgreSQL isolado. Testes dedicados reais da fila verificam ausência de guard, consulta indisponível, revogação, confirmação e idempotência, junto à suíte anterior. Assinaturas adulteradas, resposta de outro nonce, origens maliciosas e foto divergente são rejeitadas. Script tem validação de sintaxe e contrato criptográfico entre runtimes; isso não substitui teste Google real de identidade/proteção/gatilho. Checks/builds serão registrados na task após conclusão.

Referências: https://developers.google.com/apps-script/guides/triggers/events ; https://developers.google.com/apps-script/guides/triggers/installable ; https://developers.google.com/apps-script/guides/content ; https://developers.google.com/apps-script/guides/services/advanced .

## Atualização

A exigência de preparação prévia à aprovação foi substituída pelo [ADR-0749](0749-editorial-approve-before-processing.md). A nova versão registra a decisão humana antes do processamento e retoma falhas temporárias automaticamente.
