# TASK-483 - Medicao da apresentacao no diretorio e perfil

Status: validada localmente; sem ativacao.

## Escopo

Conectar as superficies reais de apresentacao a exposicoes emitidas pelo backend,
revalidando perfil, midia, permissao e identidade. Reutilizar observador de
reproducao e atribuicao de perfil/favorito/contato. Nao alterar filtros, ordenacao
comercial aprovada, lista de profissionais ou layout.

## Criterios

- [x] Entrega revalida apresentacao atual e emite identificador no servidor.
- [x] Recusa, sessao invalida e flags desligadas nao registram exposicao.
- [x] Frontend liga o elemento real e descarta resposta obsoleta na navegacao.
- [x] Perfil/favorito/WhatsApp recebem atribuicao somente da entrega valida.
- [x] Diretorio e perfil preservam navegacao e analytics legados.
- [x] Testes isolados, checks/builds e verificacao real local.

## Operacao

Sem ativacao automatica. Contrato aditivo e falha degradavel: video e contatos
continuam funcionando sem medicao. Nao permitir ID arbitrario de profissional,
midia ou contexto no heartbeat; resolver catalogo antes da entrega. Nenhum dado
de producao sera usado nos testes. Registrar necessidade de schema/env caso
surja na implementacao, antes de qualquer publicacao.

## Evidencias locais

- Sete testes HTTP/PostgreSQL isolados, cinco testes de contrato cliente e cinco
  testes do hook montado em React/Chrome passaram sem skips.
- Callback do player permanece estavel quando chega a exposicao ou muda a
  permissao. Medicao e religada sem provocar novo autoplay do player compartilhado.
- API compilada e frontend real: diretorio individual, diretorio compartilhado
  e perfil, em 390/1440px, registraram mais de cinco segundos efetivos e
  exposicao qualificada. Navegacao para perfil preservou o ID de origem.
- Sem overflow horizontal ou excecao JavaScript; screenshots locais inspecionadas.
  Conexoes externas bloqueadas no teste. Fixture completa removida no finally.
- Typechecks, lint frontend, builds backend/frontend e check raiz integral
  passaram. Build frontend repetido depois do ajuste do callback, com heap 4096 MB.
- Navegacao real repetida apos o ajuste: seis cenarios em 390/1440px aprovados.
- Perfil mede reproducao independentemente, mas seus CTAs preservam atribuicao
  indireta anterior; abrir apresentacao nao sobrescreve a origem da comunidade.
- Health, ready e ping da API compilada responderam 200 na versao 0.1.1029.
- Sem push/deploy, migration ou variavel nova. Flags de producao desligadas.
