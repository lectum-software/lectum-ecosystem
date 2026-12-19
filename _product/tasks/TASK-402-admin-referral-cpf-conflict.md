# TASK-402 - Motivo explicito de autoindicacao no admin

## Escopo

Exibir no admin e na assinatura do usuario a coincidencia de CPF entre
indicador e indicado em solicitacao ainda nao confirmada e em verificacao.
Diagnostico somente de leitura dos dados atuais; nao atribui motivo historico
sem evidencia e nao altera protecoes, pagamentos, dados ou elegibilidade.

## Aceite

- [x] Mensagem explicita para CPF valido coincidente, inclusive com formatacao diferente.
- [x] CPF ausente/invalido nao produz diagnostico de autoindicacao.
- [x] Orientacao respeita a possibilidade de cancelamento seguro existente.
- [x] Estado cancelado/encerrado/confirmado conserva sua precedencia.
- [x] Nenhum numero de documento e adicionado a resposta administrativa.
- [x] Mensagem do usuario informa a regra sem acusacao ou pendencia financeira presumida.
- [x] Conflito nao oferece atualizar situacao nem repetir checkout; conserva cancelamento seguro e suporte.
- [x] Minhas indicacoes informa o impedimento; CPF nunca integra a resposta.
- [x] Testes unitarios, integracao PostgreSQL isolada e verificacoes finais.

## Decisao

ADR-0765. Sem migration ou variavel nova. Campo opcional block_reason no read model
autenticado permite tratar same_cpf sem transformar erro temporario em bloqueio.
Mantidos componentes e layout existentes. Publicacao nao executada.

## Validacao

Check completo do monorepo passou para o diagnostico administrativo inicial.
Integracao PostgreSQL isolada passou com CPF formatado e sem formato, sem
exposicao de documento e com precedencia do cancelamento.

Apos extensao ao usuario: 10 testes frontend e 3 testes backend/integracao passaram;
typechecks frontend/backend e Biome dos arquivos alterados passaram. Previa em
360px e 1280px verificada com Playwright: sem overflow, confirmacao local funcional.
Nenhuma conta real foi cancelada ou alterada.
