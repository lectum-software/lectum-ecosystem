# TASK-430 - Retencao medida no navegador

Status: validada localmente; flags publicas desativadas.
Data: 2026-12-20.

## Escopo
Conectar a cobertura real de reproducao ao heartbeat existente, sem inferir
duracao confiavel no cliente. Negociar suporte apos resposta aceita do backend;
servidores antigos continuam recebendo apenas o contrato de exposicao.

## Criterios
- [x] Coletar trechos de midia com tempo efetivo, visibilidade e velocidade.
- [x] Preservar pausa, busca, replay, troca de player e revogacao de permissao.
- [x] Negociar formato e reenviar evidencia cumulativa sem duplicar oportunidade.
- [x] Validar testes locais, navegador com video real e checks afetados.

## Evidencias
20 testes focados do coletor, transporte e ownership passaram. Frontend check
completo passou. Chrome com reproducao real: 4994ms visiveis, nenhum acrescimo
fora da tela, 10004ms apos troca de player e nenhum acrescimo apos revogacao.
Os intervalos reais passaram pelo validador compilado do backend.
12 testes HTTP/PostgreSQL isolado passaram, sem skips. Backend check passou:
1774 testes aprovados, zero falhas e 79 condicionais ignorados. Build e smoke
compilado /health e /ready retornaram 200. Banco isolado encerrado apos testes.
Checks de tasks, ADRs, encoding, segredos, source-safety, tamanho, ciclos,
variaveis, container logging e versao passaram. Sem mudanca visual/rota;
build frontend nao repetido. Runtime pnpm aninhado ainda alerta Node 24.16
abaixo do minimo; revalidar toolchain suportada antes de publicar.

## Limites
Sem mudanca visual, nova dependencia, ativacao remota ou alteracao da fila.
Pontuacao e agregacao continuam separadas da coleta.
Sem push ou deploy. Contrato aditivo; backend antigo recebe apenas exposicoes.
