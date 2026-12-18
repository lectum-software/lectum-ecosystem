# ADR-0744 - Sobreposicao do editor de respostas (TASK-381)

Status: implementado localmente; validacao nativa iOS pendente.

## Extensao global (2026-12-05)

A protecao pontual do composer nao cobre busca, login, cadastro, perfil e modais.
Carregar focus-zoom.css no layout global de cada app, sem dependencia entre apps.
Em max-width 767px ou any-pointer coarse, campos editaveis recebem font-size
max(16px, 1em, var(--lectum-focus-font-size, 0px)) com prioridade sobre utilities.
A variavel permite preservar fontes maiores intencionais, como OTP (1.25rem).
Nao mudar font-size do html, texto de conteudo ou placeholder especifico do composer.
Nao reduzir fonte so no blur, escalar campos via transform, redefinir viewport
dinamicamente nem cancelar eventos de gesto. Zoom manual permanece disponivel.
Desktop com ponteiro fino fica intacto. Admin usa touch-action manipulation para
evitar ampliacao por toque duplo, preservando pan e pinch.
Campos hospedados de pagamento recebem fontSizeBase/fontSizeMedium de 16px nas
opcoes oficiais ja tipadas dos SDKs; sem mudar o fluxo ou realizar pagamentos.
CSS nao controla ajustes de acessibilidade do sistema nem garante comportamento
de terceiros: teclado e zoom nativos exigem teste em iPhone real.
Sem API, banco ou nova dependencia; publicar frontend/admin apos validacao.

O retorno do usuario em 30/11/2026 confirma que a fonte de 16px nao resolveu
o campo encoberto pelo teclado. O placeholder tambem ficou maior que o aprovado.

Manter 16px no elemento editavel em toque e aplicar text-sm somente ao
pseudo-elemento do placeholder. Assim o aviso volta ao tamanho anterior sem
reduzir a fonte utilizada pelo navegador para decidir o zoom de foco.

Usar a sobreposicao medida entre o rodape e visualViewport (altura mais offsetTop),
sem exigir innerHeight - visualViewport.height >= 100. As alturas podem encolher
juntas enquanto o rodape permanece fora da area visivel. Preservar foco,
protecao de pinch zoom, clamp e compensacao nao acumulativa. Nao alterar Reels
embutido nem composer inline, que nao usam esta correcao de rodape.

Testes cobrem janela reduzida, pan, fechamento e medidas repetidas; Chrome
confere CSS real em 320/390/844/1440px. Isto nao reproduz o teclado nativo:
confirmacao final exige iPhone real. Sem publicacao automatica.

## Excecao visual dos perfis (2026-12-17)

A pedido do usuario, os formularios de perfil pessoal e profissional passam a
exibir tambem valores preenchidos e seletores nativos em text-sm quando fora de
foco, igual aos seletores menores. O escopo lectum-profile-fields substitui a
decisao de tamanho constante somente nesses formularios. A fonte de 16px durante
o foco mobile permanece; ha variacao de tamanho ao editar, sem mudar peso, cor,
texto, dimensoes dos controles ou dados. Sem transform, bloqueio de gestos ou
mudanca de viewport. Chrome verifica repouso/foco em 390/1280; Safari e teclado
no iPhone ainda exigem validacao no aparelho. Demais telas e admin inalterados.
