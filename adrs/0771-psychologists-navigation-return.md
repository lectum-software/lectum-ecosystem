# ADR-0771 - Continuidade na navegacao de psicologos

Status: Aceita

## Contexto

A listagem gravava a posicao somente ao abrir um perfil e descartava o snapshot
na primeira restauracao. Trocas pelo menu remontavam a lista no inicio.
A versao produtiva atual possui distribuicao global e medicao consentida que
nao existiam no checkout originalmente informado.

## Decisao

Salvar o snapshot enquanto a rota de origem esta montada e restaurar por ID.
Aguardar paginas posteriores sem reproduzir entradas intermediarias. Manter o
snapshot apos restaurar e limpar no logout; validar conta, URL e TTL existente.
Extrair o ciclo de restauracao para testar o hook real com ReactDOM e Chrome.
Nao introduzir uma segunda fila comportamental nem alterar a medicao atual.

## Consequencias

Retornos repetidos preservam o ponto de navegacao, mantendo todos os profissionais.
Se o profissional sair do catalogo, a ordenacao continua sendo a resposta da API.
Nenhuma migration, ativacao de flag ou nova variavel; rollback via codigo.
O harness local de componentes nao comprova o fluxo integrado da aplicacao.
