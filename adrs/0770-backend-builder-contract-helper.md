# ADR-0770 - Auxiliar de contrato no builder backend

Status: Aceita

## Contexto

O build TypeScript inclui testes intencionalmente; a imagem final executa
um smoke de transporte compilado. Um teste de distribuicao importa um
auxiliar CommonJS tipado que existe no checkout, mas faltou no Docker COPY.

## Decisao

Copiar explicitamente o auxiliar e sua declaracao apenas no builder.
Nao excluir testes do build nem ampliar o contexto Docker para o monorepo.
Conservar o runner e seu smoke. Adicionar regressao do contrato de copia
e executar compilacao isolada sem acesso aos scripts do checkout original.

## Consequencias

Sem mudancas de dominio, dados, API ou ativacao de distribuicao.
A lista de entradas do builder deve acompanhar imports auxiliares futuros.
Validacao local de arquivos nao comprova disponibilidade da imagem Linux
ou capacidade da VPS; o deploy manual continua sujeito a verificacao.
