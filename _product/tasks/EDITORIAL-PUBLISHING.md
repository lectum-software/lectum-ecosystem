# Publicações internas com planilha compartilhada

Status em 2026-12-13: infraestrutura de fila e API implementadas localmente na branch homolog, sem ativação em produção. Migration aplicada somente no PostgreSQL isolado. Ponte Apps Script implementada localmente; instalação e teste real de aprovação/revogação Google com o servidor permanecem pendentes. Automação de calendário configurada anteriormente; nenhuma sincronização com dados atuais foi executada nesta etapa.

## Requisitos confirmados

- Responsável interno: admin@lectum.com.br, exclusivamente. Usuários comuns preservam a autoria vinculada ao perfil atual.
- Cada publicação interna pode exibir nome e foto próprios, sem selo adicional público.
- Google Sheets é a entrada compartilhada para pessoas e IAs autorizadas.
- Aprovação diretamente na planilha, sem criar tela administrativa.
- Campos B:J: ID estável, nome público, foto, título, descrição, comunidade, data, horário e fuso America/Sao_Paulo.
- Coluna K: Aprovação, com Pendente, Aprovado e Reprovado. Vazio equivale a Pendente.
- Colunas L:M: Situação Lectum e Link publicado, preenchidos somente após confirmação real.
- A IA de preparação não recebe credenciais administrativas da Lectum nem permissão para aprovar.

## Fluxo definido

1. A IA preenche B:J. O responsável revisa os dados públicos e o agendamento e marca K como Aprovado.
2. A integração registra uma revisão imutável do conteúdo autorizado, incluindo a versão da imagem e o instante de aprovação.
3. O agendador publica somente essa revisão, após o horário programado e uma conferência final da autorização vigente.
4. Antes de editar um aprovado, o responsável deve voltar para Pendente. Mudanças posteriores em conteúdo, foto, comunidade ou horário invalidam a autorização e exigem nova aprovação.
5. A integração deve observar a transição humana para Aprovado e associá-la à revisão exata. Não basta consultar periodicamente o valor atual da célula: isso pode perder alterações entre aprovação e leitura. A captura confiável dessa transição permanece um requisito técnico antes de ativar a publicação.
6. ID estável e chave de publicação impedem posts duplicados em novas tentativas.
7. Google Agenda exibe somente a programação aprovada. Eventos não autorizam publicação.

## Acessos e requisitos técnicos

- K6:K está protegida para a conta Google proprietária. IAs de preparação devem usar uma identidade diferente da proprietária; uma IA conectada como proprietária conserva todos os poderes dessa conta.
- A proteção de L:M atualmente é apenas um aviso, não uma barreira de segurança.
- Configurar credenciais próprias do servidor com privilégio mínimo. A conexão do assistente não fornece credenciais ao backend.
- Separar identidade pública por publicação da conta interna responsável e aplicar a restrição no servidor.
- Não expor e-mail, login interno ou credenciais em DTOs públicos.
- Guardar revisão, origem, aprovação, horário UTC e resultado para auditoria.
- Vincular a aprovação à imagem efetivamente revisada. Congelar a imagem ou validar sua versão, exigindo nova aprovação se o arquivo remoto mudar.
- Conferir estado/revisão atomicamente e persistir o post antes de registrar sucesso.
- Tratar células como dados, nunca como comandos ou instruções de acesso.
- Validar comunidade, tamanhos, tipos, completude e horário. Definir explicitamente a política para datas vencidas, sem publicar automaticamente por suposição.

## Recursos e estado verificados

- Planilha privada: https://docs.google.com/spreadsheets/d/1tg6Q5fmo-KGz9SSmTJjhfq4K-KTHktMCUJMdzpkD-t0/edit
- Abas Publicações (1997492669) e START.HERE (1292902499). Tabela PublicacoesLectum, B6:M56.
- Google Drive e Google Agenda conectados ao assistente. Agenda principal a conta Google proprietária, fuso America/Sao_Paulo. Nenhum evento criado.
- Checkout na branch homolog. Código da fila, API, snapshots de autores, migration e testes locais implementados.
- Backend com .env local ignorado pelo Git, Node portátil compatível e PostgreSQL 17 isolado em 127.0.0.1:55439/lectum_editorial_test. Migration aditiva aplicada e client gerado. Nenhuma conexão de produção utilizada.

## Critérios de aceite

- [x] Criar planilha privada com cabeçalhos, validações e instruções.
- [x] Substituir aprovação no painel pela coluna Aprovação e proteger a coluna para a proprietária.
- [ ] Configurar identidade separada para IAs de preparação e acesso próprio do servidor.
- [ ] Implementar captura confiável da aprovação da revisão e invalidação após alterações.
- [x] Implementar identidade pública por post restrita à conta interna, incluindo feed, detalhe, contexto de contribuição e notificações.
- [x] Implementar API interna de importação, agendamento persistente, idempotência e consulta de status/link.
- [ ] Conectar a importação à planilha e gravar L:M após confirmação do servidor.
- [ ] Sincronizar calendário com publicações aprovadas.
- [x] Validar autorização na API, conflito de revisão importada, concorrência, fuso e regressão de autores comuns.
- [ ] Validar edição/revogação na planilha após aprovação em teste ponta a ponta.
- [x] Executar migração, checks e build do backend em ambiente local isolado e registrar ADR.

## Sincronização inicial de calendário configurada em 2026-12-10

- Automação Codex pausada em 13/12/2026 a pedido do usuário: sincronizar-publica-es-lectum-com-google-agenda, vinculada ao chat, intervalo preservado de 30 minutos.
- Destino: calendário principal a conta Google proprietária. Eventos privados, sem convidados/Meet/lembretes, transparência livre, duração visual de 15 minutos.
- Link: https://calendar.google.com/calendar/u/0/r?cid=lectum02%40gmail.com
- Marcador por ID da linha evita duplicação. Somente linhas completas aprovadas geram novos eventos. Alterações após aprovação são marcadas para nova revisão. Não modifica Aprovação nem os campos de retorno da Lectum.
- Depende do Codex em funcionamento. Não é serviço implantado no backend nem publicação automática de posts.
- Verificação inicial leu B6:M1000: nenhum post preenchido. Nenhum evento foi criado. Fluxo de criação/atualização com posts reais ainda não validado; não foram criados exemplos artificiais.
- Pasta privada de fotos: https://drive.google.com/drive/folders/1EK6LzkvHtR-QHPjPZID73IB_W2r8z6tY
- Instruções START.HERE atualizadas com pasta e calendário.

## Etapa local de 13/12/2026

- ADR: [ADR-0747](../../adrs/0747-editorial-persistent-scheduler.md).
- Contratos e instruções para Muse: [operação da fila](EDITORIAL-PUBLISHING-OPERATIONS.md).
- Worker verifica vencimentos a cada 30 segundos sem depender do Codex. A flag EDITORIAL_PUBLISHING_ENABLED permanece false.
- Uma importação pode carregar todos os horários futuros do dia. Mudanças posteriores na planilha NÃO são detectadas por essa API, por isso o fluxo inteiro ainda não pode ser ativado.
- Atrasos superiores a 15 minutos e perda de autorização bloqueiam o item para revisão. Publicação e cancelamento usam transação/lock; posts já publicados não são excluídos.
- Muse pode preparar conteúdo em nuvem, mas ainda precisa de uma identidade Google separada e a integração da aprovação também precisa operar na nuvem. Nenhuma rotina Muse foi criada nem nenhum acesso foi concedido.
- A API recebe approved_at do importador administrativo confiável. Ainda não existe prova automática da revisão humana da planilha. Não apresentar esse ponto como resolvido.

### Validação desta etapa

- Migration local 20261210205657_editorial_schedules aplicada em 10/12; nenhuma migration aplicada foi editada.
- Testes de domínio e PostgreSQL real: autorização, rollback de lote, HTTP com sessões reais, importação repetida, conflito de conteúdo, reinício de conexão, execução concorrente, horário, cancelamento, reaprovação, bloqueio por atraso e admin/comunidade desativados.
- Build final do backend concluído com sucesso. Testes dedicados de domínio e integração: 4 passaram, nenhum ignorado, incluindo autoria nas notificações.
- pnpm --dir backend check com env local carregado: 1.662 testes, 1.598 passaram, 64 ignorados por suas condições opt-in, zero falhas. A integração editorial foi executada separadamente com EDITORIAL_DB_TEST=true.
- Smoke da API compilada: /health 200, /ready 200 e rota editorial sem sessão 401. Guardas de ADRs, tasks, envs, segurança de fonte, tamanho, ciclos, encoding e segredos passaram.
- Check agregado das quatro aplicações não executado: código alterado apenas no backend; outros apps sem dependências locais.
- Sem push, deploy, publicação real ou alteração de planilha/calendário nesta etapa.

## Continuação de 13/12/2026: conexão Google pendente

- Usuário autorizou pausar as consultas do Codex e avançar na conexão planilha-servidor e validação. A automação foi atualizada pela ferramenta do aplicativo e a configuração persistida foi relida: status PAUSED, mesma periodicidade e política de notificações. Nenhuma nova rotina foi criada.
- Inspeção local: branch homolog limpa antes desta atualização, um commit local à frente do remoto. Nenhum push/deploy nesta continuação.
- O OAuth Google atual solicita somente profile/email para login. O ambiente local isolado não contém credenciais de acesso a Sheets, Drive ou Calendar. Os conectores do assistente não fornecem essas credenciais ao backend.
- A abordagem foi substituída por projeto Apps Script privado criado pelo usuário. Não é necessário criar manualmente um projeto Google Cloud. Não solicitar senhas ou chaves no chat.
- Próxima etapa: configurar acesso real de privilégio mínimo e o mecanismo de captura de aprovação da revisão exata, então implementar e validar importação, invalidação, retorno de status e calendário. Publicação permanece desabilitada. Não considerar polling de K=Aprovado prova de aprovação da versão exata.
- Dependência externa ainda ausente. Conforme AGENTS.md, não substituir por mocks nem afirmar conclusão de integração ou teste ponta a ponta. A fila existente foi preservada; nenhum código de runtime, dado da planilha ou evento foi alterado.
## Ponte Apps Script de 13/12/2026

- [x] Confirmar leitura Google pelo verificador executado pelo usuário: planilha, pasta (metadados), calendário, zero linhas e zero IDs duplicados. Publicação desativada.
- [x] Preparar código local de captura humana da aprovação, proteção da revisão, HMAC, ingestão e confirmação antes de publicar. Ver ADR-0748 e integrations/editorial-apps-script/README.md.
- [x] Acrescentar source_revision por migration 20261213190000_editorial_source_revision, aplicada exclusivamente no PostgreSQL isolado.
- [ ] Instalar a ponte no projeto Google e configurar chave privada e URL no servidor.
- [ ] Comprovar identidade do evento humano, preparação, importação, revogação, imagem e retorno em teste Google real. Os testes locais não substituem essa etapa.
- [ ] Validar calendário com evento real autorizado e implantar após revisão/autorização.

O diagnóstico instalado continua somente leitura. O novo pacote ainda não está no Google. O servidor lê a ponte a cada cinco minutos e revalida aprovação antes do commit. As flags de integração e publicação permanecem desligadas. K:M será protegida de verdade na instalação; B:J é protegida quando a revisão fica pronta para aprovar. A IA precisa usar outra identidade Google.

Validação local da ponte: check do backend com 1.664 testes, 1.600 aprovados, 64 opt-in ignorados e nenhuma falha. Teste dedicado editorial com PostgreSQL real executado separadamente. Verificação de sintaxe Apps Script, assinatura entre runtimes e restrição de URLs aprovada. Sem push/deploy, gatilho Google, evento ou post real criado. O fluxo completo permanece pendente das dependências reais, conforme AGENTS.md.
Build da ponte concluído. Seis testes dedicados passaram sem skips, incluindo PostgreSQL real. Smoke compilado: /health 200, /ready 200, API editorial sem sessão 401. Guardas de ADRs, tasks, encoding, segurança/tamanho de fontes, envs e ciclos passaram. E-mail proprietário é configuração privada LECTUM_OWNER_EMAIL, sem dado pessoal embutido no código.

## Correção local de 13/12/2026: aprovar uma única vez

Requisito: a revisão humana termina ao marcar Aprovado; preparação e novas tentativas são responsabilidade do sistema. ADR-0749 substitui a exigência de preparação prévia do ADR-0748.

- [x] Remover a dependência do estado ready e aceitar aprovação humana individual sem espera prévia.
- [x] Persistir o recibo antes de processar a foto, retomando falhas temporárias sem renovar a data de aprovação.
- [x] Preservar bloqueios por mudança de dados/foto, revogação, ausência de evento humano e ID duplicado.
- [x] Verificar sintaxe, criptografia e regras reais de aprovação com check.mjs, sem simular Google.
- [ ] Instalar a nova versão de Code.gs no projeto Google e atualizar a implantação da web app.
- [ ] Validar um clique direto em Aprovado e sua retomada em ambiente Google real.

A versão anterior da ponte já foi instalada pelo usuário, que mostrou gatilhos configurados e uma linha aprovada aguardando confirmação do servidor. Esta correção está apenas local: acesso de navegador indisponível nesta sessão. Não alterou a linha aprovada, o calendário, as flags de publicação nem o servidor. O teste ponta a ponta de publicação permanece pendente. Sem push/deploy.
