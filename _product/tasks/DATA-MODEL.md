# Modelo de Dados Lectum

## Adicao TASK-411: resultados da distribuicao

- contact_requests: distribution_confirmed (boolean default false) e
  distribution_processed_at (timestamp nullable); indice de pendencias.
- distribution_contact_results: id, activation_id, professional_id, visitor_key,
  actor_user_id nullable, first_contact_at, source_contact_id unico. Unicidade
  composta ativacao/profissional/visitante. FKs para ativacao e contas.
- distribution_visitor_claims: visitor_key chave primaria, user_id FK indexada.
  Primeiro vinculo prevalece; nao unir contas distintas em navegador compartilhado.
- Primeiro contato por par e separado do historico detalhado de reproducao.
  Exclusao fisica de contas remove resultados/vinculos por cascade.
- Contratos de contato aceitam contact_confirmed e measurement_allowed opcionais.
  Confirmacao de consulta paga nao substitui permissao de medicao.

Fonte única de verdade para os modelos Prisma e contratos de API ainda não implementados.

Este documento existe porque a auditoria de 2026-06-03 identificou que as tasks nomeavam modelos e endpoints sem definir campos, enums, relações ou DTOs — forçando cada agente a inventar o schema, com risco de definições divergentes entre tasks que compartilham o mesmo modelo (`community_post`, `professional_review`, `psychologist_profile`, etc.).

Regra de uso:

- Quando uma task citar um modelo/endpoint, ela deve **referenciar a seção correspondente deste arquivo**, não redefinir o schema.
- Se a task precisar de um campo que não existe aqui, primeiro adicione o campo aqui (com ADR quando for decisão relevante), depois implemente.
- Este documento descreve o destino. O schema real ainda é só `user`, `user_token`, `user_background`, `notification_subscription`, `log__user`. Tudo abaixo, exceto a seção "Identidade (já existe)", é a criar.

## Estado real do backend (verificado 2026-06-04)

`backend/prisma/schema.prisma` contém 7 modelos:

- `user` (com `role` desde a TASK-04);
- `user_token`;
- `user_background`;
- `patient_profile` (criado na TASK-07);
- `notification_subscription`;
- `notification`;
- `notification_preference`;
- `log__user`.

Não existe nenhum modelo de perfil, comunidade, post, avaliação, favorito ou assinatura. Os módulos de API existentes são de autenticação/usuário (`auth`, `google`, `user`) e notificações. Ver `ARCHITECTURE.md` para os padrões de módulo/rotas/resposta.

## Convenções obrigatórias

Todo modelo novo segue o padrão dos modelos atuais:

- `id String @id @default(cuid())`.
- `deleted Boolean @default(false)` + `deletedAt DateTime? @map("deleted_at")` (soft delete; nunca apagar fisicamente registros de produto).
- `createdAt DateTime @default(now()) @map("created_at")` + `updatedAt DateTime @default(now()) @updatedAt @map("updated_at")`.
- Nome do modelo em `snake_case`, tabela plural via `@@map("...")`.
- Foreign keys em `snake_case` com sufixo `_id` e `@relation(..., onDelete: Cascade)` quando o filho não fizer sentido sem o pai.
- `@@index` para toda coluna usada em filtro de listagem, ordenação ou join.
- **Enums como `String` com valores documentados** (seguindo o padrão atual `user.provider String @default("manual")`). Não introduzir `enum` Prisma sem ADR — manter consistência com o schema existente e simplificar migrações.
- Valores monetários em centavos (`Int`), nunca `Float`.
- Datas sempre `DateTime`; flags de estado preferem timestamp anulável (`verifiedAt`) a boolean quando a data importa.

## Decisão estrutural: papel do usuário (paciente vs psicólogo)

O `user` atual possui campo de papel desde a TASK-04. O fluxo de produto (PRD §5, fluxograma 19.1) escolhe o perfil já na "Seleção de Perfil", antes do cadastro.

### Escopo V1 e expansão multiprofissional futura

Ver `adrs/0187-escopo-v1-psicologia-expansao-multiprofissional.md`.

A V1 permanece **somente para psicólogos**. Por isso, os valores de `user.role` continuam restritos a `"paciente" | "psicologo"` e o perfil profissional implementado segue como `psychologist_profile`.

Não criar, em tasks da V1, valores genéricos como `"profissional"` nem tabelas paralelas incompletas para outras categorias de saúde. A abertura para nutricionistas, médicos, cardiologistas e demais áreas deve ser tratada como migração futura com task/ADR próprios, provavelmente introduzindo camada profissional genérica, categoria profissional, registros por conselho e providers de validação documental específicos.

Enquanto essa migração não existir, contratos e tabelas `psychologist_*` seguem canônicos para descoberta, perfil, favoritos, avaliações, analytics, assinatura e validação CFP/CRP. Novos conceitos realmente transversais podem usar nomenclatura `professional` em documentação/código novo, desde que não alterem contratos existentes sem plano de migração.

Decisão adotada (ver `adrs/0002-arquitetura-auth-roles.md`):

- Adicionar `user.role String @default("paciente")` com valores **apenas** `"paciente" | "psicologo"`. Um usuário tem exatamente um papel. **`role` nunca recebe `"admin"`** — admin é audiência separada (ver "Admin" e "Camadas de autenticação e autorização").
- Dados específicos de papel vivem em `patient_profile` (1:1) e `psychologist_profile` (1:1), criados sob demanda.
- O redirecionamento pós-login e a navegação privada (TASK-04, TASK-12) ramificam por `user.role` — mas isso é UX; a fronteira de segurança é imposta no servidor (ver "Camadas de autenticação e autorização").

Campos relacionados ao `user` existente:

| Campo | Tipo | Notas |
|---|---|---|
| `role` | `String @default("paciente")` | **Já adicionado na TASK-04**. `"paciente" \| "psicologo"`. `@@index([role, deleted])`. |
| `has_seen_discover_psychologists_tip` | `Boolean @default(false)` | Preferência persistida por usuário para exibir a dica "Descubra novos psicólogos" apenas uma vez. |
| `has_seen_psychologists_my_search_tip` | `Boolean @default(false)` | Preferência persistida por usuário para exibir a dica acionável "Minha Busca" da descoberta de psicólogos apenas uma vez. |
| `has_seen_psychologist_whatsapp_tip` | `Boolean @default(false)` | Preferência persistida por usuário para exibir a dica acionável do botão WhatsApp na descoberta de psicólogos apenas uma vez. |
| `has_seen_psychologist_profile_video_tip` | `Boolean @default(false)` | Preferência persistida para psicólogos: dica acionável do vídeo de apresentação no perfil profissional. |
| `has_seen_psychologist_reply_tip` | `Boolean @default(false)` | Preferência persistida para psicólogos: dica acionável de resposta a pacientes na comunidade. |
| `has_seen_psychologist_original_post_tip` | `Boolean @default(false)` | Preferência persistida para psicólogos: dica acionável de criação de conteúdo original após ver a dica de resposta. |
| `has_seen_community_post_tip` | `Boolean @default(false)` | Preferência persistida por usuário para exibir a dica "Publique sua dúvida ou relato" apenas uma vez. |
| `patient_profile` | relação 1:1 opcional | A criar na TASK-07. |
| `psychologist_profile` | relação 1:1 opcional | A criar na TASK-09. |

Verificação de e-mail **reaproveita os campos já existentes** `user.confirmed`, `user.confirmed_date`, `user.confirm_code`, `user.confirm_date` (ver TASK-06). Não criar `emailVerifiedAt`.

---

## Identidade (já existe — não recriar)

Resumo dos campos relevantes do `user` atual (fonte: `schema.prisma`):

- `name`, `email @unique`, `avatar?`, `provider @default("manual")`, `password?`, `password_confirm?` legado.
- `active @default(true)`, `account_status @default("active")`, `account_status_changed_até`, `account_status_expires_até`, `need_reset @default(false)`.
- `confirmed @default(false)`, `confirmed_date?`, `confirm_code?`, `confirm_date?` → verificação de e-mail.
- `has_seen_discover_psychologists_tip @default(false)`, `has_seen_psychologists_my_search_tip @default(false)`, `has_seen_psychologist_whatsapp_tip @default(false)`, `has_seen_psychologist_profile_video_tip @default(false)`, `has_seen_psychologist_reply_tip @default(false)`, `has_seen_psychologist_original_post_tip @default(false)`, `has_seen_community_post_tip @default(false)` → dicas/onboarding one-shot por usuário.
- `recovery_code?`, `recovery_date?` → recuperação de senha.

`user_token` (token JWT por device): `user_id`, `token?`, `device_id?`. **Não tem coluna `type`.** Não tente armazenar tokens tipados (`password_reset`/`email_verification`) aqui — recuperação usa `user.recovery_code`, verificação usa `user.confirm_code`.

`user_background` (`user_id`, `type`, `data Json?`, `device_id?`): bucket genérico chave/valor por usuário; pode hospedar preferências (ex.: `type:"preference"`).

---

## Camadas de autenticação e autorização

A separação de papéis tem **duas camadas independentes**, espelhando o padrão do `sample/backend` (audiência `api` com `_auth` + `level`, e audiência `manager` com estratégia/identidade próprias). Ver `adrs/0002-arquitetura-auth-roles.md`.

### Camada 1 — Isolamento por audiência (fronteira dura)

- **Usuário final (paciente + psicólogo)**: tabela `user` + `user_token`, estratégia JWT `jwt-user-api`, middleware `_auth` (já existe). Login/recovery/confirm já prontos.
- **Admin**: tabela `admin` + `admin_token` separadas, estratégia JWT própria (`jwt-admin-manager`), módulo/middleware próprios. **Reservado, fora do MVP** (ver seção "Admin"). Um token de usuário final é verificado por outra estratégia, contra outra tabela — nunca alcança rota de admin.

A estratégia `jwt-user-api` **recarrega o usuário do banco a cada request** (`LoginRepository.findByEmail`), então `req.auth.role` é a verdade atual do DB, não um claim embutido/forjável/obsoleto.

### Camada 2 — Guarda de papel dentro da audiência `api` (paciente vs psicólogo)

Convenção `requireRole(...)` — middleware fino aplicado **depois** do `_auth`, **fail-closed** (papel divergente → `403`, sem `next()`). Princípios obrigatórios:

1. **Imposição no servidor, nunca na UI.** A navegação por `user.role` (TASK-12) é só UX; a fronteira real é o middleware. Esconder botão não é controle de acesso.
2. **Imposição por namespace no mount, não por handler.** O guard é aplicado no registro do router em `backend/src/main/server/imports/write.ts`, por prefixo, para que toda rota nascida sob o prefixo herde o guard por construção (impossível "esquecer"):
   - `/api/private/psychologist/*` → `[ _auth, requireRole("psicologo") ]`
   - `/api/private/patient/*` → `[ _auth, requireRole("paciente") ]`
   - `/api/private/*` compartilhado sensivel (notificacoes, conta e comandos) -> `[ _auth ]`
   - `/api/private/directory/*`, `/api/private/community/*` e `/api/private/posts/*` usam leitura publica/`optionalAuth` quando o metodo e conteudo forem publicos; comandos exigem usuario autenticado no handler.
3. **Ownership scoping no handler.** Toda query é escopada por `req.auth.id`; um psicólogo só lê/edita o próprio `psychologist_profile`, as próprias avaliações/analytics.
4. **Trava por existência de perfil (redundante de propósito).** Rotas de psicólogo exigem `psychologist_profile` de `req.auth.id`; um paciente não tem esse registro → operação falha mesmo na hipótese de o guard de papel falhar.
5. **Verificação automatizada.** Check no boot que falha se rota sob `/psychologist/*` ou `/patient/*` subir sem o `requireRole` correspondente; smoke test garantindo que token de paciente recebe `403` em rota psicólogo-only e vice-versa (critério de aceite em TASK-12 e TASK-34).

### Mapa de guardas por rota

| Namespace backend | Guard | Audiência/papel | Tasks |
|---|---|---|---|
| `/api/private/psychologist/*` | `requireRole("psicologo")` | psicólogo autogestão (perfil, CRP/CFP, analytics, assinatura) | 10, 11, 18, 19, 20, 31, 32, 33 |
| `/api/private/patient/*` | `requireRole("paciente")` | paciente autogestão (onboarding) e rotas legadas de favoritos/follows/avaliações quando mantidas | 08, 14, 17, 21 |
| `/api/private/user/favorites/*`, `/api/private/user/reviews*` | só `_auth` | favoritos e avaliações de psicólogos por qualquer usuário autenticado | 14, 17 |
| `/api/private/directory/*` | publico/sem `_auth` para leitura; `_auth` no handler para comandos | publico para descoberta/leitura de psicologos; autenticado para interacoes | 13, 15, 16, 40 |
| `/api/private/community/*`, `/api/private/posts/*` | `optionalAuth` no mount; comandos validam `req.auth` | leitura publica de comunidades/posts; interacoes exigem autenticacao | 22-28, 40 |
| `/api/private/notification/*`, conta | só `_auth` | qualquer autenticado | 29, 30 |
| `POST /api/public/user/store`, auth/recovery/confirm | público / `_auth` privado | cadastro/login (papel definido na criação) | 04-09 |

---

## Admin (audiência separada — reservado, pós-MVP)

Não construir no MVP. Reservado aqui para que nenhuma task trate admin como `user.role` e para fixar a estrutura quando entrar no escopo (moderação de comunidade, aprovação de CRP/CFP, curadoria de comunidades, moderação de avaliações).

`admin` (espelha os campos de auth do `user`; identidade totalmente separada):

| Campo | Tipo | Notas |
|---|---|---|
| `name`, `email`, `password?`, `password_confirm?` legado | | mesma forma de auth do `user` |
| `active @default(true)`, `confirmed`, `confirmed_date?`, `confirm_code?`, `confirm_date?`, `recovery_code?`, `recovery_date?`, `need_reset` | | fluxo de login/recovery/confirm próprio |
| `admin_tokens` | `admin_token[]` | |
| `@@index([email, deleted])`, `@@map("admins")` | | |

`admin_token` (espelha `user_token`): `admin_id`, `token?`, `device_id?`, relação cascade, `@@map("admin_tokens")`.

`admin_activity_log` / `admin_activity_logs` (TASK-67, auditoria administrativa genérica):

| Campo | Tipo | Notas |
|---|---|---|
| `admin_id` | `String` | FK para `admin`; identifica o responsável operacional sem usar `user.role` |
| `target_type`, `target_id` | `String` | alvo auditado; para edição de psicólogo usar `target_type="psychologist"` e `target_id=user.id` |
| `domain`, `action`, `source`, `area` | `String` | domínio `psychologist_profile`, ações `psychologist_personal_data_updated`/`psychologist_professional_data_updated`, origem `admin_panel`, área `perfil_e_cadastro` |
| `changed_fields` | `Json?` | lista segura de labels de campos alterados para a aba Atividades |
| `safe_before`, `safe_after` | `Json?` | snapshots redigidos/mascarados; não armazenar CPF completo, endereço completo, e-mail, tokens ou payload bruto sensível |
| `reason` | `String?` | motivo/observação interna da alteração administrativa |
| `metadata` | `Json?` | metadados operacionais seguros, como `profile_id`, `changed_field_keys` e flags de confirmação |
| `@@index([admin_id, createdAt])`, `@@index([target_type, target_id, createdAt])`, `@@index([domain, action, createdAt])`, `@@index([source, createdAt])` | | consulta por responsável, alvo e feed de atividades |

Complemento TASK-67 (2026-07-11): edição administrativa de Dados pessoais e Dados profissionais do psicólogo usa endpoints Admin próprios, não impersona o psicólogo, não altera `user.email`, credenciais, plano, gateway, cortesia, `crp_status` ou `cfp_verified_at`. Alteração de CPF em psicólogo aprovado exige confirmação e motivo, mas não revalida nem invalida CRP automaticamente. Eventos novos entram em `/api/admin/private/psychologists/:id/activities` a partir de `admin_activity_log`; histórico anterior não é retroagido.

Complemento TASK-68 (2026-07-11), atualizado pela auditoria de 2026-08-07: suporte administrativo de Conta e acesso do psicólogo usa somente campos existentes de `user`, `user_token` e `admin_activity_log`. Alteração administrativa de e-mail atualiza `user.email`, gera novo `user.confirm_code`/`confirm_date`, marca `confirmed=false`, limpa `confirmed_date` e remove sessões do psicólogo em `user_token`. Reenvio de confirmação e link de redefinição usam `user.confirm_code`/`confirm_date` e `user.recovery_code`/`recovery_date` sem expor códigos. Senha temporária salva somente o hash em `user.password`, mantém `password_confirm=null`, limpa recovery, define `need_reset=true` e exige troca no próximo login via `/api/private/auth/need_reset`. O campo `password_confirm` permanece nullable apenas por compatibilidade de schema; confirmação é payload transitório e nunca deve ser persistida. Eventos administrativos entram em `admin_activity_log` com `domain="psychologist_account"`, `area="conta_e_acesso"` e payload seguro sem senha, hash, códigos ou tokens.

Complemento TASK-73 (2026-07-14): ações administrativas de status da conta do psicólogo usam `user.account_status` com valores `"active" | "suspended" | "deactivated" | "deleted"` e `user.account_status_changed_at` como trilha operacional mínima. Suspensão e desativação mantêm o usuário em `deleted=false`, mas gravam `active=false`, encerram `user_token` e removem o perfil da descoberta pública pelos filtros existentes. Exclusão administrativa usa o mesmo soft delete/anonymization do fluxo próprio de exclusão de conta, grava `account_status="deleted"`, bloqueia login e preserva auditoria em `admin_activity_log`; contas com assinatura paga vinculada a gateway ou inadimplente continuam bloqueadas para exclusão até regularização/cancelamento operacional.

Complemento TASK-73B (2026-07-14): suspensão administrativa passa a exigir prazo explícito em lista fechada de 1, 7, 15, 30, 60 ou 90 dias. O prazo é persistido em `user.account_status_expires_at`; suspensão mantém `active=false` e sessões encerradas até o vencimento. Ao vencer, a conta é reativada de forma preguiçosa no próximo login real ou na leitura administrativa da aba Conta, gravando `account_status="active"`, `active=true`, `account_status_expires_at=null` e nova `account_status_changed_at`. Tokens antigos removidos na suspensão não são restaurados.

Quando construído: módulo de audiência próprio (ex.: `backend/src/modules/manager/...` ou `api/admin`) com `public/auth` (login/recovery/confirm), `private/*` e middleware com estratégia `jwt-admin-manager`. Logs de auditoria (`log__user` e futuros) podem referenciar qual `admin` agiu, como no sample.

---

## Perfil do paciente

### `patient_profile` (1:1 com `user`, `role="paciente"`)

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String @unique` | FK `user`, cascade |
| `goal` | `String?` | objetivo escolhido no onboarding: `"encontrar_psicologo" \| "conhecer_comunidade"` (fluxograma 19.2) |
| `gender` | `String?` | preferência informada no onboarding: `"feminino" \| "masculino" \| "nao_binario" \| "prefiro_nao_dizer"` |
| `birthdate` | `DateTime?` | "Informações Pessoais" |
| `phone` | `String?` | E.164; opcional |
| `bio` | `String?` | curto |
| `onboarding_completed_at` | `DateTime?` | null = onboarding pendente (TASK-08) |
| `@@index([user_id])` | | |

Complemento 2026-08-22: `onboarding_completed_at`, `goal` e `gender` permanecem historicos/opcionais. O frontend nao usa mais `onboarding_completed_at=null` como gate automatico de pos-cadastro/login; retornos autenticados priorizam `redirectTo`/`callbackUrl` seguro e, sem retorno explicito, pacientes seguem para `/psicologos`. Nao ha migration nem backfill nesta mudanca.

Complemento 2026-07-23: o nome de exibicao do paciente permanece em `user.name`, nao em
`patient_profile`. O Admin pode corrigir esse nome pelo endpoint auditado
`PUT /api/admin/private/patients/:id/personal-data`, junto ao campo opcional `patient_profile.gender`.
A operacao exige `reason`, grava `admin_activity_log` com `target_type="patient"`,
`action="patient_personal_data_updated"` e snapshots seguros apenas de **Nome de exibicao** e/ou
**Genero** quando esses campos forem alterados. E-mail e localizacao coarse continuam fora desse
fluxo.

---

## Perfil do psicólogo

### `psychologist_profile` (1:1 com `user`, `role="psicologo"`)

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String @unique` | FK `user`, cascade |
| `professional_first_name` | `String?` | Nome profissional do psicólogo para controle do CTA `Fale com [nome]` e saudação da mensagem pronta de WhatsApp; nullable para compatibilidade com perfis legados |
| `professional_last_name` | `String?` | Sobrenome profissional do psicólogo; usado para montar `user.name`/nome completo profissional derivado nas APIs públicas e privadas |
| `headline` | `String?` | bio curta exibida no card/perfil; opcional para publicação pública |
| `bio` | `String?` | texto de apresentação/"Sobre"/experiência; opcional para publicação pública |
| `cover_image_url` | `String?` | imagem pública independente de capa do perfil; não reutiliza thumbnail/frame de vídeo |
| `video_url` | `String?` | vídeo de apresentação público permitido para todos os psicólogos, inclusive Plano Gratuito; obrigatório para publicação/exibição pública do perfil e elegibilidade na listagem `/psicologos` |
| `video_cover_url` | `String?` | imagem pública opcional de capa do vídeo de apresentação; deve ser limpa junto ao vídeo |
| `cpf` | `String?` | usado na consulta CFP; dado sensível (LGPD) |
| `birthdate` | `DateTime?` | data de nascimento informada na edição privada do perfil; obrigatória no contrato de atualização, mas nullable no banco para compatibilidade com perfis legados até próxima edição |
| `crp` | `String?` | registro profissional exibido no cabeçalho |
| `crp_registration_date` | `DateTime?` | data de inscrição no CRP, preenchida pela consulta CFP real, concessão `admin_grant` ou edição administrativa auditável do registro profissional; não é editável pelo psicólogo e pode ser exibida no perfil público como dado do conselho |
| `show_experience_tag` | `Boolean @default(true)` | controla se o tempo de experiência calculado por `crp_registration_date` aparece como tag pública |
| `gender`, `race_color`, `religion` | `String?` | campos declaratórios editáveis no recorte gratuito sem CRP; também alimentam filtros públicos e passam a usar opções administráveis em `profile_catalog_option` com tipos `gender`, `race_color` e `religion` |
| `crp_status` | `String @default("pendente")` | `"pendente" \| "em_analise" \| "aprovado" \| "rejeitado"` (TASK-10/11) |
| `cfp_verified_at` | `DateTime?` | preenchido so com consulta CFP real; fonte autorizada para TASK-10: InfoSimples `cfp-cadastro` via `DOCUMENT_TOKEN` (ADR-0026) |
| `whatsapp` | `String?` | E.164; validado em TASK-16 |
| `whatsapp_verified_at` | `DateTime?` | só com verificação real por Twilio SMS/OTP (ADR-0006) |
| `languages` | `Json?` | lista de idiomas `string[]` (ex.: `["pt","en"]`); baixo volume, não precisa catálogo |
| `academic_formations` | `Json?` | lista curta de formações acadêmicas `{ title, institution, graduation_year }[]`; mantém `academic_*` legados como primeira formação |
| `modality` | `String?` | `"online" \| "presencial" \| "hibrido"` |
| `rating_avg` | `Int @default(0)` | nota média *×100* (ex.: 4.75 → 475); recalculado em TASK-19 |
| `rating_count` | `Int @default(0)` | total de avaliações aprovadas |
| `published` | `Boolean @default(false)` | só `true` aparece na busca (PRD §7: apenas ativos/verificados) |
| `@@index([user_id])`, `@@index([published, deleted])` | | |

Complemento TASK-163: novos vídeos de apresentação usam `psychologist_profile.video_url` somente
como referência estável `/api/private/video-assets/:id/playback` para um `video_asset` pronto do
mesmo proprietário e com `purpose="profile_presentation"`. `video_cover_url` permanece `null` nesse
caminho porque a miniatura assinada é derivada no momento do playback. Apenas o upload de perfil
mais recente pode substituir a referência atual depois de ficar pronto; um upload ainda em
processamento ou com erro não remove o vídeo funcional anterior. URLs R2 legadas continuam válidas
durante o rollout. Ao concluir a troca, os outros `video_assets` de apresentação daquele dono são
aposentados logicamente na mesma transação; a exclusão física no Stream e a remoção da mídia R2
substituída são best effort posteriores ao commit.

Complemento 2026-09-12: a exceção temporária da TASK-171 está encerrada. Novos vídeos de
apresentação sempre usam Cloudflare Stream; os endpoints legados single/multipart de vídeo recusam
clientes antigos com erro público seguro e não gravam novas URLs R2. URLs R2 existentes continuam
legíveis apenas para reprodução legado, auditoria e migração TASK-165, sem apagar objetos/capas.

Regra complementar de identidade profissional (TASK-34, atualizada em 2026-07-11): CPF e CRP permanecem editáveis em perfis gratuitos ou sem validação profissional usada para entitlement. A API privada de perfil deve expor o campo derivado `profile.identity_fields_locked=true` quando houver assinatura profissional ativa não gratuita com `crp_status="aprovado"` ou `cfp_verified_at` preenchido por consulta real autorizada e CPF/CRP persistidos. Complemento de cortesia: uma cortesia administrativa ativa (`professional_subscription.source="admin_grant"`, plano não gratuito, status vigente) também bloqueia CPF, Regional do CRP e Nº de registro CRP na edição do psicólogo, mesmo sem preencher artificialmente `cfp_verified_at`, porque o Admin passa a ser a fonte operacional desses campos durante a cortesia. Quando essa flag estiver ativa, o backend ignora qualquer tentativa de alterar CPF/CRP pelo perfil e o frontend renderiza os campos bloqueados.

Complemento TASK-66 (2026-07-11): na etapa `/api/private/psychologist/cfp/search`, um CPF válido informado pelo psicólogo é persistido em `psychologist_profile.cpf` antes da chamada externa, mesmo quando a API automática falha, fica indisponível ou retorna erro operacional. Essa persistência não aprova o registro, não preenche `cfp_verified_at`, não altera CRP/data e não sobrescreve identidades já bloqueadas por aprovação profissional ou cortesia administrativa ativa; serve para a triagem do Admin na aba Perfil e cadastro. Tentativas históricas com CPF em `professional_registry_check` podem ser usadas como fallback de exibição no Admin sem copiar dados retroativamente.

Complemento TASK-69 (2026-07-12): psicólogos passam a ter `professional_first_name` e `professional_last_name` no `psychologist_profile`. O cadastro manual exige os dois campos e deriva `user.name` para compatibilidade. O cadastro/login Google preenche esses campos por `given_name`/`family_name` quando disponíveis, com fallback para `displayName`. Pacientes permanecem com campo único de nome de exibição em `user.name`/`patient_profile`, sem sobrenome de exibição.

`phone_verification` (OTP por SMS/Twilio para WhatsApp do psicólogo, TASK-16):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | FK `user`; ownership por `req.auth.id` |
| `phone` | `String` | E.164 normalizado; telefone alvo da verificação |
| `purpose` | `String @default("psychologist_whatsapp")` | escopo inicial da verificação |
| `provider` | `String @default("twilio")` | provedor SMS usado |
| `provider_message_id` | `String?` | reservado para auditoria do provedor quando disponível |
| `code_hash` | `String` | hash do OTP; nunca persistir o código puro |
| `expires_at` | `DateTime` | expiração do OTP |
| `attempts` | `Int @default(0)` | tentativas de confirmação |
| `sent_at` | `DateTime @default(now())` | instante do envio |
| `verified_at` | `DateTime?` | preenchido após código correto |
| `@@index([user_id, purpose, createdAt])`, `@@index([phone, purpose])` | | |

Ao confirmar `phone_verification` real, atualizar `psychologist_profile.whatsapp` e
`psychologist_profile.whatsapp_verified_at`. Sem envio/confirmação Twilio real, manter
`whatsapp_verified_at=null`.

### Taxonomias filtráveis (catálogo + join)

Especialidade, serviço e abordagem são filtros da busca (TASK-13) e seções do perfil (TASK-15/18). Modelados como catálogo + tabela de junção para permitir filtro indexado.

`specialty` / `service` / `approach` (mesma forma, três tabelas):

| Campo | Tipo | Notas |
|---|---|---|
| `name` | `String` | rótulo exibido |
| `slug` | `String @unique` | filtro estável por URL |
| `active` | `Boolean @default(true)` | catálogo curado; **categorias iniciais decididas em TASK-03/seed real, não inventar** |
| `@@index([slug, active])` | | |

`psychologist_specialty` / `psychologist_service` / `psychologist_approach` (joins):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | FK = `user.id` (o psicólogo é identificado pelo `user.id`, já que `psychologist_profile` é 1:1 com `user`). Mesma convenção em todas as relações e nas rotas `:id`/`[id]` |
| `specialty_id` / `service_id` / `approach_id` | `String` | FK catálogo |
| `@@unique([psychologist_id, <catalog>_id])`, `@@index([<catalog>_id])` | | Plano Gratuito limita a 3 especialidades (PRD §13) — validar no service |

Complemento TASK-195 (2026-09-22): quando uma assinatura profissional paga ou cortesia administrativa cai para o Plano Gratuito, o backend deve normalizar imediatamente estes joins por soft-delete dos excedentes, preservando no maximo 3 especialidades, 1 servico e 1 abordagem pela ordem publica do catalogo (`position`, `name`, desempates tecnicos). Nao ha reativacao automatica de itens premium ocultos em upgrade futuro; o psicologo pode selecionar novamente depois.

### Verificação profissional (depende de integrações externas)

`professional_document` (upload de CRP, TASK-11; **bloqueio storage TASK-03**):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | FK |
| `type` | `String` | `"crp"` (extensível) |
| `file_key` | `String` | chave no bucket Cloudflare R2 (API S3-compatible via `@aws-sdk/client-s3`); nunca URL temporária persistida |
| `status` | `String @default("enviado")` | `"enviado" \| "em_analise" \| "aprovado" \| "rejeitado"` |
| `@@index([psychologist_id, type])` | | |

`professional_registry_check` (log de consulta CFP, TASK-10; **fonte autorizada: InfoSimples `cfp-cadastro` - ver ADR-0026**):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | FK `psychologist_profile`; ownership por `req.auth.id` via perfil do psicologo |
| `provider` | `String @default("infosimples")` | provedor da consulta |
| `cpf` | `String?` | CPF consultado, normalizado apenas com digitos |
| `registro` | `String?` | registro informado/consultado quando aplicavel |
| `uf` | `String?` | UF informada quando aplicavel |
| `found` | `Boolean @default(false)` | se a consulta retornou ao menos um resultado |
| `raw` | `Json?` | resposta do provedor real e resultados normalizados; nunca incluir `DOCUMENT_TOKEN` |
| `checked_at` | `DateTime @default(now())` | instante da consulta |
| `@@index([psychologist_id, checked_at])` | | |
| `@@index([cpf])` | | |

Complemento TASK-66 (2026-07-11): a tabela também registra decisões manuais do Admin sem migration nova. Para aprovação/rejeição manual, usar `provider="manual_admin"`, `found=true|false`, `checked_at` da decisão e `raw` com `source="manual_admin"`, admin responsável, dados conferidos, motivo/observação e snapshot anterior/próximo. `psychologist_profile.cfp_verified_at` continua reservado exclusivamente para evidência da API automática real; a aprovação canônica de produto é `psychologist_profile.crp_status="aprovado"`.

---

## Descoberta e relacionamento

`psychologist_favorite` (TASK-14):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | quem favoritou (qualquer usuário autenticado) |
| `psychologist_id` | `String` | alvo |
| `@@unique([user_id, psychologist_id])`, `@@index([psychologist_id])` | | |

Regra de domínio complementar (2026-07-05): `user_id` não pode ser igual a
`psychologist_id` para criação de favorito. Psicólogos podem favoritar outros
psicólogos, mas o próprio perfil/vídeo deve aparecer com coração desabilitado e
`favorited=false` nas leituras contextuais.

`psychologist_follow` (TASK-14): mesma forma de `psychologist_favorite` (seguir é distinto de favoritar; PRD/proto separam "Favoritos" e "Seguindo").

`contact_request` (clique/contato WhatsApp, TASK-16/20; KPI "Cliques em WhatsApp"):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String?` | paciente (pode ser anônimo logado) |
| `psychologist_id` | `String` | alvo |
| `channel` | `String @default("whatsapp")` | |
| `@@index([psychologist_id, createdAt])` | | métrica de conversão |

Regra: quando o usuário autenticado for o próprio psicólogo alvo (`user_id = psychologist_id`), o backend pode devolver
o `whatsapp_url` para permitir teste operacional do link, mas **não deve persistir `contact_request`**, emitir
`clique_whatsapp`, entrar no digest de conversões nem contabilizar em Analytics. Cliques anônimos ou de outros usuários
continuam sendo fonte real de conversão.

`profile_view_event` (analytics TASK-20 e notificacoes TASK-29B):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | perfil profissional visualizado; FK `user.id` |
| `viewer_id` | `String?` | usuario autenticado quando existir; nulo para visitante anonimo |
| `device_id` | `String?` | header `x-device` para deduplicar visitante anonimo sem identificar pessoa |
| `source` | `String @default("profile_page")` | origem operacional do evento; no MVP, perfil publico/canonico |
| `search_context_path` | `String?` | path sanitizado com somente parametros permitidos de busca/filtro quando `source="search_result"`; nulo para eventos legados ou sem contexto |
| `search_result_position` | `Int?` | posicao absoluta do card/video na lista de explorar quando `source="search_result"`; nulo para eventos legados ou sem posicao confiavel |
| `@@index([psychologist_id, createdAt])`, `@@index([psychologist_id, source, createdAt])`, `@@index([viewer_id, createdAt])`, `@@index([device_id, createdAt])` | | analytics por periodo, origem e anti-spam |

Regras: registrar apenas perfil publicado, nunca persistir/contabilizar/notificar visualizacao do proprio psicologo
autenticado (`viewer_id = psychologist_id`) e aplicar anti-spam de 6 horas por `viewer_id` ou `device_id`.
`visualizacao_perfil` gera notificacao apenas para psicologo com entitlement profissional ativo, sem expor identidade do
visitante.

Complemento 2026-07-11: impressoes reais em resultados de busca/listagem usam o mesmo modelo com
`source="search_result"` para alimentar o contador **Resultados de busca** no Admin. Aberturas reais do perfil continuam
usando `source="profile_page"` e todas as metricas de visualizacao de perfil devem filtrar essa origem para nao misturar
impressao de resultado com visita ao perfil. Impressoes de busca nao disparam notificacao `visualizacao_perfil` e tambem
nao contabilizam autoimpressao do proprio psicologo.

Complemento 2026-07-16: as impressoes `source="search_result"` tambem alimentam a regra de cold start do ranking publico de psicologos. Para psicologos com assinatura profissional/cortesia ativa, a exposicao minima e contada desde `professional_subscription.grant_started_at ?? professional_subscription.createdAt`; o profissional permanece como novato ate ter pelo menos 30 dias de camada profissional e 500 impressoes de busca/listagem ou 30 visualizacoes qualificadas de video. Nao ha backfill, estimativa ou evento simulado para essa regra.

Complemento 2026-07-31: impressoes novas de `source="search_result"` podem gravar
`search_result_position` com a posicao absoluta do card/video na pagina de explorar. O Admin usa
apenas eventos reais com esse campo preenchido para calcular a posicao media do video no periodo e
comparar com a janela anterior; eventos legados permanecem sem backfill e aparecem como **Sem base**
quando nao houver posicao confiavel.

Complemento 2026-08-02: o Analytics privado do psicologo tambem usa impressoes reais
`source="search_result"` no periodo selecionado para preencher `metrics.search_results` e
`presentation_video.metrics.search_results_from_video`. A metrica fica disponivel no contrato
privado e no contador geral **Resultados de busca**, sem backfill, sem estimativa e sem misturar impressoes de busca com visitas de perfil `source="profile_page"`.

Complemento 2026-08-02: impressoes novas de `source="search_result"` podem gravar
`search_context_path`, sanitizado pela allowlist de parametros de busca/filtro ja usada em
`important_action_event.path`. O Analytics privado do psicologo usa esse campo para listar ate 5
principais termos pesquisados que exibiram o video nos resultados de busca. Eventos legados sem
`search_context_path` nao recebem backfill e ficam fora da lista de termos, sem inventar dados.

Complemento 2026-08-02: no Analytics privado do psicologo, `source="search_result"` representa
apenas exibicoes vindas de **Minha Busca**/busca filtrada. Exibicoes sem parametros de filtro
pertencem ao Explorar e nao devem ser persistidas nem contabilizadas nessa leitura privada. O campo
legado `presentation_video.search_terms` continua no contrato por compatibilidade, mas a UI passa a
exibi-lo como filtros pesquisados: cada item deriva dos filtros internos permitidos no
`search_context_path` (`specialty`, `service`, `modality`, `approach`, `target_audience`,
localizacao, demograficos e flags como `available_today`, `more_experienced` e `verified`), com
rotulo resolvido por catalogo quando existir. Nao ha dependencia de termo textual livre, backfill ou
redistribuicao de eventos do Explorar.


`profile_video_watch_session` (analytics do vídeo de apresentação, extensão da TASK-20):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | FK `user.id` do psicólogo dono do perfil; ownership no analytics por `req.auth.id` |
| `viewer_id` | `String?` | usuário autenticado que assistiu, quando existir; anônimos ficam nulos |
| `session_key` | `String` | identificador efêmero por sessão do navegador; `@@unique([psychologist_id, session_key])` consolida heartbeats sem duplicar visualização |
| `video_url` | `String?` | URL do vídeo vigente no momento do evento para auditoria básica; não substitui `psychologist_profile.video_url` |
| `duration_seconds` | `Int @default(0)` | duração arredondada informada pelo player |
| `watched_seconds` | `Int @default(0)` | segundos únicos assistidos na sessão, sem simular tempo não reproduzido |
| `max_position_seconds` | `Int @default(0)` | maior posição alcançada no vídeo |
| `replay_count` | `Int @default(0)` | quantidade de retornos/replays detectados na mesma sessão |
| `completed` | `Boolean @default(false)` | verdadeiro quando o usuário chega ao fim ou ao marco equivalente de 100% |
| `milestone_25`, `milestone_50`, `milestone_75`, `milestone_100` | `Boolean @default(false)` | retenção por marcos, suficiente para gráfico agregado sem capturar cada segundo |
| `retention_buckets` | `Json?` | lista de buckets internos de 5% alcançados (`[5,10,...,100]`), calculada pelo backend a partir da maior posição/duração para gerar curva estimada sem registrar evento por segundo |
| `last_event_at` | `DateTime @default(now())` | última atualização recebida para exibir recência dos dados |
| `@@index([psychologist_id, createdAt])`, `@@index([psychologist_id, last_event_at])`, `@@index([viewer_id, createdAt])` | | consultas de analytics por período e auditoria |

Regra: sessão de vídeo autenticada do próprio psicólogo no próprio perfil (`viewer_id = psychologist_id`) não deve ser
persistida nem entrar nas métricas de Analytics. Visitantes anônimos não podem ser associados com segurança ao dono do
perfil e seguem contabilizados como anônimos.

Complemento 2026-08-02: o contrato privado do Analytics do psicologo expoe
`presentation_video.metrics.total_watch_seconds` como a soma real de `watched_seconds` das sessoes
qualificadas do video vigente e `presentation_video.metrics.completed_views` como a quantidade de
sessoes que chegaram ao bucket/marco de 100%. Esses campos alimentam os blocos **Tempo total
assistido** e **Assistiram completo** antes da retencao, sem criar schema novo, backfill ou
estimativa.

`content_video_watch_session` (TASK-75, analytics de retenção de vídeo em posts/respostas de comunidade):

| Campo | Tipo | Notas |
|---|---|---|
| `target_type` | `String` | `"post"` ou `"reply"`; permite reutilizar a coleta para vídeos no corpo do post e em respostas com mídia. |
| `target_id` | `String` | ID do alvo canônico de consumo; igual a `post_id` quando `target_type="post"` e igual a `reply_id` quando `target_type="reply"`. |
| `post_id` | `String?` | FK `community_post.id`; sempre preenchido para alvo `post` e também para respostas quando disponível para agregação por thread. |
| `reply_id` | `String?` | FK `post_reply.id`; preenchido somente para alvo `reply`. |
| `community_id` | `String` | FK `community.id`, derivada do post/thread para filtros e dashboards Admin. |
| `viewer_id` | `String?` | usuário autenticado que assistiu, quando existir; visitantes anônimos ficam nulos. |
| `visitor_id` | `String` | identificador anônimo estável do visitante, reutilizado da captura pública de analytics. |
| `session_id` | `String` | identificador da sessão do navegador. |
| `session_key` | `String` | chave idempotente por alvo+sessão; `@@unique([target_type, target_id, session_key])` consolida heartbeats sem duplicar visualização. |
| `video_url` | `String?` | URL do vídeo vigente no momento do evento para auditoria básica; não substitui o registro de mídia do conteúdo. |
| `duration_seconds` | `Int @default(0)` | duração arredondada informada pelo player. |
| `watched_seconds` | `Int @default(0)` | segundos únicos assistidos na sessão, sem simular tempo não reproduzido. |
| `max_position_seconds` | `Int @default(0)` | maior posição alcançada no vídeo. |
| `replay_count` | `Int @default(0)` | quantidade de retornos/replays detectados na mesma sessão. |
| `completed` | `Boolean @default(false)` | verdadeiro quando o usuário chega ao fim ou ao marco equivalente de 100%. |
| `milestone_25`, `milestone_50`, `milestone_75`, `milestone_100` | `Boolean @default(false)` | retenção por marcos, suficiente para gráfico agregado sem capturar cada segundo. |
| `retention_buckets` | `Json?` | lista de buckets internos de 5% alcançados (`[5,10,...,100]`), calculada pelo backend a partir da maior posição/duração. |
| `last_event_at` | `DateTime @default(now())` | última atualização recebida para exibir recência dos dados. |
| `@@index([target_type, target_id, createdAt])`, `@@index([community_id, createdAt])`, `@@index([viewer_id, createdAt])`, `@@index([post_id, createdAt])`, `@@index([reply_id, createdAt])`, `@@index([last_event_at])` | | consultas de analytics por conteúdo, comunidade, usuário e recência. |
| `@@map("content_video_watch_sessions")` | | Tabela nova de analytics first-party para vídeos de conteúdo. |

Regras: `content_video_watch_session` é exclusivo para consumo de mídia de vídeo em posts/respostas de comunidade. Não registra texto do post, comentários, payload de formulário, IP bruto, user-agent bruto, token, query sensível ou conteúdo de WhatsApp. Não há backfill histórico. Autovisualização autenticada do autor do conteúdo deve ser excluída das métricas; a preferência V1 é não persistir essa sessão. Retenção de conteúdo não deve ser inferida de `page_view_event.duration_seconds`.

`content_attention_session` (complemento 2026-07-29, atenção real em posts/respostas de comunidade):

| Campo | Tipo | Notas |
|---|---|---|
| `target_type` | `String` | `"post"` ou `"reply"`; alvo autoral do psicólogo que recebeu atenção no feed/detalhe. |
| `target_id` | `String` | ID canônico do post ou da resposta. |
| `post_id` | `String?` | FK `community_post.id`; preenchido para posts e para respostas quando disponível para agregação por thread. |
| `reply_id` | `String?` | FK `post_reply.id`; preenchido somente para alvo `reply`. |
| `community_id` | `String` | FK `community.id`, derivada do alvo. |
| `psychologist_id` | `String` | autor psicólogo que recebeu a atenção; facilita agregação Admin sem inferência posterior. |
| `viewer_id` | `String?` | usuário autenticado que viu o conteúdo, quando existir; anônimos ficam nulos. |
| `visitor_id`, `session_id`, `session_key` | `String` | identidade first-party e chave idempotente por alvo+sessão (`@@unique([target_type, target_id, session_key])`). |
| `source_path` | `String?` | caminho sanitizado em que a atenção foi medida, sem query sensível. |
| `attention_seconds` | `Int @default(0)` | segundos acumulados em que o card/conteúdo esteve visível com aba ativa; heartbeats atualizam pelo maior valor recebido. |
| `last_event_at` | `DateTime @default(now())` | última atualização recebida. |
| `@@index([target_type, target_id, createdAt])`, `@@index([community_id, createdAt])`, `@@index([psychologist_id, createdAt])`, `@@index([viewer_id, createdAt])`, `@@index([post_id, createdAt])`, `@@index([reply_id, createdAt])`, `@@index([last_event_at])` | | consultas Admin por período, psicólogo, conteúdo e recência. |
| `@@map("content_attention_sessions")` | | Tabela first-party para tempo real de atenção em conteúdo comunitário. |

Regras: a coleta usa `IntersectionObserver`, `document.visibilityState` e foco da janela no frontend; não conta aba em segundo plano/minimizada ou conteúdo fora do viewport. Um card conta como visível quando atinge 35% do card ou 160px de altura visível. O backend não persiste autovisualização autenticada do próprio autor psicólogo, não registra texto/conteúdo do post, IP bruto, user-agent bruto, payload sensível ou WhatsApp e não faz backfill histórico. Essa fonte sustenta a Visibilidade por tempo no Admin.

`visitor_session` (analytics admin, TASK-47):

| Campo | Tipo | Notas |
|---|---|---|
| `visitor_id` | `String` | identificador anonimo estavel do visitante, reutilizado da captura publica de analytics |
| `session_id` | `String` | identificador da sessao do navegador; `@@unique([visitor_id, session_id])` torna o upsert idempotente |
| `user_id` | `String?` | usuario autenticado quando houver token valido; anônimo fica nulo |
| `device_type` | `String @default("unknown")` | somente `"mobile" \| "tablet" \| "desktop" \| "unknown"` |
| `os` | `String?` | normalizado simples; nunca user-agent bruto |
| `browser` | `String?` | normalizado simples; nunca user-agent bruto |
| `viewport_width`, `viewport_height` | `Int?` | dimensoes normalizadas do viewport, quando disponiveis |
| `first_seen_at`, `last_seen_at` | `DateTime @default(now())` | janela de agregacao de sessoes e recencia |
| `@@index([device_type, createdAt])`, `@@index([user_id, createdAt])`, `@@index([last_seen_at])` | | agregacoes admin por periodo, dispositivo e usuario autenticado |

Regra: a rota publica de analytics pode receber dados normalizados de dispositivo, mas nao deve persistir IP bruto,
user-agent bruto ou payload sensivel novo. Payloads antigos de localizacao continuam validos; sem `session_id`, a rota
nao cria `visitor_session` e segue processando localizacao quando aplicavel.

Complemento TASK-81 (2026-07-25): os relatorios Admin de sistema operacional usam somente `visitor_session.os` normalizado combinado com `visitor_session.device_type`. Categorias de relatorio: Android, iOS, iPadOS, Windows, macOS, Outros e Nao identificado. iPadOS pode ser derivado quando `device_type="tablet"` e o `os` capturado vier como `ios` ou `macos`; Linux/ChromeOS/valores nao mapeados entram em Outros. Nao persistir versao exata, modelo do aparelho nem user-agent bruto, e nao criar backfill para sessoes historicas sem `os`.

Complemento TASK-85 (2026-07-27): o dashboard Admin de pacientes expõe `anonymous_conversion` derivado apenas de `user.createdAt`, `page_view_event` e `visitor_session`. A coorte vigente é backward: `user.role="paciente"` cadastrado no período selecionado. Para cada paciente, a leitura busca pelo mesmo `visitor_id` eventos/sessões anteriores ou simultâneos ao cadastro, aceitando somente registros sem usuário ou do próprio paciente. Visitantes anônimos em geral e usuários `role="psicologo"` não entram no denominador deste bloco; análises forward de visitantes pertencem ao Admin de tráfego/outra página. Não há novo schema, backfill, mock, identificação cross-device, IP bruto ou user-agent bruto nessa métrica.

---

## Avaliações

`professional_review` (TASK-17/19; PRD §11, fluxograma 19.2/19.4):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | alvo |
| `author_id` | `String` | usuário autor |
| `rating` | `Int` | 1..5 (validar faixa) |
| `comment` | `String?` | |
| `response` | `String?` | resposta do psicólogo (PRD: "Resposta do profissional") |
| `responded_at` | `DateTime?` | |
| `status` | `String @default("publicada")` | `"publicada" \| "oculta"` (moderação/fraude — PRD §18 risco) |
| `@@unique([psychologist_id, author_id])` | | 1 avaliação por par usuário/psicólogo; não exige contato prévio nem Plano Profissional |
| `@@index([psychologist_id, status])` | | agregação alimenta `psychologist_profile.rating_avg/count` (TASK-19) |

Regra vigente revalidada em 2026-06-26: qualquer usuário autenticado pode criar avaliação para um psicólogo público real pela rota canônica `/api/private/user/reviews*`, sem exigir contato WhatsApp/`contact_request` e sem exigir Plano Profissional ou cortesia manual do alvo. Mantêm-se: psicólogo alvo existente/publicado, bloqueio de autoavaliação, 1 avaliação por par usuário/psicólogo e validação de nota/depoimento. A autogestão do psicólogo em `/api/private/psychologist/reviews` continua própria do psicólogo e pode manter regras específicas de produto/entitlement quando documentadas na respectiva task.

---

## Comunidade

`community` (TASK-22/25):

| Campo | Tipo | Notas |
|---|---|---|
| `name` | `String` | |
| `slug` | `String @unique` | namespace canônico (ver "Convenção de rotas") |
| `active` | `Boolean @default(true)` | controla disponibilidade publica sem apagar conteudo, seguidores ou auditoria |
| `deactivated_at` | `DateTime?` | data da ultima desativacao administrativa; volta a `null` na reativacao |
| `description` | `String?` | |
| `category` | `String?` | categoria de curadoria; categorias persistidas do catálogo ativo: `Ansiedade`, `Relacionamentos`, `Autocuidado`, `Depressão`, `TDAH`. Nomes públicos revalidados em 2026-07-01: `Ansiedade em Equilíbrio`, `Relacionamentos com Propósito`, `Autocuidado em Pequenos Passos`, `Depressão: Redescobrindo a Vida`, `TDAH: Encontrando seu Ritmo`. `Mulheres em Foco` e `Luto e Ressignificação` foram removidas das listas públicas por soft delete. |
| `members_count` | `Int @default(0)` | denormalizado para o card |
| `avatar_url` | `String?` | imagem/avatar público da comunidade usado para identidade visual; quando ausente, a UI usa iniciais e fallback azul |
| `visual_primary_color` | `String?` | cor principal cacheável da comunidade em HEX, derivada do avatar quando disponível |
| `visual_primary_dark_color` | `String?` | variação escura da cor principal para gradiente e contraste |
| `visual_soft_color` | `String?` | variação clara da cor principal para fundo do avatar/chips |
| `visual_text_color` | `String?` | cor de texto/initials com contraste sobre `visual_soft_color` |
| `visual_gradient_color` | `String?` | variação clara usada como apoio radial próximo ao avatar |
| `@@index([slug])`, `@@index([slug, active, deleted])`, `@@index([active, deleted])`, `@@index([category, deleted])` | | leitura publica filtrada por disponibilidade e gestao admin |

Complemento 2026-07-16: a desativacao administrativa de comunidades usa `community.active=false` e `deactivated_at`, nao soft delete. Consultas publicas de comunidades, posts, salvamentos, publicacoes de psicologos e ranking publico passam a filtrar `active=true`; o Admin continua listando a comunidade para auditoria e reativacao. A acao e auditada em `admin_activity_log` com area `dados` e acoes `community_deactivated`/`community_reactivated`.

Complemento 2026-07-15: a configuracao administrativa de identidade visual passa a expor somente `visual_primary_color` como campo editavel. `visual_primary_dark_color`, `visual_soft_color`, `visual_text_color` e `visual_gradient_color` permanecem no schema como campos derivados/cacheaveis por compatibilidade com contratos existentes, mas nao sao mais configuracoes independentes. O backend deriva esses tons a partir de `visual_primary_color`, e a UI publica usa o mesmo principio para o header suave da comunidade.

Governança: comunidades são criadas/curadas apenas por administradores da plataforma em fluxo administrativo futuro; usuários finais não têm endpoint de criação direta. Usuários podem apenas registrar `community_suggestion`, que fica pendente para análise da equipe. Moderadores de comunidades também serão administradores da plataforma, não usuários comuns ou mentores.

Complemento TASK-52 (2026-07-09): regras exibidas dentro da comunidade deixam de ser hardcoded e passam a ser persistidas em `community_rule`, editáveis somente pelo Admin.

`community_rule`:

| Campo | Tipo | Notas |
|---|---|---|
| `community_id` | `String` | relação obrigatória com `community`, cascade em exclusão física |
| `title` | `String` | título curto da regra |
| `description` | `String` | texto exibido na comunidade |
| `position` | `Int @default(0)` | ordenação controlada pelo Admin |
| `active` | `Boolean @default(true)` | regras inativas não aparecem no produto |
| `deleted` / `deleted_at` | `Boolean` / `DateTime?` | remoção no Admin é soft delete |
| `@@index([community_id, active, position])`, `@@index([community_id, deleted, position])` | | leitura pública e gestão admin |

Backfill canônico TASK-52 para comunidades existentes: `Respeito e empatia`, `Sem dados pessoais`, `Proibido conteúdo nocivo`, `Psicólogos não fazem atendimento` e `Para atendimento, use o WhatsApp`. O detalhe público/privado de comunidade (`GET /api/private/community/:slug`) deve retornar apenas regras `active=true` e `deleted=false`, ordenadas por `position`, para substituir a copy hardcoded na interface.

`community_suggestion` (TASK-22, "Sugerir Comunidade"; complemento TASK-149 Admin):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | autor |
| `block_id` | `String?` | bloco administrativo de demanda; nullable para compatibilidade com todas as sugestões já recebidas |
| `theme` | `String` | tema sugerido |
| `status` | `String @default("pendente")` | `"pendente" \| "agrupada" \| "arquivada"` no fluxo Admin atual; valores legados `"aprovada"`/`"rejeitada"` não devem quebrar leituras |
| `@@index([status])`, `@@index([block_id])`, `@@index([status, block_id])` | | leitura administrativa por status/bloco |

`community_suggestion_block` (TASK-149, blocos de demanda internos do Admin):

| Campo | Tipo | Notas |
|---|---|---|
| `title` | `String` | nome interno do agrupador de demanda |
| `description` | `String?` | notas internas do Admin |
| `status` | `String @default("monitorando")` | `"monitorando" \| "candidata" \| "convertida" \| "arquivada"` |
| `created_by_admin_id` | `String?` | admin criador; `SetNull` se admin for removido fisicamente |
| `community_id` | `String?` | comunidade real aberta futuramente; não é preenchido automaticamente nesta task |
| `@@index([status, deleted])`, `@@index([created_by_admin_id])`, `@@index([community_id])` | | gestão administrativa |

Complemento TASK-149 (2026-08-10): o usuário final continua apenas enviando `community_suggestion`; blocos são entidade interna do Admin para análise de demanda e não publicam comunidade automaticamente. Mover/arquivar sugestões e criar/atualizar blocos deve registrar auditoria em `admin_activity_log` com snapshots seguros.

`video_asset` / `video_assets` (TASK-163, plano de controle do Cloudflare Stream):

| Campo | Tipo | Notas |
|---|---|---|
| `owner_id` | `String` | dono autenticado; relação `user.video_assets`, cascade apenas em exclusão física de usuário |
| `provider` | `String @default("cloudflare_stream")` | provider técnico fechado da V1; não expor em DTO público |
| `provider_uid` | `String @unique` | UID privado no banco/backend; nunca é referência de domínio nem prova de autorização |
| `purpose` | `String` | `"profile_presentation" \| "community_post" \| "community_reply"` |
| `context_id` | `String?` | perfil para apresentação, slug da comunidade antes de criar post, ou ID do post para resposta |
| `status` | `String @default("uploading")` | `"uploading" \| "processing" \| "ready" \| "error" \| "canceled"` |
| `mime_type` / `size_bytes` | `String` / `BigInt` | declaração autorizada antes de provisionar TUS; tamanho também vai em `Upload-Length` |
| `duration_seconds` | `Float?` | duração derivada do provider após processamento |
| `width` / `height` | `Int?` | dimensões derivadas do provider após processamento |
| `upload_expires_at` | `DateTime` | expiração RFC3339 enviada ao provisionamento TUS e usada para fechar upload abandonado |
| `last_provider_sync_at` / `ready_at` | `DateTime?` | reconciliação limitada e momento em que o ativo ficou reproduzível |
| `error_code` | `String?` | classificação interna controlada; mensagem crua do provider não é persistida/exposta |
| `last_webhook_at` / `last_webhook_digest` | `DateTime?` / `String?` | idempotência do webhook autenticado, sem armazenar assinatura ou corpo bruto |
| `source_provider` | `String?` | TASK-165: `"cloudflare_r2"` somente em ativo criado pelo backfill; nulo nos uploads Stream normais |
| `source_reference` | `String?` | TASK-165: referência R2 observada antes da troca, preservada para auditoria/rollback; não é devolvida no playback |
| `source_thumbnail_reference` | `String?` | TASK-165: capa R2 observada antes da troca; preservada e nullable |
| `migration_key` | `String? @unique` | TASK-165: SHA-256 determinístico por finalidade/alvo/object key para deduplicação e retomada |
| `migrated_at` | `DateTime?` | TASK-165: preenchido somente após associação atômica da referência Stream |
| `deleted` / `deleted_at` | `Boolean` / `DateTime?` | cancelamento/aposentadoria lógica; TASK-181: pronto/substituído é retido sem exclusão física |
| `@@index([owner_id, purpose, deleted, createdAt])` | | histórico e limitação de provisionamentos por dono/finalidade |
| `@@index([status, deleted, updatedAt])` | | reconciliação/limpeza futura de estados |
| `@@index([context_id, purpose, deleted])` | | validação de associação ao contexto autorizado |

Contratos derivados:

- O banco não armazena URL TUS nem token de playback. Campos de conteúdo guardam a referência
  estável `/api/private/video-assets/:id/playback`; o `:id` é Lectum, não `provider_uid`.
- O JWT de playback Cloudflare é assinado e não criptografado; o UID pode ser observado ao
  decodificar o `sub`. Ele não é segredo e não concede acesso sem assinatura válida. Não devolver o
  UID como campo separado nem usá-lo como autorização.
- Ativo de perfil é associado automaticamente apenas quando o upload mais recente daquele dono
  chega a `ready`. Post/resposta só aceitam ativo `ready`, do mesmo autor, finalidade e contexto.
- Antes da chamada externa, uma linha transitória reserva atomicamente a cota do dono (três uploads
  abertos e vinte criações por hora). O UID definitivo substitui a referência de reserva antes que a
  URL TUS seja devolvida; reservas falhas são canceladas logicamente.
- Dono autenticado pode assistir ao próprio ativo pronto. Terceiros e visitantes anônimos recebem
  token somente quando a referência estiver em perfil publicado/ativo ou conteúdo publicado de
  comunidade ativa; Admin usa endpoint autenticado separado. Ativo sem associação pública retorna
  `404` para não revelar sua existência.
- Vídeos R2 anteriores e seus campos nullable continuam válidos. Não houve backfill, cópia, reset
  ou remoção de objeto no rollout da TASK-163. A TASK-165 adiciona uma operação manual: copia em
  lotes, associa somente depois de `ready`, preserva as referências de origem e nunca remove o
  objeto/capa R2.

`video_retention_record` / `video_retention_records` (TASK-181):

- Catálogo operacional independente de publicação e de exclusão de usuário, sem FK cascade.
- `identity_hash @unique`: SHA-256 do provider, namespace e chave do objeto; deduplicação,
  não autorização. `provider`, `storage_namespace`, `object_key` são apenas internos.
- `reason`: `legacy_r2_inventory`, `replaced` ou `removed`; não presume que o objeto é órfão.
- `retained_at`: primeira marcação; reexecução não altera essa data. `review_after DateTime?`
  é data opcional de revisão UTC, nunca expiração nem autorização de exclusão.
- `deletion_hold Boolean @default(true)`: bloqueio conservador, sem endpoint de liberação
  ou job destrutivo nesta entrega. `size_bytes BigInt?` e `source_etag String?` registram
  observação da origem; divergência não sobrescreve o inventário silenciosamente.
- Campos padrão id/deleted/deletedAt/createdAt/updatedAt; índices por provider/hold/revisão
  e por deleted/data/id. Listagem CLI pagina pelo hash único, não expõe chaves ou UIDs.
- Aposentadoria de vídeo Stream preserva estado deleted/canceled e autorização existente,
  mas não remove fisicamente cópias substituídas ou vídeos que já chegaram a ready.
- Acervo R2 é catalogado manualmente após migration, em dry-run/apply; não há movimentação
  de bytes, backfill no start ou restauração implícita. O cadastro não torna R2 privado.

`community_member` (seguir/participar, TASK-25; PRD "Comunidades seguidas"):

| Campo | Tipo | Notas |
|---|---|---|
| `community_id` | `String` | |
| `user_id` | `String` | |
| `@@unique([community_id, user_id])`, `@@index([user_id])` | | |

Complemento 2026-07-12: `community_member.createdAt` é o marco histórico fixo **Membro desde**. O vínculo nasce quando o usuário segue/entra na comunidade ou quando faz a primeira participação real nela por post/resposta sem vínculo anterior. Interações posteriores não recalculam essa data. Se uma base legada tiver post/resposta anterior ao vínculo, o backfill e a leitura administrativa devem preservar a menor data real de participação.

Complemento vigente em 2026-10-09 (TASK-23 / ADR-0581): o feed geral exige ao menos uma
resposta direta em vídeo de psicólogo verificado, não excluída e com mídia disponível
(Stream ready do autor/contexto; legado com referência pública válida). Filtrar antes
de contar e paginar; texto e vídeo próprio do post não habilitam. Comunidades continuam
exibindo posts sem respostas/vídeo. Destaque usa atividade profissional por resposta com
meia-vida de 14 dias, bônus por profissional distinto e engajamento complementar limitado;
não renova histórico por edição ou nova resposta. Contratos e schema permanecem iguais.

`community_post` (TASK-23/24/26/28; PRD §9, fluxograma 19.5):

| Campo | Tipo | Notas |
|---|---|---|
| `community_id` | `String` | |
| `author_id` | `String` | paciente ou psicólogo (ambos postam, proto separa só o layout) |
| `title` | `String` | título obrigatório; limite de produto/API: 100 caracteres |
| `content` | `String` | texto |
| `media_url` / `media_type` | `String?` | midia opcional em posts de psicologos aptos; `media_type` inicialmente `"video"` ou `"image"` e a URL deve vir do upload R2 em `/public/files/posts/media/` |
| `thumbnail_url` | `String?` | miniatura estatica opcional para posts com `media_type="video"`; gerada no navegador no upload/edicao e persistida como imagem publica do mesmo prefixo para Open Graph/social sharing |
| `media_items` | `community_post_media[]` | itens ativos do carrossel de imagens, ordenados por `position`; manter `media_url`/`media_type` como compatibilidade para a primeira midia ativa |
| `anonymous` | `Boolean @default(true)` | aplicável a posts de pacientes; `true` preserva o comportamento seguro de mascarar o autor como `Membro Anônimo #1234` com sufixo determinístico por `author_id`, estável entre posts/comunidades sem revelar identidade real; `false` permite mostrar nome/avatar do paciente |
| `status` | `String @default("publicado")` | `"publicado" \| "pendente" \| "removido" \| "bloqueado"`. Regra de auto-publicar vs moderar: **decisão de TASK-24** (registrar em ADR; default sugerido `publicado` com moderação reativa, pois PRD §16 lista moderação por IA só em V3). `bloqueado` é status interno para post raiz barrado pela moderação automática, visível somente no Admin e fora de feed público/notificações/interações públicas. |
| `edited_at` | `DateTime?` | preenchido quando o autor edita título, conteúdo ou mídia após publicação; usado apenas como metadado público `editado`, sem histórico completo no MVP |
| `upvotes_count` / `downvotes_count` / `replies_count` / `saves_count` | `Int @default(0)` | denormalizados para o feed |
| `@@index([community_id, status, createdAt])`, `@@index([author_id])` | | feed por comunidade ordenado por data |

DTOs do feed: `GET /api/private/community/feed/posts` é o contrato canônico do Feed da Comunidade agregado (posts de destaque de todas as comunidades), com filtros opcionais `search`, `community` e `scope="all"|"following"`; `scope="following"` depende de `community_member` (TASK-25), não deve inventar vínculo sem persistência e pode retornar `following_count` para diferenciar usuário sem comunidades seguidas de usuário com comunidades seguidas sem posts no filtro. `GET /api/private/community/:slug` retorna o detalhe da comunidade, contagem real de posts publicados e participação do usuário autenticado via `community_member`. `POST /api/private/community/:slug/members` e `DELETE /api/private/community/:slug/members` persistem seguir/parar de seguir a comunidade e atualizam `community.members_count`. `GET /api/private/community/:slug/posts` permanece como contrato de posts por comunidade para detalhe. `POST /api/private/community/:slug/posts/media` recebe multipart `media`, grava em `posts/media/` no storage R2 publico e retorna `{ media_url, media_type }`; `POST /api/private/community/:slug/posts` aceita `{ title, content, anonymous?, mediaUrl?, mediaType?, thumbnailUrl? }` e so persiste midia quando a URL veio desse prefixo publico permitido; `thumbnailUrl` so e mantido para video e deve vir do mesmo prefixo publico permitido. Além dos campos persistidos, ambos podem retornar metadados derivados para apresentação (`author.type_label`, `author.verified`, `author.featured_badge`, `author.whatsapp_url`, `featured_badge`, `media_url`, `media_type`, `thumbnail_url`, `highlighted_professional_reply`). O backend deve mascarar autores não psicólogos como `Membro Anônimo #1234` apenas quando `community_post.anonymous=true`, usando sufixo numérico determinístico por `author_id` para manter o mesmo alias público pseudônimo entre posts/comunidades sem expor nome, avatar ou perfil real; quando `anonymous=false`, deve exibir nome/avatar públicos do paciente. A busca por nome de autor deve respeitar anonimato: pacientes anônimos não entram nesse recorte por nome real. `media_url`/`media_type`/`thumbnail_url` do post devem refletir os campos persistidos em `community_post`; quando ausentes, retornam `null`. Quando existir carrossel de imagens, os DTOs tambem retornam `media_items` ordenado por `position`, mantendo fallback para a midia unica legada. O backend deve preencher `highlighted_professional_reply` somente com resposta direta ao post (`parent_reply_id=null`) feita por psicologo verificado e com mídia de vídeo válida; entre vídeos candidatos, vence o maior score de votos (`upvotes_count - downvotes_count * 0,6`) e respostas de texto não podem ocupar a prévia automática mesmo quando tiverem mais votos. Comentários de usuários comuns, psicólogos não verificados e respostas profissionais vinculadas a comentários de terceiros não entram nessa prévia automática de card. A partir da TASK-42, `highlighted_professional_reply` também expõe `parent_reply_id` e `parent_content` derivados de `post_reply.parent_reply`, sem migration, para manter compatibilidade com contextos em que a própria contribuição exibida é uma resposta profissional.

Complemento 2026-06-22: posts de comunidade passam a suportar carrossel de imagens em `community_post_media`.

- `community_post_media` guarda `post_id`, `media_url`, `media_type`, `thumbnail_url`, `position`, `deleted`, `deleted_at`, `created_at` e `updated_at`, com `@@index([post_id, position])` e relacao cascade com `community_post`. Em V1 o carrossel usa imagens e deixa `thumbnail_url=null`, mas o campo preserva compatibilidade caso videos multiparte sejam definidos futuramente.
- O carrossel aceita ate 10 imagens enviadas pelo upload real `POST /api/private/community/:slug/posts/media`; videos continuam como midia unica.
- `POST /api/private/community/:slug/posts` e `PUT /api/private/posts/:id` aceitam `mediaItems` com itens `{ mediaUrl, mediaType: "image", position? }` e validam que as URLs venham do prefixo publico permitido do storage.
- `community_post.media_url`/`media_type` permanecem como compatibilidade e refletem a primeira midia ativa; `thumbnail_url` acompanha videos; os DTOs passam a retornar tambem `media_items` ordenado por `position` com `thumbnail_url`.
- Edicao de post substitui o conjunto anterior do carrossel com soft delete dos itens antigos; remocao usa `mediaItems:null` e/ou `mediaUrl:null`/`mediaType:null`.

Complemento TASK-163/2026-09-12: imagens e carrosséis continuam no R2. Vídeo único usa sempre
upload TUS direto e `community_post.media_url` recebe a referência interna de um `video_asset`
pronto, do autor e do contexto da comunidade; `thumbnail_url=null`, pois a capa assinada é derivada
no playback. O backend continua aceitando as URLs R2 legadas durante o rollout.

Complemento 2026-09-12: a exceção temporária da TASK-173 está encerrada para
`community_post`. Novos vídeos de post sempre usam Cloudflare Stream; os transportes R2 de post
(single/multipart) permanecem somente para imagens e recusam vídeo com erro público seguro. URLs R2
legadas em posts continuam legíveis e são migradas pelo comando seguro da TASK-165, sem apagar
origem ou miniatura.

Complemento TASK-176 (2026-09-08): o render social owner-only resolve videos de posts pelo primeiro
`community_post_media` ativo quando houver carrossel/colecao retornada no post; o fallback legado
`community_post.media_url`/`media_type` permanece valido. A autorizacao publica de playback de
`video_asset` com `purpose="community_post"` e a deteccao de ativo anexado tambem consideram
`community_post_media` ativo para nao invalidar videos ja associados fora do campo legado.

Complemento 2026-06-21: na comunidade, `author.verified` para psicologos considera `cfp_verified_at` preenchido **ou** cortesia administrativa ativa (`professional_subscription.source="admin_grant"` com entitlement profissional ativo). A URL derivada `author.whatsapp_url` deve ser exposta para posts e respostas de qualquer psicologo com WhatsApp publico cadastrado, inclusive no plano gratuito, sem depender de selo ou assinatura profissional. `highlighted_professional_reply` e flags como `has_verified_professional_reply` passam a tratar cortesia administrativa ativa como equivalencia publica de psicologo verificado.

Complemento 2026-07-26: posts raiz de pacientes classificados como `block` ou `safety_hold` pela moderacao textual deterministica passam a ser persistidos como `community_post.status="bloqueado"` para auditoria e detalhe protegido no Admin. Esses registros nao entram nos endpoints publicos/privados de feed/detalhe, nao geram notificacao de nova postagem e nao devem receber interacoes publicas. Respostas/comentarios bloqueados continuam snapshot-only em `content_moderation_event` ate existir status proprio em `post_reply`.

`post_reply` (comentários e respostas, TASK-26; PRD distingue comentário/resposta → árvore de 1 nível):

| Campo | Tipo | Notas |
|---|---|---|
| `post_id` | `String` | |
| `author_id` | `String` | |
| `parent_reply_id` | `String?` | null = comentário; preenchido = resposta a um comentário |
| `title` | `String?` | título opcional para resposta profissional em destaque |
| `content` | `String` | texto opcional quando ha midia valida; persistir string vazia para comentarios somente com midia |
| `media_url` / `media_type` | `String?` | mídia opcional em respostas; `media_type` inicialmente `"video"` ou `"image"` |
| `thumbnail_url` | `String?` | miniatura estatica opcional para respostas com `media_type="video"`; usada em Open Graph de threads e gerada no navegador pelo mesmo fluxo de upload |
| `edited_at` | `DateTime?` | preenchido quando o autor edita texto ou midia do comentario/resposta; usado como metadado publico `editado`, sem historico completo no MVP |
| `hidden_from_profile` | `Boolean @default(false)` | TASK-295: profissional autor pode ocultar/reexibir apenas nas publicacoes do perfil; discussao/reels permanecem disponiveis. Flag retornada somente na propria lista privada de respostas. |
| `upvotes_count` / `downvotes_count` | `Int @default(0)` | denormalizados para ranking de respostas e prévia profissional; downvote usa penalidade leve no score, sem exibir contagem pública |
| `@@index([post_id, parent_reply_id, createdAt])`, `@@index([author_id])` | | paginação por âncora (TASK-26) e seleção por autor |

Contratos da tela interna do post (TASK-26):

- `GET /api/private/posts/:id` retorna `post`, comunidade, autor mascarado quando `anonymous=true`, voto atual do usuário (`current_user_vote`), estado salvo (`saved`) e metadado `edited_at` quando houver edição posterior.
- `PUT /api/private/posts/:id` recebe `{ title, content, mediaUrl?, mediaType?, mediaItems? }`, exige autor autenticado do post, atualiza somente titulo/conteudo/midia e preenche `edited_at`; comunidade, autoria, anonimato e status sao imutaveis pelo fluxo de edicao. Midia nova so e aceita quando a URL vem do upload R2 permitido; carrossel usa `mediaItems` com ate 10 imagens, videos continuam como midia unica, e remocao usa `mediaItems:null` e/ou `mediaUrl:null`/`mediaType:null`.
- `GET /api/private/posts/:id/replies?page&limit` retorna comentarios de primeiro nivel paginados e descendentes hidratados ate a profundidade visual vigente, com `current_user_vote` por resposta. A ordenacao de irmaos dentro de cada arvore segue: maior score de votos (`upvotes_count - downvotes_count * 0,6`), melhor posicao de mentor/psicologo na comunidade quando houver ranking aplicavel, e comentario mais recente.
- Os DTOs de comentario/resposta da tela interna retornam `is_post_author`; quando o autor do post publicou anonimamente e ele mesmo comenta ou responde dentro da thread, o backend mascara essa autoria com o mesmo alias `Membro Anônimo #XXXX` derivado de `author_id`, sem expor nome/avatar reais em replies ou notificações. O frontend usa `is_post_author` para exibir o metadado `Autor · há...` antes do horario.
- `POST /api/private/posts/:id/replies/media` recebe multipart `media` e retorna `{ media_url, media_type }`; permitido apenas para psicologos com CFP verificado e Plano Profissional ativo, ou psicologos com cortesia administrativa ativa (`professional_subscription.source="admin_grant"`).
- Para respostas com midia grande, o frontend deve usar o fluxo aditivo multipart de resposta (`/api/private/posts/:id/replies/media/multipart/initiate`, `/part`, `/complete` e abort best-effort) com partes pequenas, mantendo o mesmo prefixo publico `/public/files/posts/media/` e o mesmo contrato final `{ media_url, media_type }`. Esse fluxo evita requests monoliticos grandes ao backend e nao altera o payload de criacao da resposta.
- `POST /api/private/posts/:id/replies` recebe `{ content?, parentReplyId?, mediaUrl?, mediaType?, thumbnailUrl? }` e exige pelo menos texto ou midia valida; `parentReplyId` pode apontar para comentario/resposta ativa do mesmo post, preservando a arvore hierarquica, e midia/thumbnail so sao aceitos quando originados do upload permitido.
- `PUT /api/private/posts/:id/replies/:replyId` recebe `{ content?, mediaUrl?, mediaType?, thumbnailUrl? }`, exige autor autenticado da resposta/comentario e atualiza texto e/ou midia; deve permanecer pelo menos texto ou midia valida apos a edicao; autoria, post e hierarquia permanecem imutaveis. Quando `mediaUrl` e `mediaType` sao enviados com URL publica originada do upload permitido (`/public/files/posts/media/`), substitui a midia da resposta; `thumbnailUrl` e persistido apenas para video; quando ambos sao `null`, remove a midia atual.
- `DELETE /api/private/posts/:id/replies/:replyId` exige autor autenticado e remove a resposta/comentario e sua subarvore. Se o autor for psicologo, pode excluir a qualquer momento; se o autor nao for psicologo, a exclusao e bloqueada quando a subarvore ativa ja contem contribuicao de psicologo, preservando a mesma regra de protecao usada em posts de pacientes com respostas profissionais.
- `POST /api/private/posts/:id/vote` recebe `{ value: 1|-1, replyId? }`; repetir o mesmo voto remove o voto. Downvotes atualizam contadores denormalizados de posts e comentarios para ranking interno, mas não devem ser exibidos como número público nem gerar item na central de notificações.
- `POST /api/private/posts/:id/save` e `DELETE /api/private/posts/:id/save` persistem salvos via `post_save` e mantêm `saves_count`.
- `POST /api/private/posts/:id/share` e `POST /api/private/posts/:id/replies/:replyId/share` persistem compartilhamentos aceitos via `post_share` apos sucesso de `navigator.share` ou clipboard no frontend. A rota usa `optionalAuth`, aceita `{ channel?: "clipboard"|"web_share", replyId? }`, deduplica por 1 hora por usuario/dispositivo e nao notifica o proprio autor. Na TASK-42, video-respostas profissionais continuam usando essa mesma rota de reply share apos Web Share API ou fallback de link; clicar em `Redes sociais` antes da conclusao da folha nativa nao grava contagem. A Web Share API nao expoe qual app foi escolhido dentro da folha do celular, entao nao ha rastreamento confiavel de clique especifico no Instagram.
- Complemento TASK-42 (2026-08-22/2026-08-23): `GET /api/private/posts/:id/share-artifact`, `POST /api/private/posts/:id/share-artifact`, `GET /api/private/posts/:id/replies/:replyId/share-artifact` e `POST /api/private/posts/:id/replies/:replyId/share-artifact` controlam cache temporario do arquivo social com arte. A leitura reaproveita arte ja preparada; o upload exige usuario autenticado e aceita somente arquivo de video gerado no fluxo real de publicacao/compartilhamento. O cache e aquecido em background apos publicacao/edicao de post com video profissional ou criacao bem-sucedida de resposta profissional com video e continua podendo ser criado sob demanda quando faltar no primeiro share. Novos artefatos expiram em 7 dias; leituras `GET` nao renovam o prazo, e apenas `post_share.shared=true` renova por mais 7 dias.
- `POST /api/private/posts/:id/report` e `POST /api/private/posts/:id/replies/:replyId/report` registram denuncia reativa com motivo e descricao opcional, sem remocao automatica do conteudo; o alvo fica normalizado em `post_report.target_type`/`target_id` para triagem/admin futuro.

Complemento TASK-163: novos vídeos de resposta podem usar referência interna de `video_asset`
`ready`, pertencente ao autor, com `purpose="community_reply"` e `context_id` igual ao post. A capa
é emitida de forma assinada no playback e não é persistida em `thumbnail_url`; objetos R2 antigos
seguem aceitos. Remover o conteúdo e remover o ativo são operações separadas para não apagar um
vídeo ainda associado por engano.

Complemento 2026-09-12: a exceção temporária da TASK-173 está encerrada para
`community_reply`. Novos vídeos de comentários/respostas sempre usam Cloudflare Stream; os
transportes R2 de resposta (single/multipart) permanecem somente para imagens e recusam vídeo com
erro público seguro. URLs R2 legadas em respostas continuam legíveis e são migradas pelo comando
seguro da TASK-165, sem apagar origem ou miniatura.

Complemento 2026-07-01: autoações autenticadas do autor sobre o próprio `community_post` ou
`post_reply` (comentar no próprio post/comentário, upvote ativo, salvamento ou compartilhamento do
próprio conteúdo) não devem criar `notification`, não aparecem em `/app/notificacoes` e não
enviam push imediato. Para pacientes, o digest push `community_evening_digest` também deve excluir
posts de autoria do próprio destinatário para que engajamento gerado no próprio post não vire push
do navegador. Autores anônimos continuam sendo identificados internamente por `author_id` para essa
regra, sem expor identidade na central.

Acompanhamento de comentarios do usuario em `GET /api/private/posts/mine?type=replies`: cada item de comentario retorna metadados derivados `replies_received_count`, `saves_count` e `has_verified_professional_reply`; a flag profissional deve ser calculada apenas por respostas diretas ativas daquele comentario especifico feitas por outro psicologo verificado, sem considerar respostas do proprio autor, respostas ao post principal nem respostas de outras arvores. `current_user_vote` e `saved` seguem derivados de `post_vote`/`post_reply_save` para alimentar a barra padrao de interacao. Comentarios diretos ao post usam `community_post.title` como contexto; respostas a comentarios usam `parent_reply.content`.

`post_vote` (PRD §9 regras: 1 voto/usuário, alteração permitida, downvote não público):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | |
| `post_id` | `String?` | alvo post… |
| `reply_id` | `String?` | …ou reply (exatamente um preenchido) |
| `value` | `Int` | `1` (upvote) ou `-1` (downvote) |
| `@@unique([user_id, post_id])`, `@@unique([user_id, reply_id])`, `@@index([post_id])` | | upsert para alterar voto; downvotes nunca expostos individualmente |

`post_report` (denuncias reativas de posts comunitarios; base de entrada para moderacao/admin futuro):

| Campo | Tipo | Notas |
|---|---|---|
| `post_id` | `String` | post denunciado; sempre preenchido para escopo da comunidade e join com o conteudo principal |
| `reply_id` | `String?` | comentario/resposta denunciado quando a denuncia nao for do post principal |
| `target_type` | `String @default("post")` | alvo normalizado para fila de moderacao: `"post" | "reply"` |
| `target_id` | `String` | id normalizado do alvo: `post_id` para post, `reply_id` para reply |
| `reporter_id` | `String` | usuario autenticado que denunciou |
| `reason` | `String` | motivo informado pelo fluxo de denuncia; valores aceitos no backend: `spam`, `abuse`, `self_harm`, `privacy`, `other` |
| `description` | `String?` | detalhe opcional, limitado pelo backend |
| `status` | `String @default("pendente")` | fila de triagem futura: `"pendente" | "em_analise" | "resolvida" | "rejeitada"`; denuncia nao remove conteudo automaticamente |
| `@@unique([target_type, target_id, reporter_id])`, `@@index([target_type, target_id, status])`, `@@index([status, createdAt])`, `@@index([reporter_id, createdAt])` | | uma denuncia ativa por usuario/alvo; reenvio atualiza motivo, descricao e volta status para `pendente` |

Complemento 2026-06-29: o painel administrativo ainda e reservado/futuro e nao deve ser criado na audiencia `user`; a preparacao desta etapa e persistir denuncias com alvo normalizado e unicidade transacional para que uma futura audiencia admin consiga listar/tria-las sem migrar dados historicos.

`content_moderation_event` / `content_moderation_events` (TASK-74, moderação textual determinística de pacientes):

| Campo | Tipo | Notas |
|---|---|---|
| `target_type` | `String` | `"community_post" | "post_reply" | "submitted_post" | "submitted_reply"`; posts raiz bloqueados/segurados a partir de 2026-07-26 usam `community_post` com registro interno `status="bloqueado"`; snapshots legados e respostas bloqueadas podem usar `submitted_*` sem conteudo publico persistido |
| `target_id` | `String?` | id de `community_post`/`post_reply` quando `allow_sensitive`; id de `community_post.status="bloqueado"` para post raiz bloqueado/segurado; `null` quando o evento for snapshot-only antes da publicacao |
| `community_id` | `String?` | FK opcional para `community`, `onDelete: SetNull` |
| `author_id` | `String` | FK para `user`; V1 aplica regras automáticas apenas quando `user.role="paciente"` |
| `decision` | `String` | `"allow_sensitive" | "block" | "safety_hold"`; `allow` não gera evento |
| `categories` | `Json` | lista de categorias internas: `external_link`, `sexual_health`, `explicit_sexual`, `minor_sexual_risk`, `self_harm_suicide`, `abuse_violence`, `spam_scam`, `other` |
| `severity` | `String` | `"low" | "medium" | "high" | "urgent"`; `safety_hold` usa `urgent` |
| `status` | `String @default("pending")` | `"pending" | "reviewing" | "resolved"` para fila Admin |
| `reason_code` | `String` | código interno da regra determinística, sem publicar lista completa de bypass |
| `matched_rules` | `Json?` | nomes internos de regras para revisão Admin, não exibidos ao paciente |
| `title_snapshot` | `String?` | título original enviado, quando houver |
| `content_excerpt` | `String` | trecho seguro para listas Admin |
| `content_snapshot` | `String?` | snapshot completo restrito ao detalhe Admin autenticado |
| `reviewed_by_admin_id`, `reviewed_at`, `resolved_at`, `admin_note` | `String?` / `DateTime?` | auditoria operacional de revisão/resolução; ações criam `admin_activity_log` |
| `@@index([status, severity, createdAt])`, `@@index([decision, createdAt])`, `@@index([target_type, target_id])`, `@@index([community_id, createdAt])`, `@@index([author_id, createdAt])` | | consultas da central Admin e dashboard de comunidades |

Contratos TASK-74: `POST /api/private/community/:slug/posts` e `POST /api/private/posts/:id/replies` classificam texto de pacientes antes da persistencia. `allow_sensitive` publica e cria evento pendente; `block`/`safety_hold` de post raiz cria `community_post.status="bloqueado"` apenas interno/Admin, cria evento pendente apontando para esse post e retorna erro 422 com mensagem publica conservadora; `block`/`safety_hold` de resposta/comentario segue sem criar `post_reply` e usa snapshot protegido no evento. URLs/dominios digitados por pacientes sao bloqueados mesmo que a UI renderize texto puro. Endpoints Admin privados: `GET /api/admin/private/moderation/summary`, `GET /events`, `GET /events/:id`, `POST /events/:id/review` e `POST /events/:id/resolve`.

`post_save` (TASK-28, "Posts Salvos"):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | |
| `post_id` | `String` | |
| `@@unique([user_id, post_id])`, `@@index([user_id, createdAt])` | | |

`post_share` (TASK-29B, compartilhamento real de post/comentario):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String?` | usuario autenticado quando existir; `onDelete: SetNull` |
| `device_id` | `String?` | header `x-device` para anti-spam de visitantes anonimos |
| `post_id` | `String` | post compartilhado ou post pai do comentario |
| `reply_id` | `String?` | comentario/resposta compartilhado, quando aplicavel |
| `target_type` | `String @default("post")` | `"post" | "reply"` |
| `channel` | `String @default("web_share")` | `"web_share" | "clipboard"` |
| `@@index([post_id, createdAt])`, `@@index([reply_id, createdAt])`, `@@index([user_id, createdAt])`, `@@index([device_id, createdAt])` | | ranking, notificacao e anti-spam |

Regras: criar evento somente no fluxo real de compartilhamento da interface; deduplicar por 1 hora para o mesmo
usuario/dispositivo/alvo; emitir `compartilhamento` para o autor do post ou comentario, respeitando preferencias e
silenciamento do post. A identidade de quem compartilhou nao e exposta na central.

`post_share_artifact` / `post_share_artifacts` (TASK-42, artefatos legados do video com arte):

| Campo | Tipo | Notas |
|---|---|---|
| `cache_key` | `String @unique` | hash legado do alvo, midia, fingerprint do conteudo e versao do layout |
| `post_id` | `String` | post compartilhado ou post pai da resposta |
| `reply_id` | `String?` | resposta compartilhada, quando aplicavel |
| `target_type` | `String` | `"post" \| "reply"` |
| `source_media_url` | `String` | URL publica da midia original usada como fonte no cache legado |
| `source_fingerprint` | `String` | hash legado de titulo/texto/autoria/metadados que invalidavam a arte |
| `layout_version` | `String` | versao logica legada do canvas social |
| `storage_key` | `String` | objeto publico legado em R2 sob `posts/share-artifacts/` |
| `file_name` | `String?` | nome seguro do arquivo gerado no navegador |
| `content_type` | `String` | `video/mp4` ou `video/webm` normalizado |
| `size_bytes` | `Int` | tamanho do arquivo com arte |
| `expires_at` | `DateTime` | histórico da antiga expiração; TASK-181 não usa essa data como autorização de exclusão; novos artefatos não são criados nem renovados desde 2026-08-28 |
| `last_accessed_at` | `DateTime @default(now())` | historico legado, sem renovacao pelo fluxo atual |
| `@@index([post_id, expires_at])`, `@@index([reply_id, expires_at])`, `@@index([expires_at])`, `@@index([storage_key])` | | consulta do histórico legado; não habilita limpeza |

Regras desde 2026-09-05: a previa social de video e owner-only e o proprio psicologo baixa o arquivo personalizado sob demanda. O frontend nao consulta, nao envia, nao preaquece, nao persiste e nao renova cache remoto/R2 de `post_share_artifacts`; reaproveita somente o arquivo preparado em memoria durante a mesma interacao. O backend mantem as rotas `share-artifact` por compatibilidade e reativa apenas os render-jobs efemeros: valida o dono, resolve a origem HTTPS do video, delega o processamento ao app `video/` e faz proxy do download sem criar objeto R2 ou registro novo. Desde a TASK-181, a rotina de limpeza legada foi removida; objetos são preservados e catalogados manualmente para revisão, sem alterar os registros históricos ou reativar acesso. `POST_SHARE_ARTIFACT_TTL_DAYS` foi removida do exemplo de env porque nao ha mais criacao/renovacao de TTL para novos artefatos.

Regras desde 2026-09-08: para posts com `community_post_media`, o render social usa o primeiro item
ordenado por `position` quando ele e video, alinhado ao frontend; se nao houver carrossel, preserva
o legado `community_post.media_url/media_type`. Jobs em andamento podem ser reaproveitados somente
em memoria na sessao do navegador para evitar duplicacao quando o render demora; nenhum novo campo,
registro persistido ou cache R2 e criado.

Complemento TASK-183 (2026-09-15): o Admin pode baixar vídeos de conteúdos de Comunidades sem criar
modelo novo. O download com arte reutiliza os render-jobs efêmeros `social_share`, os mesmos
metadados e o mesmo `fileName` do fluxo do psicólogo, mas a autorização é administrativa e continua
sem persistir `post_share_artifacts` ou objetos R2 novos. O download original de vídeos Stream usa
consulta/criação do MP4 de download no Cloudflare Stream e URL assinada curta emitida pelo backend
somente para o Admin; vídeos legados R2 usam a fonte pública já validada de `posts/media/`. Não há
migration, backfill, seed, limpeza ou alteração de dados históricos.

### Ranking de mentores (TASK-27 - derivado)

Nao ha modelo persistido obrigatorio nesta etapa. O ranking e **derivado** de eventos persistidos por comunidade e do entitlement profissional ativo (`professional_subscription`, PRD secao 10: so Plano Profissional). A formula foi aprovada, ajustada pelo PDF local `Sistema de Ranking de Mentores.pdf` em ADR-0070, recalibrada em 2026-07-30 para priorizar relacionamento util e cobertura real, e novamente recalibrada em 2026-09-30 para dar mais peso a contribuicao recente, cobertura de perguntas de pacientes e video-respostas:

```text
score = (upvotes * 4) - (downvotes * 3) + (comentarios recebidos * 3) + (compartilhamentos * 3) + (salvamentos * 2) + (cliques WhatsApp da comunidade * 3) + (posts publicados * 1) + (respostas publicadas * 3) + (cobertura de respostas * 10) + (video-respostas * 4) + (dias ativos * 1) - penalidade progressiva por posts removidos
```

A penalidade de posts removidos e progressiva por comunidade: `30 * removed_posts * (removed_posts + 1) / 2`.
`reply_coverage_count` conta no maximo uma cobertura por post de paciente respondido pelo psicologo no periodo, mesmo que
ele publique varias respostas no mesmo post. `replies_published` tambem pontua para diferenciar quem responde mais vezes,
e `video_replies_published` adiciona um bonus para video-respostas reais com midia de video valida. Upvotes, downvotes,
salvamentos e compartilhamentos executados pelo proprio psicologo no proprio conteudo nao entram no score.
`shares_received` deriva de `post_share` para posts e respostas;
`community_whatsapp_clicks` so pode ser preenchido quando existir `important_action_event.action_type="whatsapp_click"`
com `target_type`/`target_id` apontando para `community_post` ou `post_reply` de autoria do psicologo; sem alvo
comunitario rastreavel, a metrica permanece zerada. Nao usar mocks para preencher componentes sem fonte real. Se for
necessario materializar para performance, criar `mentor_score_snapshot`
(`psychologist_id`, `community_id`, `score Int`, `period String`, `position Int`) ou modelo equivalente apos ADR
especifica de snapshot.

Complemento 2026-08-13: o contrato `GET /api/private/community/top-mentors` pode retornar, em
`professional`, os campos derivados `whatsapp_name` e `whatsapp_url` para acionar o CTA de WhatsApp
na tela Top Mentores. Esses campos usam `psychologist_profile.whatsapp`,
`psychologist_profile.professional_first_name` e o helper canônico de mensagem pronta de WhatsApp,
sem persistir novo dado e sem alterar a fórmula, ordenação, elegibilidade ou snapshot do ranking.
Frontends devem tratar esses campos como opcionais durante rollout entre versões.

Complemento 2026-08-02: o bloco `communities` do `GET /api/private/psychologist/analytics` considera comunidades
ativas em que o psicologo segue (`community_member`) ou tem participacao real por posts/respostas, mas a UI nao expõe
mais detalhes por comunidade. O contrato agrega conteudo comunitario em quatro grupos: posts com video, posts sem video,
respostas com video e respostas sem video. Os totais de posts/respostas usam `community_post.author_id` e
`post_reply.author_id` no periodo selecionado; cliques WhatsApp por grupo usam `important_action_event` do periodo com
alvo rastreavel para `community_post` ou `post_reply` do proprio psicologo, sempre excluindo autoacoes autenticadas
(`user_id = psychologist_id`). O diagnostico de atividade e calculado a partir desses totais reais, sem schema novo,
snapshot, backfill, ranking exposto por comunidade ou estimativa.

---

## Notificações

`notification` (in-app, TASK-29A; PRD §12, fluxograma 19.9). **Já migrado** (`@@map("notifications")`). Distinto de `notification_subscription` (que guarda a inscrição web-push). A forma abaixo é o schema real (derivado do sample), reconciliado com o PRD §12 — não usar `type/data/read_at`:

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | destinatário; `@@index([user_id])` |
| `read` | `Boolean @default(false)` | flag de leitura (não há `read_at`) |
| `message_key` | `String` | **tipo/chave do evento (PRD §12)** e chave de i18n: `"nova_avaliacao" \| "novo_favorito" \| "visualizacao_perfil" \| "clique_whatsapp" \| "novo_post" \| "nova_resposta" \| "upvote" \| "downvote" \| "compartilhamento" \| "salvamento"` |
| `message_props` | `Json?` | payload (ids de post/perfil/etc.) para render e "Abrir Conteúdo Relacionado" |
| `redirect` | `String?` | rota/deep-link do conteúdo relacionado |

Complemento 2026-06-26: `downvote` permanece como chave histórica/compatível no contrato, mas o produtor real `post_vote` não deve emitir nova notificação para votos negativos e a listagem da central deve ocultar registros legados com essa chave.

Complemento 2026-06-26: a listagem `GET /api/private/notification/index` pode retornar o campo derivado `actor` para notificações individuais em que a autoria melhora o contexto de conversa ou conversão: `novo_post`, `nova_resposta`, `nova_avaliacao`, `novo_favorito` e `clique_whatsapp` autenticado. A hidratação usa os ids persistidos em `message_props` (`post_id`, `reply_id`, `review_id`, `favorite_id`, `contact_request_id` ou `source_id` conforme `source_type`) e não altera o schema Prisma. `actor` contém `{ id, name, avatar, role, professional_label, verified, anonymous, deleted }` para apresentação in-app. Autores anônimos de posts devem usar o mesmo alias `Membro Anônimo #1234` derivado de `author_id`, com `id=null` e `avatar=null`; avaliações nunca são anônimas; favoritos exigem usuário autenticado; e cliques no WhatsApp sem usuário autenticado permanecem com `actor=null` e copy genérica. Psicólogos podem receber `verified=true` quando o perfil profissional tiver verificação atual equivalente à comunidade, mas a central não exibe sufixos como `· Psicólogo`; o selo verificado é suficiente para diferenciar profissionais. `visualizacao_perfil` permanece sem identificação do usuário. Interações passivas (`upvote`, `salvamento`, `compartilhamento` etc.) permanecem sem identificação de autor.

Complemento 2026-08-30: para notificacoes `novo_post`, a listagem `GET /api/private/notification/index` pode retornar contexto derivado em `message_props` (`community_name`, preservando/derivando tambem `community_id` e `community_slug`) a partir do `community_post` ativo e sua `community`. Esse contexto serve somente para apresentacao in-app da copy `postou em [nome da comunidade]`, nao altera o schema Prisma e nao exige snapshot persistido do nome da comunidade na tabela `notification`.

`notification_preference` (TASK-29A, "Configurações de Notificações"):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String @unique` | |
| `prefs` | `Json` | mapa `message_key → { enabled: boolean }` por categoria do PRD §12 no MVP web; compatível com registros legados `{ in_app, push }`. Para `novo_post`, usar `post_author_scope: "patients_only" \| "professionals_only" \| "all" \| "favorites"` para segmentar alertas por tipo de autor. O padrão de pacientes é `"all"` (curadoria de psicólogos relevantes da plataforma, com favoritos priorizados); pacientes também podem escolher `"favorites"`. `enabled: false` representa a opção visual `Desativado`. |
| `@@map("notification_preferences")` | | |

`user_background` com `type="notification_digest_state"` guarda, sem novo modelo Prisma, o controle anti-duplicidade dos digests push de conteúdo para pacientes e do digest profissional dos psicólogos:

- `favorites_lunch_digest`: janela do almoço para atividade de psicólogos, priorizando favoritos, depois comunidades seguidas, Top Mentors e relevância geral.
- `community_evening_digest`: janela noturna para resumo de comunidades, priorizando comunidades seguidas, depois categorias relacionadas e conteúdo geral relevante; para pacientes, nunca escolhe post de autoria do próprio destinatário.
- `professional_daily_digest`: janela de fim de tarde/noite para resumo diário do psicólogo, consolidando eventos reais de conversão e reputação (`clique_whatsapp`, `nova_avaliacao`, `novo_favorito`, `nova_resposta`, `upvote`, `salvamento`) quando o canal push estiver habilitado.
- Cada chave armazena `last_checked_at`, `last_sent_at` e `last_sent_date` para evitar reenvio no mesmo dia e calcular a próxima janela temporal.

Endpoints de notificação (módulos separados, padrão do projeto): `notification/{index,update/:id,clean}`; `notification_preference/{show,update}`; `notification_subscription/{key,store}`. Cada caso é um módulo próprio sob `/api/private/...`.

Push real foi decidido na TASK-03 (ver ADR-0006), usando `web-push`/VAPID e `notification_subscription`. Sem chaves VAPID reais no ambiente, persistir preferência mas não prometer entrega push.

Complemento 2026-07-10 / TASK-63: o Admin passa a ter fundação de campanhas e logs sem e-mail.

- `admin_notification_campaign` (`@@map("admin_notification_campaigns")`): rascunho/agendamento/envio/cancelamento de campanhas manuais criadas por `admin`, com `title`, `body`, `redirect`, `audience`, `channels Json` limitado a `in_app`/`push`, `status` (`draft`, `scheduled`, `sending`, `sent`, `canceled`, `failed`), `scheduled_at`, `sent_at`, `canceled_at` e `created_by_admin_id`.
- `notification_delivery` (`@@map("notification_deliveries")`): log por usuário/canal/origem com `campaign_id?`, `notification_id?`, `user_id`, `source` (`manual`/`automatic`), `trigger_key`, `channel` (`in_app`/`push`/`email`), `status` (`queued`, `sent`, `delivered`, `read`, `clicked`, `failed`, `skipped`), `sent_at`, `delivered_at`, `read_at`, `clicked_at`, `failure_reason` e `metadata`.
- `message_key="admin_campaign"` representa uma notificação manual do Admin na central in-app. As preferências existentes são respeitadas por chave/canal; se o usuário tiver `admin_campaign.enabled=false`, `in_app=false` ou `push=false`, a entrega é registrada como `skipped` sem alcance.
- Abertura in-app usa o evento real de leitura (`PUT /api/private/notification/update/:id` ou `clean`) e clique usa `POST /api/private/notification/:id/click`. Push não tem abertura por recebimento; só pode ser contado quando houver interação real registrada.
- Endpoints Admin privados: `/api/admin/private/notifications/campaigns`, `/api/admin/private/notifications/campaigns/:id`, `/send`, `/schedule`, `/cancel`, `/automatic-logs` e `/metrics`. E-mail, SMTP, pixel de tracking e métricas inventadas permanecem fora do escopo.

Complemento TASK-156 (2026-08-15): a régua de cobrança usa `message_key="billing_subscription_status"` para notificações automáticas in-app, push web e e-mail transacional dos estágios `payment_failed`, `reminder_d3`, `final_d6`, `downgraded` e `regularized`. A preferência aparece como **Cobrança da assinatura** apenas para psicólogos; canais desabilitados geram `notification_delivery.status="skipped"`. Redirects de problema de cobrança apontam para `/app/profissional/assinatura/cartao`; regularização aponta para `/app/profissional/assinatura`.

---

## Assinatura e cobrança (gateway = **Mercado Pago**; pendência = credenciais)

O provedor foi decidido: **Mercado Pago** (ver `adrs/0003-gateway-pagamento-mercado-pago.md`). A pendência da TASK-03 deixa de ser "qual provedor" e passa a ser "credenciais reais" (access token + public key). Sem credenciais, TASK-32/33 constroem o fluxo/adapter mas não transacionam ao vivo; TASK-31 entrega só listagem read-only. A implementação é **obrigatoriamente agnóstica** via porta de domínio (abaixo).

### Abstração de gateway (porta `PaymentGateway`)

O app nunca importa o SDK do provedor direto; depende da porta. `MercadoPagoAdapter` é a única parte que conhece o MP. Operações mínimas:

- `createSubscription({ plan, card_token, payer_email, external_reference }) -> { gateway_subscription_id, status }`
- `updateSubscriptionCard({ gateway_subscription_id, card_token })`
- `cancelSubscription(gateway_subscription_id)`
- `getSubscription(gateway_subscription_id) -> status normalizado`
- `parseWebhook(req) -> { type, external_id, gateway_subscription_id, status }`

Trocar de provedor = novo adapter. **Limite real:** card tokens são específicos do gateway e **não portáveis** — uma troca exige re-tokenização (re-coletar cartão ou migração gerenciada). Projetar a troca prevendo re-tokenização; nunca tentar "copiar o token".

### Modo de integração Mercado Pago

- **Cartão de crédito (transparente):** tokenização **client-side** via Checkout Bricks (Card Payment Brick) / SDK MP → `card_token`. PAN/CVV nunca tocam o backend (escopo PCI reduzido). O token vira a referência em `payment_method.gateway_token`. Assinaturas Lectum aceitam somente `credit_card`; débito e pré-pago ficam fora do MVP para reduzir risco de recorrência e falha operacional.
- **Recorrência:** API de Assinaturas (**Preapproval**) — `POST /preapproval` com `card_token_id`, `auto_recurring { frequency: 1, frequency_type: "months", transaction_amount, currency_id: "BRL" }`, `payer_email`, `external_reference` = nosso `professional_subscription.id`, `status: "authorized"`. O `id` do preapproval → `professional_subscription.gateway_subscription_id`. (Confirmar nomes de campos na doc vigente do MP no momento da TASK-32.)
- **Webhook:** tópicos `subscription_preapproval`, `subscription_authorized_payment`, `payment`. Validar `x-signature` (HMAC-SHA256 sobre o manifest `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` com o secret da aplicação) **antes** de processar; persistir o payload bruto em `payment_event` com idempotência `@@unique([gateway, external_id])`.

### Mapa de status (MP preapproval → `professional_subscription.status`)

| MP | nosso |
|---|---|
| `authorized` | `ativa` |
| `pending` | `inativa` |
| `paused` | `inadimplente` |
| `cancelled` | `cancelada` |
| pagamento recorrente rejeitado / chargeback | `inadimplente` |

**Soberania de dados:** o entitlement ("é Pro?") é respondido pelo nosso banco (`professional_subscription.status` + `current_period_end` e, na régua de cobrança, `billing_grace_ends_at`/`billing_downgraded_at`, atualizado via webhook/sync, scheduler ou concessão administrativa auditada) — nunca por chamada síncrona ao MP. `gateway` (= `"mercadopago"`), `gateway_subscription_id`, `gateway_token` e `payment_event` bruto sustentam auditoria, replay e reconciliação.

`subscription_plan` (TASK-31; PRD §13):

| Campo | Tipo | Notas |
|---|---|---|
| `slug` | `String @unique` | `"gratuito" \| "profissional"` |
| `name` | `String` | |
| `price_cents` | `Int @default(0)` | profissional = `2990` (R$ 29,90/mês, sem trial; atualizado por decisão de produto em 2026-08-03) |
| `interval` | `String @default("month")` | |
| `features` | `Json?` | flags (selo, analytics, ranking; `profile_video` permanece verdadeiro em todos os planos atuais) |
| `active` | `Boolean @default(true)` | |
| `gateway_plan_id` | `String?` | identificador do plano recorrente no gateway (`preapproval_plan_id` no Mercado Pago), criado uma vez no backend ou importado por env e reutilizado no checkout |

Complemento TASK-142 (2026-08-03): a tela Admin `Configurações > Assinatura` usa o endpoint
read-only `GET /api/admin/private/settings/subscription-plan` para exibir o Plano Profissional
vigente. O contrato retorna apenas dados operacionais seguros de `subscription_plan` com
`slug="profissional"` e `deleted=false`: `id`, `slug`, `name`, `price_cents`, `currency="BRL"`,
`interval`, `active`, `gateway_plan_configured`, `source="subscription_plan"`, `created_at` e
`updated_at`. A tela não edita preço, não cria auditoria de alteração e não faz fallback frontend
com valor hardcoded; ausência do plano deve retornar erro honesto.

Complemento TASK-324 (2026-11-11): o mesmo GET preserva `plan` legado e acrescenta
`checkout`, projeção somente leitura de configuração local para novas adesões.
Para Stripe, oferta e preço imutável precisam pertencer ao mesmo plano/gateway/
conta/modo; oferta pausada continua visível. O bloco informa gateway/modo, estado,
flags locais de collection/reconciliation, revisão/data/habilitação da oferta e
valor/moeda/intervalo/count/data do preço, sem IDs externos, chaves ou PII.
`remote_readiness="not_checked"` impede interpretar a configuração como prova de
disponibilidade do gateway. Ausência/inconsistência não usa preço legado como
oferta Stripe; `plan.active` não equivale à habilitação de novas vendas.
O admin aceita backend antigo sem `checkout` e rotula `plan` como cadastro legado.
Sem mudança de schema, nova consulta de provider, mutação ou efeito financeiro.

`professional_subscription` (TASK-31/32/33):

| Campo | Tipo | Notas |
|---|---|---|
| `psychologist_id` | `String` | |
| `plan_id` | `String` | FK `subscription_plan` |
| `status` | `String @default("inativa")` | `"inativa" \| "ativa" \| "inadimplente" \| "cancelada"` |
| `source` | `String @default("legacy")` | `"free_signup" \| "mercadopago" \| "admin_grant" \| "legacy"`; origem operacional da assinatura |
| `gateway` | `String?` | nome do provedor (TASK-03) |
| `gateway_subscription_id` | `String?` | id externo; nunca dados de cartão |
| `current_period_end` | `DateTime?` | obrigatório para concessões administrativas com prazo; `null` em plano gratuito/legado sem expiração |
| `billing_issue_started_at` | `DateTime?` | início da régua de cobrança D+0 para assinatura paga recorrente previamente ativa |
| `billing_grace_ends_at` | `DateTime?` | fim da janela de graça D+7; enquanto futuro e sem downgrade, mantém entitlement profissional |
| `billing_downgraded_at` | `DateTime?` | momento em que a régua D+7 removeu benefícios profissionais por inadimplência |
| `billing_last_notice_key` | `String?` | última etapa enviada (`payment_failed`, `reminder_d3`, `final_d6`, `downgraded`) para idempotência |
| `grant_reason` | `String?` | campo legado opcional; o fluxo vigente de cortesia administrativa não coleta motivo |
| `grant_notes` | `String?` | observações internas opcionais da concessão |
| `granted_by` | `String?` | responsável operacional pela concessão; texto livre enquanto `admin` segue fora do MVP |
| `grant_started_at` | `DateTime?` | data/hora da concessão administrativa |
| `@@index([psychologist_id, status])` | | habilita selo/destaque/ranking quando `ativa` |
| `@@index([source, status])`, `@@index([status, current_period_end])` | | auditoria e filtro de entitlement ativo não expirado |
| `@@index([status, billing_grace_ends_at])`, `@@index([billing_last_notice_key, billing_grace_ends_at])` | | scheduler da régua de cobrança e consultas de inadimplência |

Complemento 2026-07-23: contratos administrativos de leitura financeira que retornam `professional_subscription`
podem expor `cancelled_at` como campo derivado e nullable. Para `status="cancelada"`, `cancelled_at`
usa o `updatedAt` da assinatura como data do cancelamento real persistido pelo fluxo de gateway/sincronização
ou cancelamento operacional; para outros status, retorna `null`. Isso não cria coluna Prisma nova enquanto o
produto ainda não possui campo dedicado `cancelled_at`.

`source="admin_grant"` com plano `profissional`, `status="ativa"` e `current_period_end` futuro concede a mesma experiência de perfil do Plano Profissional até expirar: selo, até 10 especialidades e seleção de todos os serviços/abordagens ativos. Vídeo de apresentação é permitido a todos os planos.

Complemento 2026-07-04: no fluxo pago via gateway (`source="mercadopago"`), assinatura profissional ativa e verificação profissional são estados separados. A assinatura paga ativa concede direito ao próximo passo de onboarding, mas **não** concede selo público de verificado nem libera edição do perfil profissional enquanto `psychologist_profile.cfp_verified_at` estiver nulo. Complemento 2026-07-11: a ordem vigente do onboarding pago é endereço de faturamento → WhatsApp → verificação profissional → perfil; a etapa pendente deve ser retomável e redirecionar para `/app/profissional/whatsapp/verificar` quando faltar WhatsApp e para `/app/profissional/cfp` quando o WhatsApp já estiver cadastrado e a verificação profissional ainda estiver pendente. O Plano Gratuito (`slug="gratuito"`, `source="free_signup"`) não entra nesse gate de CFP e segue a jornada gratuita por WhatsApp/perfil. Cortesia administrativa ativa (`source="admin_grant"`) permanece como equivalência operacional de verificação pública quando concedida manualmente, conforme ADRs de cortesia.

Complemento 2026-07-11: cortesia administrativa ativa não entra no fluxo de assinatura paga. Psicólogos com `source="admin_grant"` ativo não devem ser direcionados para checkout, cartão ou endereço de faturamento; se houver onboarding pendente, a próxima etapa é WhatsApp/perfil, sem cobrança. O endereço de faturamento pertence somente ao fluxo pago com assinatura real `source="mercadopago"`, `gateway="mercadopago"` e `gateway_subscription_id` persistido.

Quando uma concessão `admin_grant` substitui a validação automática do CFP, a operação deve informar a data de inscrição no CRP do profissional para atualizar `psychologist_profile.crp_registration_date`. Essa data não é editável na tela de perfil pelo psicólogo, mas pode ser corrigida pelo Admin e exibida no perfil público como dado do registro profissional.

Complemento 2026-07-10: no Admin, a mesma operação de cortesia pode sobrescrever CPF, Regional e CRP informados pelo psicólogo quando a equipe operacional precisar corrigir a identidade profissional antes da concessão. A persistência usa os campos existentes `psychologist_profile.cpf` (somente dígitos) e `psychologist_profile.crp` (`regional/registro` quando ambos existirem), sem criar tabela nova e sem preencher artificialmente `psychologist_profile.cfp_verified_at`; essa data continua exclusiva de consulta CFP/InfoSimples real.

Complemento 2026-07-10: quando uma cortesia administrativa ativa precisa ser revogada pelo Admin, a operação cancela somente a assinatura `professional_subscription` vigente com `source="admin_grant"`, gravando `status="cancelada"` e `current_period_end` no momento da revogação. A revogação não cancela assinatura Mercado Pago, não altera cartão e não apaga CPF/Regional/CRP do `psychologist_profile`; esses campos permanecem como histórico operacional e eventual ponto de partida para nova concessão.

Complemento TASK-56 (2026-08-13): o cancelamento administrativo de assinatura paga usa `professional_subscription` existente e nao cria nova coluna. A operacao e permitida somente para assinatura Mercado Pago do plano `profissional` com `gateway_subscription_id`, exige motivo interno e confirmacao forte `CANCELAR ASSINATURA`, chama o gateway real antes de gravar `status="cancelada"` e `current_period_end=null`, e registra `admin_activity_log` com `action="psychologist_subscription_cancelled"`, `domain="psychologist_subscription"`, `area="financeiro"`, snapshots seguros e metadata sem token de gateway, PAN/CVV, payload bruto ou detalhes sensiveis do provedor.

Complemento TASK-156 (2026-08-15): falha de cobrança recorrente em assinatura Mercado Pago previamente ativa abre régua local D+0/D+3/D+6/D+7. Em D+0 o sync/webhook grava `status="inadimplente"`, `billing_issue_started_at=now`, `billing_grace_ends_at=now+7 dias` e `billing_last_notice_key="payment_failed"`, mantendo benefícios profissionais até o fim da graça. O scheduler, habilitado somente com `BILLING_DUNNING_SCHEDULER_ENABLED=true`, envia lembrete D+3 (`reminder_d3`), aviso final D+6 (`final_d6`) e, no D+7, grava `billing_downgraded_at` e `billing_last_notice_key="downgraded"`, removendo o entitlement profissional sem apagar a assinatura nem chamar cobrança manual. Regularização confirmada pelo gateway (`status="ativa"`) limpa os campos da régua e gera aviso `regularized`. Falha na primeira tentativa de checkout que ainda estava `inativa` não entra na régua.

`billing_address` (TASK-32, "Endereço de Faturamento"):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | |
| `zip`, `street`, `number`, `complement?`, `district`, `city`, `state` | `String` | CEP via controller `cep` da TASK-02 |
| `@@index([user_id])` | | |

`payment_method` (TASK-33, "Alterar Cartão"):

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | `String` | |
| `gateway` | `String` | |
| `gateway_token` | `String` | **token do provedor**; nunca PAN/CVV. Cartão é delegado ao gateway |
| `brand?`, `last4?`, `exp_monthá`, `exp_year?` | display only | |
| `@@index([user_id])` | | |

O fluxo de alteração de cartão da TASK-33 segue a mesma regra do checkout: re-tokenizar somente cartão de crédito (`credit_card`) no client, enviar `payment_type_id = credit_card` ao backend e rejeitar débito/pré-pago.

`payment_event` (webhook do gateway, TASK-32/33):

| Campo | Tipo | Notas |
|---|---|---|
| `gateway` | `String` | |
| `external_id` | `String` | id do evento (idempotência) |
| `type` | `String` | evento do provedor |
| `payload` | `Json` | bruto, para auditoria |
| `@@unique([gateway, external_id])` | | webhook verifica assinatura do provedor antes de processar |

---

## Complemento Stripe em implementacao (TASK-323, 2026-11-09)

Esta expansao e local/nao publicada. O legado Mercado Pago acima continua valido
para seus contratos; nao ha migracao automatica de cartoes ou backfill de valores.
Ver [TASK-323](TASK-323-stripe-embedded-checkout.md) e ADR-0687.

- `professional_subscription`: source/gateway `stripe`, `gateway_mode`,
  `gateway_account_id`, `price_version_id` e snapshots opcionais
  `contracted_amount_cents/currency/interval/interval_count`. O contrato salva a
  oferta aceita, nao consulta o preco atual para reinterpretar sua cobranca.
- `billing_price_version`: versao imutavel por plano/gateway/conta/modo/Price;
  produto, valor em centavos, moeda e recorrencia verificados no provider.
- `billing_offer`: oferta vigente/revisao por plano/gateway/modo, com conta e
  price_version referidos. `checkout_enabled=false` por padrao, independente de
  `subscription_plan.active`, sem modificar beneficios ou contratos existentes.
- `billing_customer`: vinculo unico usuario/gateway/modo/conta, referencia remota
  opcional, estado/lease e fingerprint do pedido. Nenhum PAN/CVV ou client secret.
- `billing_operation`: pedido duravel por usuario/gateway/modo/conta/request_key;
  contrato/cliente/preco, consentimento/revisao/data de inicio, referencias remotas
  pinadas, lease/tentativas/backoff e fingerprint opcional. Indices parciais impedem
  checkouts/cartoes abertos equivalentes. Estados terminais nao sao rebaixados.
- `billing_gateway_event`: inbox minima Stripe por gateway/modo/conta/evento, tipo,
  recurso/assinatura/API version/data, lease/estado/tentativas. Sem payload bruto.
  TASK-332 acrescenta `request_idempotency_key_hash` nullable: SHA256 da key
  credit-card estrita de webhook assinado, para reconhecer SetupIntent auxiliar
  historico sem efeitos financeiros/fiscais. Redelivery enriquece null via CAS,
  sem sobrescrever hash conflitante nem mudar estado/tentativas/lease.
- `payment_method`: conta/modo opcionais; para Stripe, token e referencia do contrato
  e os demais campos sao somente exibicao. Dados reais do cartao ficam na Stripe.
- `billing_invoice_job`: gateway com default MP, modo/conta/recurso remoto opcionais;
  jobs Stripe usam invoice canonica e chave de dedupe isolada por conta/modo.
  `billing_invoice.account_id` e opcional; referencias MP historicas nao mudam.
  Complemento local apos a primeira compra: `verification_failures` com default
  zero separa falhas consecutivas de verificacao do total `attempts`. Espera por
  dados apos verificacao canonica bem-sucedida nao consome esse budget; updates
  usam a lease/evento existentes. Migration aditiva, sem reabrir jobs terminais,
  sem alterar backoff, snapshots ou emitir documento automaticamente pela migration.
- `billing_financial_receipt`: fato financeiro separado da nota fiscal, por
  gateway/conta/modo/invoice/InvoicePayment, com referencias locais/remotas, valor,
  moeda, paid_at e invoice_paid_at comprovados, periodo e Price historicos e hash
  imutavel. Refund/dispute sao estado atual observado, nao movimentos datados
  artificialmente. Sem payload, PII, cartao ou segredo. Referencias independentes
  evitam cascade que apagaria fatos financeiros ao excluir outra entidade.
- `billing_financial_reconciliation`: trabalho/cobertura por contrato/conta/modo,
  cursor, lease, revisoes solicitada/processada e flags distintas de cobertura de
  recebimentos/periodos/ajustes. Pagina parcial nao e cobertura completa; ajustes
  historicos continuam nao cobertos nesta fundacao. Nao habilita metricas/SendNF
  ou cobrancas automaticamente.

Migrations `20261109204337_stripe_billing_foundation`,
`20261109213330_stripe_request_fingerprint` e
`20261110003545_stripe_financial_receipts` aplicadas somente em PostgreSQL local
isolado via `db:migrate`. Preflight live permanece estrito; sandbox nao exige
capabilities live para simular pagamentos. Setup/trial/cortesia nunca sao
recebimento pago. Usuario decidiu somente credito: guard exige funding credit
antes de atribuicao local; Radar sandbox bloqueou debito/pre-pago pre-cobranca
em API real. Setup do provider pode autoatribuir cartao apesar da recusa local;
operacao permanece em revisao, sem nova chave. Setup/cortesia, renovacao e E2E
continuam gates antes de liberar vendas. Nenhum novo schema autoriza emissao
SendNF automaticamente.

---

## Feedback privado (TASK-273)

user_feedbacks armazena relato autenticado, autor, chave de idempotencia, fingerprint,
status, classificacao, nota interna, revisao para concorrencia e dados tecnicos minimos.
feedback_attachments guarda capturas recodificadas JPEG, limitadas a tres de 1 MiB
por relato, em tabela separada; listagens nunca selecionam os bytes.
Exclusao da conta remove relatos e capturas por cascade. Alteracoes administrativas
geram admin_activity_logs sem copiar o texto do relato, notas ou imagens.
Nao existe leitura publica nem URL de bucket: download exige autenticacao Admin.
Migration aditiva 20261025013413_private_user_feedback; sem backfill.

## Identidade fiscal interna (TASK-272)

TASK-272: fiscal_identity_event e um historico interno append-only por perfil,
com nome fiscal, CPF vinculado, origem (infosimples/manual_admin), ator ou consulta
confirmada e data. Relacao nao incluida nas respostas do profissional. A nota
preserva o nome no snapshot, sem atualizacao retroativa por edicao administrativa.

## Analytics first-party e tráfego

Adicionado na TASK-49 para sustentar a aba Admin Tráfego sem integração de terceiros, sem IP bruto e sem user-agent bruto.

`page_view_event`:

| Campo | Tipo | Notas |
|---|---|---|
| `visitor_id` | `String` | Identificador first-party do visitante, gerado no frontend. |
| `session_id` | `String` | Sessão first-party por `sessionStorage`; também atualiza `visitor_session`. |
| `user_id` | `String?` | Associado quando houver token real opcional, sem exigir autenticação. |
| `path` / `normalized_path` | `String` | Caminho sem query sensível; `normalized_path` troca ids longos por `:id` para agregação. |
| `referrer_host` | `String?` | Apenas host do referrer; nunca URL externa completa. |
| `traffic_source` / `traffic_medium` | `String` / `String?` | Origem determinística por UTM/referrer (`direct`, busca, social, share, internal, referral). |
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` | `String?` | Somente UTMs permitidas, normalizadas e limitadas. |
| `page_kind` | `String` | `home`, `psychologists`, `psychologist_profile`, `community`, `community_post`, `login`, `signup`, `billing`, `other`. |
| `target_type` / `target_id` | `String?` | Derivado de URLs seguras, como psicólogo, comunidade ou post. |
| `display_mode` | `String` | `browser`, `standalone`, `fullscreen`, `minimal-ui`, `unknown`. |
| `is_entry` / `entry_path` | `Boolean` / `String?` | Identifica página de entrada por sessão. |
| `duration_seconds` | `Int?` | Atualizado por troca de rota, pagehide, aba oculta ou janela sem foco quando o browser permitir. |
| `occurred_at` | `DateTime` | Momento do evento; datas fora da janela confiável são normalizadas no backend. |

`important_action_event`:

| Campo | Tipo | Notas |
|---|---|---|
| `visitor_id`, `session_id`, `user_id` | | Mesma regra de `page_view_event`. |
| `action_type` | `String` | V1 aceita eventos reais de PWA (`pwa_install_prompt_accepted`, `pwa_installed`), clique de WhatsApp (`whatsapp_click`), filtros de diretorio (`psychologist_directory_filter_search`), acoes atribuidas ao video de apresentacao do feed de psicologos (`psychologist_video_profile_access`, `psychologist_video_favorite`, `psychologist_video_whatsapp_click`, `psychologist_video_share`) e, a partir da TASK-120, abertura das abas do perfil publico (`psychologist_profile_publications_tab_open`, `psychologist_profile_reviews_tab_open`). |
| `path`, `page_kind`, `target_type`, `target_id`, `display_mode`, `occurred_at` | | Contexto mínimo para futuras agregações. |

Ambos seguem soft delete, relação opcional com `user` por `onDelete: SetNull` e índices por período, sessão, visitante, usuário e dimensões de agregação.

Complemento 2026-08-02: em Analytics do psicologo, `important_action_event.action_type="whatsapp_click"` e fonte de
atribuicao por comunidade somente quando `target_type`/`target_id` apontam para `community_post` ou `post_reply`
persistido e de autoria do psicologo. `contact_request` continua fonte do total geral de conversoes WhatsApp, mas nao
tem `community_id`; por isso nao deve ser distribuido por comunidade sem evento de acao com alvo rastreavel. Cliques do
proprio psicologo autenticado continuam excluidos de diagnosticos, ranking e metricas por comunidade.

Complemento 2026-08-02: para detalhar o dropdown de `Video de apresentacao` em Analytics do psicologo,
`important_action_event.path` passa a preservar somente parametros permitidos de busca/filtro do diretorio
(`search`, `q`, `specialty`, `service`, `approach`, `city`, etc.) em novos eventos de acao importante. O agregado
`traffic_sources.sources[].breakdown` usa `psychologist_video_whatsapp_click` real para separar cliques entre
`Explorar` e `Resultados de busca`; os principais termos exibidos em `Resultados de busca` derivam apenas de `search`
ou `q` presentes no path permitido. Eventos historicos que ja foram gravados sem query nao recebem backfill e continuam
classificados honestamente como exploracao sem termo textual.

Complemento TASK-85B (2026-07-27): o cadastro de paciente passa a aceitar, de forma opcional, `analytics_visitor_id` e `analytics_session_id` vindos do storage first-party do frontend. Quando `role="paciente"` e `analytics_visitor_id` é válido, o backend grava um `user_background` com `type="patient_signup_analytics_identity"`, `device_id` do cadastro real e `data` seguro:

| Campo em `data` | Tipo | Notas |
|---|---|---|
| `visitor_id` | `String` | Identidade first-party usada para reconstruir a trilha pré-cadastro do paciente. |
| `session_id` | `String?` | Sessão first-party do cadastro quando disponível. |
| `captured_at` | `String ISO` | Momento em que a ponte foi persistida no backend. |
| `source` | `String` | `"patient_registration"` para e-mail/senha e `"google_registration"` para OAuth Google. |
| `role` | `String` | Sempre `"paciente"` neste tipo. |

Essa ponte não altera `page_view_event`, não cria backfill e não identifica cross-device. O dashboard de pacientes usa a ponte apenas para descobrir o `visitor_id` do paciente cadastrado e, então, buscar eventos/sessões reais anteriores ao `user.createdAt`.

Complemento TASK-86 (2026-07-27): o cadastro de psicólogo também passa a aceitar, de forma opcional, `analytics_visitor_id` e `analytics_session_id` vindos do storage first-party do frontend. Quando `role="psicologo"` e `analytics_visitor_id` é válido, o backend grava um `user_background` separado com `type="psychologist_signup_analytics_identity"`, `device_id` do cadastro real e `data` seguro:

| Campo em `data` | Tipo | Notas |
|---|---|---|
| `visitor_id` | `String` | Identidade first-party usada para reconstruir a trilha pré-cadastro do psicólogo. |
| `session_id` | `String?` | Sessão first-party do cadastro quando disponível. |
| `captured_at` | `String ISO` | Momento em que o cadastro persistiu a ponte. |
| `source` | `String` | `"psychologist_registration"` ou `"google_registration"`. |
| `role` | `String` | Sempre `"psicologo"` neste tipo. |

O dashboard `/psicologos` usa `psychologist_signup_analytics_identity` somente para a coorte de psicólogos cadastrados no período selecionado, buscando `page_view_event` e `visitor_session` reais do mesmo `visitor_id` anteriores ao `user.createdAt`. Pacientes, visitantes que nunca viraram psicólogo, backfill e identificação cross-device permanecem fora da métrica. Pacientes e psicólogos usam tipos diferentes de `user_background` para evitar mistura de papeis.

Complemento TASK-88 (2026-07-27): `AdminPsychologistsDashboardPlanSegmentSummary` tambem expoe `pre_signup_conversion`. Cada segmento (`all`, `subscribers`, `free`, `courtesy`) reutiliza a mesma coorte de psicologos cadastrados no periodo, mas filtra os perfis pelo segmento de plano antes de resumir a trilha pre-cadastro. Nao ha nova tabela, migration, backfill ou identificacao cross-device; o filtro de plano e apenas uma visao segmentada dos eventos first-party reais ja descritos na TASK-86.

## SEO e metadados públicos

Adicionado na TASK-141 para permitir que o Admin configure metadados das páginas públicas sem editar código e sem afetar áreas privadas/noindex.

`site_seo_setting`:

| Campo | Tipo | Notas |
|---|---|---|
| `page_key` | `String @unique` | Chave operacional fechada: `default`, `home`, `psychologists`, `psychologist_profile`, `community`, `community_detail`, `community_post`, `community_post_reply`, `top_mentors`, `app_profile`, `app_favorites`, `app_notifications`. |
| `route_path` | `String?` | Rota publica correspondente; pode ser `null` no fallback global e pode conter placeholders de rota dinamica como `/psicologos/[id]`. |
| `label` | `String` | Nome exibido no Admin; não é editável pela tela. |
| `title` | `String` | Título SEO renderizado server-side quando a página usa a configuração. |
| `description` | `String` | Descrição SEO. |
| `keywords` | `Json?` | Lista de palavras-chave normalizadas a partir de texto separado por vírgulas. |
| `og_title`, `og_description`, `og_image_url` | `String?` | Campos Open Graph/social sharing. `og_image_url` e tecnico: na UI Admin a imagem e enviada por upload real e o caminho publico e gerado internamente; caminhos publicos do frontend existentes continuam aceitos como fallback. |
| `canonical_url` | `String?` | URL/caminho canônico opcional. Quando vazio, a página usa sua rota canônica conhecida. |
| `robots_index`, `robots_follow` | `Boolean` | Controle por página para `index/follow`; áreas privadas continuam bloqueadas pelos metadados e `robots.ts` existentes. |
| `updated_by_admin_id` | `String?` | ID do admin que fez a última edição. A auditoria detalhada fica em `admin_activity_log`. |
| `@@index([route_path, deleted])`, `@@index([robots_index, deleted])`, `@@map("site_seo_settings")` | | Consultas por rota e status de indexação. |

A edição administrativa usa `PUT /api/admin/private/settings/seo/:page_key`, valida payload com o validator do backend, persiste em `site_seo_setting` e registra `admin_activity_log` com `domain="site_seo_setting"`, `target_type="seo_metadata"` e `area="seo_metadados"` quando há alteração real. O consumo público usa `GET /api/public/seo/metadata` para retornar apenas metadados seguros, sem dados de auditoria sensível.

Complemento TASK-143: `GET /api/public/seo/community-post/:slug/:id` e `GET /api/public/seo/community-post/:slug/:id/replies/:replyId` expoem metadados publicos derivados somente de `community_post.status="publicado"`, `deleted=false`, comunidade ativa e conteudo ja publico. Para posts com imagem, `og_image_url` usa a imagem publica persistida; para videos, `og_image_url` usa `thumbnail_url` quando existir e `og_video_url` usa `media_url`. Threads preferem a midia/miniatura da `post_reply` e caem para a midia do post raiz. Esses endpoints nao retornam dados de auditoria, autor privado ou campos sensiveis.

Complemento TASK-144: a UI Admin nao edita `site_seo_setting.og_image_url` como campo textual. O operador faz upload de JPG/PNG/WebP em `POST /api/admin/private/settings/seo/:page_key/og-image`; o backend grava o arquivo no storage publico em `seo/og-image/` e retorna um caminho publico gerado internamente para o formulario salvar em `og_image_url`. O update de metadados continua sendo `PUT /api/admin/private/settings/seo/:page_key`, com auditoria em `admin_activity_log` quando `og_image_url` mudar.

Complemento 2026-09-17: a imagem Open Graph padrao gerenciada passa a ser `/lectum-og-default.png`, gerada a partir da logo azul da Lectum em canvas 1200x630. Registros gerenciados que ainda usam o fallback legado `/logo-light.png` podem ser sincronizados para o novo valor sem sobrescrever uploads customizados. As chaves `app_profile`, `app_favorites` e `app_notifications` representam rotas privadas sob `/app` apenas para padronizacao de metadados no Admin; elas permanecem obrigatoriamente `robots_index=false` e `robots_follow=false`, sem virar paginas publicas indexaveis.

Complemento TASK-145: `route_path` e `canonical_url` gerenciados passam a usar URLs publicas canonicas em PT-BR (`/psicologos`, `/psicologos/[id]`, `/comunidades`, `/comunidades/[slug]`, `/comunidades/[slug]/publicacao/[id]`, `/comunidades/[slug]/publicacao/[id]/resposta/[replyId]`, `/comunidades/top-mentores`). Registros existentes com canonicos legados em ingles sao sincronizados para PT-BR sem sobrescrever customizacoes reais.

Complemento 2026-08-03: o link publico de compartilhamento de respostas/comentarios usa `page_key="community_post_reply"` e `route_path="/comunidades/[slug]/publicacao/[id]/resposta/[replyId]"`, separado de `community_post` para aparecer explicitamente no Admin SEO/Metadados e permitir fallback/robots/OG especificos quando o SEO dinamico da resposta nao estiver disponivel.

Complemento 2026-08-22: em posts/respostas com video profissional, `og_title` dos endpoints publicos de SEO usa o nome publico do psicologo no formato `[Nome] na Lectum`, enquanto `title` preserva o titulo editorial da pagina. Links de compartilhamento de video-resposta devem usar a rota canonica de resposta `/comunidades/[slug]/publicacao/[id]/resposta/[replyId]` para que crawlers como WhatsApp coletem metadados da resposta e abram o video dentro da Lectum. A descricao Open Graph (`og_description`) desses videos usa o titulo do post, nao o corpo da resposta, para que cards de WhatsApp exibam a pergunta/titulo como contexto publico.


## Convencao de rotas (frontend e backend)

A auditoria achou namespaces conflitantes nas tasks de comunidade (`/communities` vs `/community` vs `/posts`). Padrao canonico apos TASK-145:

- Frontend publico indexavel fora de `/app`:
  - home/feed agregado: `/` (rota canônica do feed público da comunidade);
  - psicologos: `/psicologos`, perfil em `/psicologos/[id]` (`[id]` = `user.id`) e contato em `/psicologos/[id]/contato`;
  - comunidades: explorar/lista em `/comunidades`, feed agregado em `/`, detalhe em `/comunidades/[slug]`, post em `/comunidades/[slug]/publicacao/[id]` e thread em `/comunidades/[slug]/publicacao/[id]/resposta/[replyId]`;
  - ranking de mentores: `/comunidades/top-mentores`. Rotas publicas antigas em ingles (`/psychologists*`, `/community*`) permanecem somente como redirects permanentes para preservar SEO e links externos.
- Frontend autenticado sob `/app`: perfil do usuario, favoritos, notificacoes, configuracoes, posts do usuario, area profissional e fluxos de interacao/autoria. Exemplos canonicos em PT-BR: `/app/comunidades/sugerir`, `/app/comunidades/[slug]/publicacao/nova`, `/app/publicacoes/minhas`, `/app/publicacoes/salvas`, `/app/profissional/*`, `/app/perfil`.
- `/app` nao deve hospedar paginas publicas indexaveis. URLs legadas sob `/app/community*` e `/app/psychologist*` podem existir apenas como compatibilidade autenticada/noindex ou redirecionamento, nunca como canonicas publicas.

Backend privado/publico operacional:

- **Descoberta/leitura de psicologos**: manter o namespace historico `/api/private/directory/psicologos`, `/api/private/directory/psychologists/:id`, posts/reviews/contact/contact-click/video-watch relacionados. Leituras publicas e abertura/registro de WhatsApp nao exigem sessao; quando o visitante nao estiver autenticado, `contact_request.user_id` fica `null` e a navegacao permanece livre, exibindo apenas dicas/prompts de cadastro quando algum gatilho de produto estiver definido, sem gate bloqueante no CTA de WhatsApp. Interacoes que dependem de identidade do usuario, como favoritos e avaliacoes, validam autenticacao no handler. **Nao** usar `/api/private/psicologos` para descoberta - esse namespace e confundivel com autogestao.
- **Autogestao do psicologo**: `/api/private/psychologist/*` (perfil, CRP, CFP, analytics, assinatura) -> `requireRole("psicologo")`.
- **Relacionamentos/avaliacoes de psicologos por usuario**: `/api/private/user/favorites`, `/api/private/user/favorites/:id`, `/api/private/user/reviews` e `/api/private/user/reviews/eligibility/:id` -> so `_auth`, porque favorito e avaliacao exigem usuario autenticado.
- **Autogestao do paciente**: `/api/private/patient/*` (onboarding; favoritos/follows/avaliacoes legados se mantidos) -> `requireRole("paciente")`.
- **Comunidade/posts**: `/api/private/community`, `/api/private/community/feed/posts`, `/api/private/community/:slug`, `/api/private/community/:slug/posts` e `/api/private/posts/:id` podem responder leitura publica com `optionalAuth`; seguir, sugerir, publicar, upload, comentar, votar, salvar, reportar, editar e excluir exigem autenticacao e permissao no handler. Singular `community`/`posts`.
- **Conta/preferencias compartilhadas** (qualquer autenticado): `/api/private/account/*`, incluindo `GET/PUT /api/private/account/tips` para dicas de onboarding por usuario.
- Cada task deve usar exatamente esses prefixos; divergencia exige atualizar este documento.

## Contrato padrão de API

Reutilizar a infraestrutura existente (ver `ARCHITECTURE.md` e o módulo `auth` como referência viva).

- **Resposta de sucesso** (helper `send`): `{ success: true, status?, message?, code?, data }`. O frontend (`handleReq`) desembrulha `data`.
- **Resposta de erro** (`send`/`error`/`error500`): `{ success: false, status, error, code, ... }`. Status default 400; 401 dispara signout no frontend.
- **Paginação padrão** para toda listagem (TASK-13/19/23/26/28): query `page` (1-based) e `limit` (default 20, máx 50); resposta `data: { data: T[], page: number, pages: number, count: number }` (forma do `PaginationResponse` real do backend). Para feeds/listas muito longas, avaliar cursor por `createdAt`+`id` e `@tanstack/react-virtual` (ver `PACKAGES.md`), registrando em ADR.
- **Sem `select`/`include` vindos do frontend**: o frontend NÃO define o shape dos dados (nada de seleção de campos estilo GraphQL). O backend retorna o conjunto de campos que a tela precisa, definido no service/repository. Não reintroduzir `select`/`include` nos validators/DTOs/repos das rotas de produto.
- **Filtro `deleted`**: toda query de listagem/leitura filtra `deleted: false` diretamente no `where` (soft delete; nunca retornar registros deletados).
- **GET sem corpo**: endpoints GET sem entrada não precisam de validator de body; se usarem o validator, ele já trata `body/query/params` ausentes como `{}` (evita erro `invalid_structure`).
- **Validação**: `validator/index.ts` com o pacote local (`method:"email"`, `"password"` = mín. 10, máx. 128, sem composição obrigatória, `"string"`, etc.). Mensagens de erro traduzidas em `backend/locales/pt/translation.json` (incl. `invalid_structure`).
- **Privado**: exige headers `Authorization: Bearer <jwt>` + `x-device`; `req.auth` traz o `user`. Nunca recriar autenticação.
- **Query keys** (frontend): adicionar famílias em `frontend/src/api/cache/keys.ts` ao lado de `auth.hydrate`; invalidar após mutations que alteram listas/detalhes.

## Ordem de criação sugerida

Para evitar referência a tabela inexistente, criar nesta ordem (cada uma com sua migração):

1. `user.role` + `patient_profile` + `psychologist_profile` (TASK-04/07/09).
2. catálogos `specialty`/`service`/`approach` + joins (TASK-09/13).
3. `psychologist_favorite`/`psychologist_follow`/`contact_request`/`professional_review` (TASK-14/16/17).
4. comunidade: `community` → `community_member`/`community_suggestion` → `community_post` → `post_reply`/`post_vote`/`post_save`/`post_share` (TASK-22..29B).
5. `notification`/`notification_preference` (TASK-29A).
6. `profile_view_event` quando analytics/notificacao de visualizacao entrar no escopo (TASK-20/29B).
7. `subscription_plan`/`professional_subscription`/`billing_address`/`payment_method`/`payment_event` (TASK-31..33) — após TASK-03.
8. `content_video_watch_session` (TASK-75) depois de TASK-71/TASK-72, para analytics first-party de retenção de vídeo de posts/respostas sem backfill.
9. `content_attention_session` (complemento 2026-07-29) depois de `content_video_watch_session`, para medir tempo real de atenção em posts/respostas autorais no viewport sem backfill.

## Complemento 2026-06-26 - mensagens `wa.me` personalizadas

- Links `author.whatsapp_url` e `whatsapp_url` de perfil/listagem/contato passam a incluir mensagem pronta com o mesmo nome exibido no CTA `Fale com ...` do psicólogo quando disponível.
- A partir da TASK-69, esse nome vem prioritariamente de `psychologist_profile.professional_first_name`; se o campo estiver vazio em perfil legado, o fallback continua usando o primeiro nome útil derivado de `user.name`.
- O fallback de primeiro nome útil normaliza espaços, remove prefixos/títulos profissionais de início (`Dr.`, `Dra.`, `Psicólogo`, `Psicóloga`, `Psi`/`Psic.`) e usa o primeiro termo restante que não seja partícula de nome (`de`, `da`, `do`, `das`, `dos`, `di`, `du`, `e`); se não houver nome, mantém fallback genérico.
- Complemento 2026-09-04: a mesma remoção de prefixos/títulos profissionais também se aplica ao próprio `professional_first_name` e ao nome público derivado de `professional_first_name` + `professional_last_name`, porque perfis reais podem ter salvado `Psicóloga`, `Psicólogo`, `Dr.`, `Dra.` ou `Psi` dentro do campo **Nome**. A correção é de leitura/normalização e não exige migration/backfill obrigatório.
- O texto do `wa.me` é contextual: perfil (`encontrei seu perfil na Lectum`), post profissional (`encontrei seu post na Lectum`) e resposta/comentário profissional (`encontrei sua resposta na Lectum`).
- O contrato permanece uma string URL pública; não há exposição do telefone bruto fora do link de intenção.

Complemento 2026-08-02: em Analytics do psicologo, a secao `traffic_sources` passa a priorizar a leitura por
origem logo apos o seletor de periodo. A origem tecnica `direct_link` deixa de ser usada no contrato privado e e
substituida por `profile`, porque representa o perfil publico do psicologo, nao um link direto externo. Cada item de
`traffic_sources.sources[].breakdown[]` passa a expor `metric` e `value` para suportar detalhamentos que nao sao
cliques WhatsApp, mantendo `whatsapp_clicks` preenchido somente quando o item mede WhatsApp. As fontes reais sao:
`important_action_event.action_type=psychologist_video_whatsapp_click` para Video de apresentacao; eventos
`important_action_event.action_type=whatsapp_click` com alvo rastreavel para posts/respostas para Comunidades;
`profile_view_event.source=profile_page` para acessos no dropdown Perfil; e `psychologist_favorite` combinado com
`important_action_event.action_type=psychologist_video_favorite` para separar favoritos por video e favoritos
persistidos sem origem de video registrada. Cliques WhatsApp de Perfil e Favoritos usam somente
`important_action_event.action_type=whatsapp_click` com `target_type="psychologist"`, `target_id` do psicologo e
contexto de pagina/caminho real; `contact_request` continua sendo total geral e nao e redistribuido sem origem.

## Governança legal versionada — decisão de 12/09/2026 (TASK-178)

`legal_document_version`: tipo terms/privacy, número sequencial por tipo, estado draft/published,
título, corpo textual, resumo de alterações, hash SHA-256, revisão otimista, datas e autoria Admin.
Publicação é imediata e imutável; nova alteração exige outro rascunho. Sem exclusão pela API.
`legal_acceptance`: usuário, documento exato, hash, instante de registro no servidor, ação
terms_accept/privacy_acknowledge e declaração de maioridade. Unique usuário/documento; retries
não alteram o primeiro aceite. Sem IP, fingerprint, credenciais ou backfill de evidência antiga.
Tabelas são expansão aditiva. Restrição imutável no banco protege documentos publicados e
atualizações de aceite. Exclusão definitiva do usuário continua sujeita ao fluxo de privacidade
existente; cascade das evidências não transforma seus logs antigos em consentimento novo.

### TASK-178 — história observada de planos (0.1.369)

- `professional_plan_history_coverage`: início verificável da cobertura (uma linha).
- `subscription_plan_history`: revisões observadas de atributos do catálogo que afetam a classificação.
- `professional_subscription_history`: revisões observadas da assinatura, com vínculo ao perfil e exclusão em cascata ao apagar esse perfil.
- Baseline e triggers transacionais não alteram assinatura, pagamento ou entitlement. Antes da cobertura, o plano é desconhecido, não gratuito/pago presumido.
- Atualizações relevantes e exclusões geram novas observações; IDs de gateway, documentos pessoais e notas não são copiados para a história.
- A cobertura de classificação não corta os eventos de Analytics já coletados. A leitura paga pode apresentar eventos anteriores ao upgrade, sem fabricar eventos ausentes.

### TASK-23 - Feed misto e variacao (ADR-0582, 2026-10-09)

Sem alteracao de schema. Elegibilidade do feed passa a aceitar posts originais de
psicologos ativos/verificados sem resposta; pacientes continuam exigindo video-resposta
profissional. Quota global 4:1 antes de paginar, completando com a fila remanescente.
CommunityFeedQuery aceita seed opcional, inteiro positivo ate 2147483647; clientes antigos
continuam suportados. Ranking e variacao limitada permanecem exclusivos do backend.
Campos internos active/deleted do autor/perfil sao usados na selecao, sem novo campo de
resposta publica. Ordenacoes internas das comunidades nao mudam. Midia pronta consultada
em lotes no banco, sem requisicoes individuais ao provider.

## Complemento 2026-10-10 - Aviso de privacidade do paciente (ADR-0585)

user.has_seen_patient_privacy_notice: Boolean, default false. Flag independente das outras dicas; persistida por conta ao clicar Entendi. Nao representa consentimento legal nem altera visibilidade de dados. Expansao com default trata registros existentes, sem remocao de campos. Endpoint existente account/tips com propriedade aditiva; UI tolera ausencia e nunca confirma persistencia por fallback local.

## 2026-10-11 - Metrica privada de conteudo (ADR-0603)

PostListItemDTO.whatsapp_clicks_count?: number no endpoint mine, somente psicologo autenticado e conteudos de sua autoria. Agregacao do important_action_event existente, aliases de post/resposta e exclusao de cliques proprios conforme Analytics. Campo ausente em pacientes, listas salvas e endpoints publicos; nenhuma coluna/migration nova.

## 2026-10-11 - Preflight de exclusao por video (ADR-0607)

PostDetailDTO.has_psychologist_video_reply?: boolean deriva de respostas ativas de psicologos com media_type video. Campo aditivo, sem persistencia nova; a ausencia em backend anterior preserva o tratamento de conflito no DELETE. Para comentarios, GET replyThread existente retorna a subarvore completa; o frontend examina descendentes ativos antes da confirmacao. O DELETE transacional permanece a autoridade em ambos os casos. A lista mine reutiliza outros autores profissionais do feed para Ver mais respostas; Salvos nao muda.

## 2026-10-17 - Resumo semanal WhatsApp (TASK-260)

`contact_request.visitor_key` opcional guarda o hash do identificador aleatorio de navegador ja usado pelo Analytics, nunca IP/fingerprint novo. Conta autenticada tem precedencia. Eventos legados anonimos sem identidade nao permitem deduplicacao retroativa.

`professional_whatsapp_week`: profissional, inicio/fim exclusivo da semana, liberacao, pessoas estimadas, quantidade informada opcional, data de resposta/abertura automatica, notificacao unica opcional e estado de entrega push. Unicidade profissional/semana. Datas em UTC, limites de calendario America/Sao_Paulo. Resposta pertence a semana, nao ao dia de envio. Analytics agrega semanas encerradas dentro do periodo; semana corrente informada entra quando o periodo inclui agora. Nao distribui respostas semanais por dia. TASK-263: registros manuais podem existir sem notificacao; semana atual e quatro anteriores editaveis, antigas somente consulta.
## 2026-11-02 - Exclusao de conta e aceite no cadastro (TASK-309/310)

- `account_media_deletions`: fila duravel sem FK de conta, com hash unico de provider/namespace/chave, tentativas, lease/backoff, conclusao e codigo de erro sanitizado. Nao armazena credenciais nem URL assinada.
- Exclusao remove texto/referencias de midia atomicamente; ancestrais necessarios para respostas de terceiros recebem marcador neutro. Limpeza externa apos commit, idempotente e restrita ao namespace validado; sem backfill.
- Assinatura Mercado Pago cancelada conserva `current_period_end`; entitlement somente ate esse instante. Cancelamentos de planos pendentes/inadimplentes nao criam periodo pago.
- Cadastro novo aceita IDs de documentos de forma aditiva e grava `legal_acceptance` na transacao de criacao. Clientes antigos nao geram aceite presumido. Data exibida corresponde ao documento exato, nunca a criacao da conta.


## 2026-11-10 - Datas independentes de recebimentos Stripe (TASK-323 / ADR-0687)

`billing_financial_receipt.paid_at` registra a transicao paga da InvoicePayment;
`invoice_paid_at` registra a transicao paga da invoice. Sao fatos distintos, ambos
preservados exatamente e cobertos pelo hash imutavel. Nao exigir ordem relativa:
ensaio real de retry retornou alocacao posterior a invoice paga. Cada timestamp
continua obrigatorio, valido e comparado individualmente ao cutoff/now. Periodo
continua com fim maior que inicio. Nova migration troca apenas o CHECK de periodo,
sem reescrever registros nem editar a migration aplicada da fundacao financeira.

## 2026-11-10 - Cobranca Stripe credito-only controlada (TASK-323 / ADR-0688)

- `professional_subscription.collection_policy String?`: opt-in imutavel de contratos
  novos `manual_credit_v1`; null preserva historico e nunca autoriza conversao/cobranca.
- `billing_operation.provider_setup_intent_id String?`: coleta independente anterior
  a assinatura, distinta do PaymentIntent financeiro fixado em provider_intent_id.
- `billing_operation.parent_operation_id String?`, `provider_invoice_id String?` e
  `provider_payment_method_id String?`: operacao interna kind=collection por fatura,
  com metodo autorizado e vinculo opcional ao checkout original. Reutiliza unicidade
  gateway/modo/conta/usuario/request_key deterministica, lease e janela de replay.
- `confirmation_sequence Int default0` e `confirmation_fingerprint String?`:
  checkpoint de cada confirmacao manual, inclusive reconfirmacao posterior ao 3DS;
  resposta ambigua exige consulta do mesmo objeto, nunca cobranca substituta.
- Expansao aditiva, sem alterar dados anteriores; IDs nao sao segredos. Nao armazenar
  client_secret, PAN, CVV, payload ou dados pessoais de cartao. Operacoes internas
  nao aparecem como novas vendas ou operacoes de usuario no contrato legado.

## Historico administrativo financeiro/fiscal (TASK-325)

Novo GET paginado finance/history projeta registros locais de billing_financial_receipt,
payment_event MP e billing_invoice, preservando APIs antigas. Filtro opcional user_id
e todos contratos, inclusive cancelados. DTO minimo separa status financeiro de fiscal,
sem payload/CPF/email/IDs externos; conta/modo/proprietario usados apenas na autorizacao.
Cobertura local nao comprova completude no provider. Nenhuma mudanca de schema.
Download finance/invoices/:id/pdf exige Admin autenticado e user_id associado, resolve
contrato/empresa/modo/conta e revalida SendNF por GET. admin_activity_log registra ator,
alvo local e resultado controlado de acesso, sem documento/URL/chave/dados fiscais.
Nao reutiliza identidade do cliente, nao emite, cobra ou reabre filas.

## Conciliacao de documento fiscal existente (TASK-326)

Sem mudanca de schema. billing_invoice guarda a ultima observacao canonica do
documento SendNF mesmo depois de estorno/encerramento do contrato. CAS compara
snapshot, proprietario, contrato, empresa, ambiente, gateway/conta, pagamento,
documento, referencia, valor/moeda, status/numero, updated_at e lease_token.
Cancelamento confirmado nao regride; falha de consulta preserva o estado anterior.
manual_review com document_id pode retomar GET; sem documento mantem gates de
emissao. Recibos, pagamentos, assinatura e snapshot original nao sao reescritos.

## Custos operacionais administrativos (TASK-330 / ADR-0695)

`admin_operating_expense` / `admin_operating_expenses`: id cuid, timestamps e
soft-delete padrao; currency BRL, amount_cents Int1..99999999; category String
infrastructure/software/accounting/marketing/people/taxes/other; description
3..140; competence_date DateTime @db.Date e paid_date DateTime? @db.Date. Datas
civis, nao instantes. status active|voided, revision Int default1,
created_by_admin_id/request_key UUIDv4/fingerprint inicial imutaveis (unique
ator+request_key), updated_by_admin_id, correction_reason?, void_reason?,
voided_at?, voided_by_admin_id?. Anulacao preserva valor/documentacao original.
Auditoria admin_activity_log atomica, valores controlados e hashes de texto.
Indices para competencia/status/categoria e ordenacao. Sem cascade apagando
lancamentos por exclusao administrativa; IDs de ator preservados para auditoria.
Totais somente lancamentos manuais filtrados, nao custos completos nem lucro.

## Tarifas Stripe observadas (TASK-331 / ADR-0696)

`billing_stripe_balance_fact`: id cuid, gateway/mode/account_id, receipt_id e
receipt_immutable_hash, provider_transaction_id unique por scope, kind
capture|refund|refund_reversal|dispute, source_id/charge_id, currency BRL;
amount_cents/fee_cents/net_cents BigInt assinados, net=amount-fee;
provider_created_at, status pending|available, available_on, immutable_hash e
observed_at/timestamps. Sem payload/PII/texto de provider. Hash exclui campos de
disponibilidade mutaveis e liga scope/recibo/origem/valores/datas de criacao.

`billing_stripe_fee_observation`: id cuid, unico receipt_id+scope, receipt_hash,
state/revision/lease_token/lease_until/cutoff, capture_verified, refunds_cursor/
disputes_cursor, flags de paginas completas, last_error_code fechado e observed_at
/timestamps. Sem cascade removendo fatos/recibos existentes, sem afetar filas
financeiras/fiscais. Cobertura point-in-time/parcial, nao custo completo da conta.

## Muse: projeções somente leitura (TASK-490)

ai_read_access: orçamento/auditoria por credencial, sem PII; ai_read_cursors:
cursor opaco/estado mínimo com TTL; ai_read_state: revisão invalidante por domínio.
ai_content_catalog: IDs já públicos e elegibilidade atual (tombstones preservados);
ai_content_downloads: readiness observada/lease/tentativas, sem URL assinada.
ai_contact_snapshot: evento canônico idempotente vinculado ao contact_request,
atribuição mínima, sessão/visitante pseudonimizados internos, booleanos de click IDs,
classificação sem IP/UA. Não reconstituir histórico anterior à instrumentação.

## TASK-505: medição por entrega
Tabelas aditivas muse_video_deliveries e muse_video_measurements. Ledger vinculado por exposure_id; snapshots validados por observação/revisão, sessão diária pseudonimizada. Sem identidade de paciente, IP, UA ou texto. Ver ADR-0773.


### Preferência social no Muse
A leitura Muse reutiliza psychologist_profiles.social_sharing_authorized,
instagram_collaboration_requested, instagram_username e social_sharing_confirmed_at.
Campos e migration pertencem à implementação de perfil (c22cefa4d); sem cópia
de decisões em tabela Muse. Confirmação nula não é recusa. TASK-503 / ADR-0774.

## Muse P2 (TASK-509)

Migration 20261229180000_muse_contact_lifecycle: contact_requests.muse_canonical preserva a fonte após expurgo; ai_contact_snapshot.permission_key permite exclusão por revogação; ai_contact_active aplica TTL de 30 dias. ai_contact_control mantém OFF/deadline; ai_contact_lifecycle guarda apenas estado/prazo/contagem; ai_contact_tickets guarda vínculo pseudonimizado por cinco minutos; ai_contact_smoke guarda evidência segregada por 30 minutos. Expurgo físico depende de execução autorizada; filtros não comprovam exclusão física. Triggers de revogação e marcador são aditivos. Não há backfill de atribuição ou identidade histórica.
