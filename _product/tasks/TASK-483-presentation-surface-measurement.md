# TASK-483 - Medicao da apresentacao no diretorio e perfil

Status: planejada; sem ativacao.

## Escopo

Conectar as superficies reais de apresentacao a exposicoes emitidas pelo backend,
revalidando perfil, midia, permissao e identidade. Reutilizar observador de
reproducao e atribuicao de perfil/favorito/contato. Nao alterar filtros, ordenacao
comercial aprovada, lista de profissionais ou layout.

## Criterios

- [ ] Entrega revalida apresentacao atual e emite identificador no servidor.
- [ ] Recusa, sessao invalida e flags desligadas nao registram exposicao.
- [ ] Frontend liga o elemento real e descarta resposta obsoleta na navegacao.
- [ ] Perfil/favorito/WhatsApp recebem atribuicao somente da entrega valida.
- [ ] Diretorio e perfil preservam navegacao e analytics legados.
- [ ] Testes isolados, checks/builds e verificacao real local.

## Operacao

Sem ativacao automatica. Contrato aditivo e falha degradavel: video e contatos
continuam funcionando sem medicao. Nao permitir ID arbitrario de profissional,
midia ou contexto no heartbeat; resolver catalogo antes da entrega. Nenhum dado
de producao sera usado nos testes. Registrar necessidade de schema/env caso
surja na implementacao, antes de qualquer publicacao.
