# TASK-414 - Ingresso persistente posterior a largada

Data: 2026-12-20.
Status: validada localmente; sem ativacao.

## Escopo
Registrar uma unica posicao para elegiveis posteriores a ativacao. O diretorio
fornece seu snapshot validado; o contrato interno pode ser reutilizado pelos
consumidores de comunidade. Nao criar ativacao implicitamente.

## Criterios de aceite
- [x] Ingresso idempotente sob concorrencia, sem refazer sorteio ou posicoes.
- [x] Instante de ingresso persistido; registros antigos usam instante da largada.
- [x] Diretorio inscreve somente apresentacoes elegiveis, sem exigir respostas.
- [x] Resultados globais anteriores ao ingresso conservados sem retroceder a fila.
- [x] Migration expansiva, testes PostgreSQL, check e build locais.

## Operacao
Migration nullable antes do backend; flags atuais continuam desligadas. Rollback
desliga flags, sem remover coluna ou dados. Sem push/deploy nesta task.
O ingresso ocorre na primeira observacao elegivel pelo consumidor conectado;
hooks de publicacao e reconciliacao dos demais contextos ainda devem ser ligados
antes da ativacao do algoritmo. Nao confundir esta etapa com conclusao da TASK-406.

## Validacao
Migration aplicada via backend db:migrate em PostgreSQL isolado 127.0.0.1:55461,
lectum_distribution_test, sem reset ou acesso remoto. Sete testes especificos
aprovados, incluindo duas integracoes reais com banco. Check backend: 1.741
aprovados, 75 integracoes opcionais ignoradas, zero falhas. As duas integracoes
desta etapa foram executadas explicitamente fora da suite padrao.

Build backend e checks de tasks, ADRs, env, encoding, segredos e source-safety aprovados.
Permanece aviso preexistente do runner pnpm: Node 24.16 abaixo do minimo 24.22.1;
revalidar runtime suportado antes de publicar. Sem smoke HTTP/browser nesta etapa;
validacao integrada e saude continuam requisitos de ativacao.
