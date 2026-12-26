# TASK-497 - Ensaio local com conteudo publico real

## Escopo

Pedido de 26/12/2026: executar a distribuicao nova sem publicar, usando amostra
de videos publicos reais. API remota somente GET sem autenticacao. Banco exclusivo
lectum_public_rehearsal em 127.0.0.1:55461, nunca banco remoto. Nenhum dump privado.
Autores pacientes anonimizados; emails/telefones/CPF/assinaturas reais nao importados.
Elegibilidade local reproduz somente o selo publico, nao o contrato financeiro.
Videos nao sao baixados em disco; proxy de reproducao somente para midias aprovadas.
Requests ao CDN podem gerar consumo/estatistica tecnica no provedor, nao resultados
na fila ou analytics da Lectum. Nao ha simulacao de posts/videos inexistentes.

## Aceite

- [x] Importacao limitada, whitelist e guardas de banco/ambiente testadas.
- [x] Servidor real local sem jobs, credenciais ou escritas remotas.
- [x] Navegacao/WhatsApp externos bloqueados no ensaio; contato fica no banco local.
- [x] Videos reais reproduzem; selecao adaptativa, medicao e contato funcionam no navegador.
- [x] URL local e evidencias/limites documentados, sem push/deploy.

## Uso e evidencias

- Abrir http://127.0.0.1:3195 no mesmo computador. Sem login de producao.
- Escolher consentimento/temas normalmente. Para testar aprendizado, permitir
  a medicao no fluxo atual; recusar continua sendo respeitado. Recarregar apos
  a primeira escolha garante a sessao anonima ja estabelecida para a fila.
- Amostra: 45 profissionais, 45 posts, 55 respostas, 109 videos, 7 comunidades.
- API local: 3350; Next interno: 3194; proxy de teste: 3195.
- WhatsApp passa pela modal real, mas termina em /rehearsal/contact.
- Status agregado em http://127.0.0.1:3350/rehearsal/status.
- Politicas: cinco testes node; smoke real com Chrome/Playwright em 390 e 1440px.
- Reproducao HLS 1080px, fila ready, oportunidade qualificada e clique confirmados
  no PostgreSQL exclusivo. Nenhuma requisicao externa da aplicacao no navegador;
  injecao local do AdGuard da maquina bloqueada separadamente pelo teste.
- Screenshots e logs locais em .tmp/task497-*, nao versionados.
- Checks de frontend, admin e video aprovados. Backend: Biome, dependencias e
  typecheck aprovados; testes repetidos com DATABASE_URL/JWT locais: 1819 passam,
  zero falhas, 104 integracoes opt-in ignoradas. Video: 100 passam, 16 opt-in
  ignorados. O smoke usa PostgreSQL real, mas nao substitui todas as integracoes.
- Politicas globais verificadas pelo check raiz antes das etapas de aplicacoes;
  variaveis ausentes na primeira tentativa foram supridas somente localmente.
- Retencao revelou encerramento prematuro no primeiro evento emptied do HLS.
  Agora a preparacao inicial suspende a coleta; troca de fonte depois de iniciar
  reproducao ainda encerra o coletor anterior. Cobertura de regressao incluida.

## Limites

### Acesso local para preferencias

- /rehearsal/login oferece uma conta paciente exclusiva do banco local, com
  sessao de oito horas vinculada ao dispositivo. Nenhuma credencial real.
- Emissao exige POST da mesma origem e host 127.0.0.1:3195; GET nao autentica.
- Somente os PUTs de preferencias de temas foram adicionados a lista permitida.
- Validacao repetivel: scripts/distribution-rehearsal-login-smoke.cjs.
- [x] Chrome confirmou login, leitura/salvamento local, bloqueio de origem externa
  e de exclusao de conta. Tela conferida em 390px; sem overflow em 1440px.

### Correcao da abertura sem consentimento

- [x] Feed publico carrega apos ler preferencias, mesmo com temas ainda nao escolhidos.
- [x] Modal opcional continua coordenada com cookies e outras dicas, sem bloquear dados.
- [x] Smoke Chrome verifica videos antes de aceitar cookies e ausencia de chamada
  personalizada; depois confirma reproducao HLS e contato somente local.
- Testes de temas: 65 aprovados, seis verificacoes opt-in ignoradas.

Historico comportamental de producao nao foi importado; ranking inicia sem esse
historico. Cadastro, pagamentos, uploads e publicacao estao bloqueados. Elegibilidade
financeira e contato sao substitutos exclusivos do ensaio, nao prova de cobranca
ou entrega de mensagem. Nao e teste de carga nem teste estatistico de conversao.
Video indisponivel na origem nao e reconstruido nem substituido por video ficticio.

## Reinicio

Usar Node 24 com DATABASE_URL exatamente
postgresql://postgres@127.0.0.1:55461/lectum_public_rehearsal e executar
scripts/distribution-rehearsal-serve.cjs na raiz. O banco e snapshot ja existem.
Nao repetir importacao: ela recusa banco com usuarios, sem reset automatico.
Para repetir smoke, configurar PLAYWRIGHT_MODULE para o Playwright instalado
e executar scripts/distribution-rehearsal-smoke.cjs. Cada execucao cria apenas
novas sessoes/resultados de teste locais.
