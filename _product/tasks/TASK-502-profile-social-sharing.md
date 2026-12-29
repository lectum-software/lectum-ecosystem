# TASK-502 — Preferências de compartilhamento social

## Escopo aprovado
Bloco independente após Endereço Profissional no perfil. Autorização para redes sociais e convite de colaboração no Instagram aparecem marcados para quem ainda não respondeu. O @ é obrigatório apenas com ambas as opções ativas; ícone de link abre o perfil para conferência humana. Nenhuma publicação automática nem verificação de titularidade.

Perfis existentes permanecem sem autorização até salvar. Psicólogos com escolha pendente são direcionados ao bloco ao entrar; cadastro obrigatório e troca de senha têm prioridade. Recusar ambas as opções conclui a confirmação. Pacientes e visitantes não são afetados.

## Referência
Prévia aprovada na conversa (bloco separado, dois checkboxes, sem frase “Não tem Instagram?”). Tokens existentes e `_product/proto/Editar Perfil - Psicólogo.jpg`; Builder indisponível nesta sessão. Mobile-first, 390px.

## Aceite
- [x] Persistência autenticada, validação condicional e compatibilidade com clientes antigos.
- [x] Redirecionamento sem ciclos e confirmação explícita inclusive na recusa.
- [x] Testes, migration local, checks/build e revisão visual.

## Publicação
Somente local nesta solicitação. Migration aditiva antes do backend, depois frontend. Nenhuma variável nova. Rollback de código preserva colunas; não reverter dados de escolhas.

## Validação local
- PostgreSQL isolado `lectum_social_sharing_test`: `pnpm --dir backend db:migrate` passou, sem reset e sem alteração remota.
- 26 testes do formulário/fluxo e 5 testes da política de backend passaram.
- Chrome real, API Express e PostgreSQL locais: entrada redireciona ao bloco; defaults marcados; @ vazio bloqueia; link aponta para origem fixa; salvar normaliza @ e encerra o gate; autorização sem Instagram e recusa funcionam; recusa na primeira entrada também libera navegação; recusa persiste ao reabrir.
- API real: payload legado preserva escolha e timestamp; combinações inválidas não alteram dados; escrita anônima recebe 401; paciente recebe 403 e não tem gate.
- Revisão visual em 390px e 1280px. Conta temporária removida e servidor de ensaio encerrado.
- A execução inicial da bateria geral chegou ao backend com `JWT_SECRET_KEY` ausente; etapas restantes retomadas com valor exclusivamente local. Cache de build deste checkout foi removido após ENOSPC; repetição usa `LECTUM_LOW_DISK_MODE=1` já existente.
- Guardrails da raiz e `frontend check` passaram na bateria geral; `backend check`, `admin check` e `video check` passaram na retomada com ambiente local completo. Backend: 1.830 passaram, 105 opcionais pulados, zero falhas. Builds de backend e frontend passaram; frontend gerou 97 páginas. `check:version`, `check:encoding` e `check:source-size` passaram. Versão local 0.1.1049, sem push/deploy.

## Ajuste de posição
A pedido do usuário, bloco movido após Endereço Profissional, antes da visibilidade do perfil. A âncora de entrada e os campos foram preservados. O segundo checkbox agora diz: “Quero receber um convite de colaboração para cada conteúdo meu que a Lectum publicar no Instagram.” Validação local concluída: 26 testes do formulário, frontend check e build passaram. Chrome em 390px e 1280px confirmou posição após endereço, nova redação, rolagem automática até o bloco, ausência de overflow horizontal e link do @ em nova aba. Conta temporária removida e serviços locais encerrados. check:version passou em 0.1.1050; sem push/deploy.
