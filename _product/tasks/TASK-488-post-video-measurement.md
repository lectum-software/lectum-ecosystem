# TASK-488 - Medicao de videos dentro do post

Status: validada localmente; sem ativacao.

## Escopo

Vincular players de posts originais e respostas a entregas verificadas pelo
servidor, inclusive videos abertos diretamente sem passar pelo feed.
Reutilizar qualificacao, memoria, atribuicao e gates existentes.
Nao creditar oportunidade por carregar o post nem confiar em URL/autor enviados
pelo cliente. Falha da medicao nao pode impedir reproducao.

## Criterios

- [x] Servidor verifica disponibilidade, autor, midia, identidade e permissao.
- [x] Posts originais e respostas inline registram exposicao e memoria reais.
- [x] Entrega atrasada ou troca de identidade nao atribui video errado.
- [x] Reels de discussao sem entrega anterior recebem medicao equivalente.
- [x] Testes HTTP/PG e browser, checks/builds e smoke locais registrados.

## Operacao

Contrato aditivo sob flags existentes de exposicao e resultados. Sem schema,
pacote, ativacao, acesso produtivo ou deploy. Clientes antigos seguem funcionando.
Retomada da dobra ja carregada sera validada separadamente, sem penalizar interesse.

## Evidencias locais

Seis testes HTTP/PostgreSQL passaram: abrir nao qualifica; reproducao validada
grava memoria; disponibilidade, autoria e midia sao revalidadas.
65 testes client/hook/inline/reels passaram apos correcoes de recibo tardio,
pausa manual, troca de conta, revogacao, remount e limpeza de aprendizado.
54 regressoes de players, audio e ownership passaram na rodada anterior.
Receber medicao nao reinicia player nem registra novamente autoplay.
Novos testes de browser usam componentes reais e transporte controlado;
os testes HTTP/banco sao separados. Nenhum contato real foi disparado.
Builds backend/frontend, check raiz completo e smoke local passaram apos os
ajustes finais. Regressao completa da distribuicao: 367 testes, zero skips.
Smoke compilado health/ready/ping 200 em 0.1.1031; bumps posteriores versionam
os commits locais, sem nova ativacao ou artefato publicado.
