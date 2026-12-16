# ADR-0754 - Elegibilidade editorial pela planilha e anonimato

## Status

Aceita em 16/12/2026 por solicitacao explicita do usuario. Substitui a exigencia de aprovacao humana dos ADRs 0748 e 0749 para a ponte da planilha. Implementacao local, rollout pendente. TASK-391.

## Decisao

A presenca de uma linha completa e valida em Publicações autoriza seu agendamento. A coluna K nao participa da elegibilidade, inclusive se contiver valores antigos Pendente ou Reprovado. Os nomes de campos approved_at e estado approved permanecem no protocolo legado por compatibilidade; passam a representar o instante de validacao da revisao. O importador administrativo manual mantem seu contrato preexistente.

O timer prepara ate dez linhas por passagem, com rotacao por ultima tentativa. Dados e versao Drive formam uma revisao imutavel. Mudanca causa nova preparacao automatica, cancelamento da revisao antiga e reimportacao com confirmacao remota antes da publicacao. A remocao, duplicidade ou invalidade impede confirmacao. Falhas Google nao autorizam publicar. O atraso maximo preexistente de quinze minutos permanece.

Anonimo/Anônimo (caixa e espacos externos ignorados) normaliza para Anônimo. Foto da linha e ignorada e nao e baixada, a ponte permite photo=null e a fila aceita avatar vazio apenas para anonimato. Na publicacao, anonymous=true e editorial_name/editorial_avatar=null acionam a apresentacao anonima existente. Nao altera posts anteriores. IDs e transacoes continuam impedindo republicacao.

## Compatibilidade e rollout

Sem schema, migration, dependencia nova ou variavel nova. Implantar backend antes do Apps Script: backend antigo nao aceita photo=null. Preservar URL, segredo, propriedades e gatilhos. Substituir o codigo e atualizar a mesma implantacao web app, sem reinstalar gatilhos. Coluna K e mantida para preservar posicoes e cabecalhos. Protecao gerenciada de retorno passa a L:M; protecoes antigas de B:J sao retiradas somente para linhas nao publicadas processadas.

Todos os rascunhos completos existentes ficam elegiveis apos instalacao. Efeito solicitado pelo usuario, sujeito a agendamento futuro e demais validacoes. Frontend/admin/video nao precisam de nova logica. Rollback exige pausar publicacao e ponte e reconciliar filas, pois estados automaticos nao comprovam aprovacao humana antiga. Nao converter automaticamente estados em aprovacao humana.

## Validacao

Testes de helpers reais do Apps Script, assinatura HMAC e validacao de URLs; testes de schema e anonimato; fila real com PostgreSQL local isolado cobrindo publicacao unica e reimportacao apos cancelamento. Check/build backend e checks raiz registrados na task. Google real e producao exigem verificacao apos instalacao. Falha no check global por dependencias ausentes em apps nao modificados deve ser explicitada, sem alegar sucesso global.
