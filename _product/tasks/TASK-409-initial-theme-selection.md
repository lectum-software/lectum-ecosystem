# TASK-409 - Modal inicial e persistencia de temas

Status: integrada e validada localmente; release global depende da TASK-406.
Data: 2026-12-19.

## Escopo
Implementar a segunda revisao aprovada de theme-selection.html como componente real,
catalogo paginado, politica de destino e preferencias explicitas privadas.
Nao ativar uma escolha que ainda nao possa ser consumida pelo motor do feed.

## Criterios de aceite
- [x] Registrar aprovacao visual e destino final para selecao unica/multipla.
- [x] Nomes completos e IDs do catalogo real, sem lista fixa nem icones.
- [x] Rolagem vertical restrita a lista; Pular e Continuar acessiveis.
- [x] Formulario RHF/Zod e controlador especifico de selecao multipla.
- [x] Uma comunidade abre sua rota; varias permanecem na home; pulo nao redireciona.
- [x] API autenticada e isolada por conta, sem seguir comunidades.
- [x] Preferencias anonimas no navegador, com fallback apenas em memoria.
- [x] Gravar antes de fechar; erros nao concluem selecao nem navegam.
- [x] Identidade/rota devem estar resolvidas; respostas tardias nao afetam outra conta.
- [x] Validar PostgreSQL isolado e componente real em Chrome.
- [x] Montar no feed juntamente com consumo das preferencias e prioridade das dicas (TASK-406).

## Contrato e limites
GET/PUT /api/private/account/content-preferences usa a autenticacao existente.
Payload: action select ou skip e communityIds. A identidade vem da sessao,
nunca do corpo. Selecoes vazias/IDs indisponiveis sao recusados. Pulo nao sobrescreve
selecao, inclusive em abas concorrentes. Nenhum nome de tema vai para telemetria.
user_backgrounds recebe registro deterministico por conta e tipo versionado,
seguindo a estrutura privada existente; nao ha schema/migration nem pacote novo.
Nenhuma permissao de medicao e concedida por escolher um tema.

O componente de onboarding consulta a conta antes de mostrar a modal. Falha de
API (incluindo backend antigo) nao equivale a ausencia de preferencias.
Visitante anonimo usa armazenamento local; apagar os dados do navegador pode
fazer a modal reaparecer. Dados anonimos nao migram silenciosamente para outra
conta em um dispositivo compartilhado. A montagem deve usar a sessao validada.
A modal esta montada na home local; nenhuma publicacao foi realizada.

## Verificacao
- Politicas/frontend/armazenamento e dois testes Chrome: 10 aprovados, sem skips.
- Chrome: 320, 390 e 1440px, lista extensa, erro, retry, estado vazio, submit,
  identidade, retorno, confirmacao unica/multipla e ausencia de redirecionamento tardio.
- Backend: 2 testes de validacao e 1 integracao PostgreSQL aprovados.
- PostgreSQL exclusivo 127.0.0.1:55461/lectum_distribution_test; fixtures removidas.
- TypeScript frontend/backend e builds frontend/backend aprovados.
- Check completo do frontend aprovado com Node 24.24.0 e Chrome real.
- Check raiz encontrou timeout no gesto de outra tela (11 testes passaram no
  rerun isolado e a suite frontend completa passou depois). A segunda execucao
  encontrou apenas classificacao da env local de teste no template production;
  classificacao corrigida e os cinco testes desse contrato passaram no rerun.
  Nao declarar check raiz integralmente verde a partir destes reruns parciais.
- Suite de dominio de distribuicao: 58 testes aprovados, sem skips.
- Checks de admin e video aprovados; integracoes externas opcionais mantiveram
  seus skips existentes. Nenhuma dependencia remota foi acionada para substitui-las.
- Politica de exploracao aprovada durante esta etapa: tres primeiros videos
  protegidos e teto de 20% por profissional; quatro testes de dominio aprovados.
  Contrato puro ainda nao conectado ao feed. Contadores devem ser reservados
  atomicamente pelo futuro consumidor, sem reinicio por upload ou reload.

## Protecao de requisicoes pendentes

- Confirmacao inicial passa uma guarda de contexto ao transporte, executada
  depois dos interceptadores de autenticacao e antes do envio. Troca de conta,
  rota ou desmontagem enquanto aguarda impede dispatch com contexto antigo.
- Leituras recebem AbortSignal e sao canceladas na limpeza. Respostas e erros
  tardios nao alteram estado de outro contexto. Uma escrita ja enviada pode
  concluir na conta original, mas nao confirma nem redireciona a conta seguinte.
- Suite de temas: 41 testes aprovados sem skips, incluindo Chrome com troca
  de conta antes do dispatch e preservacao das escolhas existentes. Transporte
  Axios real tambem valida leituras/escritas apos interceptador assincrono,
  com adapter local de teste sem rede externa.
- `pnpm check` completo aprovado em 0.1.1001; integracoes opcionais preservam
  seus skips de ambiente. Biome e ESLint dos arquivos alterados aprovados.
- Esta etapa de guarda precedeu a montagem no feed descrita abaixo.

## Montagem e leitura sem medicao

- Home aguarda hidratacao, identidade e leitura das preferencias antes de iniciar
  entrega adaptativa ou legada. Selecionar/pular libera o feed; falha de leitura
  libera o caminho normal sem interpretar o erro como escolha ainda nao feita.
- Dicas automaticas ficam adiadas enquanto a escolha inicial esta pendente.
- POST `/api/private/community/feed/preferences` ordena a home legada pelas
  escolhas explicitas sem registrar comportamento. IDs ficam no corpo, fora
  da URL. Contas usam exclusivamente preferencias persistidas no servidor.
- Temas selecionados alternam, preservando ranking interno e todos os demais
  posts depois deles. Ordenacao precede paginacao. Busca, seguindo, comunidade
  especifica e outras ordenacoes preservam comportamento existente.
- Admin em visualizacao de conta pode consultar esta rota exata, somente de
  leitura; endpoints de escrita/medicao continuam bloqueados.
- Chrome e contratos de temas: 41 testes aprovados sem skips. Ordenacao: tres
  testes aprovados. HTTP/autenticacao/PostgreSQL reais: uma integracao aprovada,
  incluindo isolamento de escolhas, ausencia de seguir/medir e limites do corpo.
- `pnpm check` completo e builds backend/frontend aprovados em 0.1.1002.
  Build frontend precisou de heap local de 4 GB apos atingir o limite de 2 GB;
  nenhuma configuracao publicada foi alterada. Smoke do backend compilado:
  health, ready, ping e consulta explicita retornaram 200, esta ultima no-store.
- Sete testes focados backend aprovados sem skips, incluindo PostgreSQL real,
  paginacao e permissao de leitura do admin. Suite Chrome/temas: 41 aprovados.
  Captura mobile 390px inspecionada com tipografia e tokens reais.
- Nenhuma nova permissao,
  flag, migracao ou dependencia. Backend deve preceder frontend; 404/405 da rota
  aditiva permite fallback legado, outros erros nao simulam sucesso.

## Operacao
Backend aditivo pode preceder frontend. Rollback remove o consumidor sem apagar
escolhas. Nao habilitar tracking, seguir comunidades, enviar mensagens ou alterar
a fila comercial nesta etapa. Sem push/deploy. Referencia Builder indisponivel;
usadas a previa aprovada e a fundacao visual real do repositorio.
