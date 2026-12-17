# Publicacao automatica pela planilha

Versao local atual: ADR-0755 / TASK-392. Instalar o backend atualizado antes do Apps Script.

## Regra atual

Linhas completas e validas em B:J entram automaticamente na fila. K nao controla mais a publicacao, mesmo com valores antigos. Anonimo ou Anônimo no nome (qualquer caixa, espacos externos ignorados) ativa o anonimato nativo; D pode ficar vazio e qualquer foto preenchida e ignorada. Demais nomes podem deixar D vazio para usar as iniciais nativas da Lectum. Quando preenchida, a foto precisa ser valida e pertencer a pasta autorizada. Linhas incompletas, formulas nos dados utilizados, IDs duplicados e horarios vencidos sao bloqueados. Coluna L informa resultado e M recebe somente link confirmado pelo servidor.

Revisoes ainda nao publicadas sao atualizadas automaticamente, sem nova aprovacao. Para impedir publicacao, retire a linha antes do processamento final. Ja publicado nao e apagado nem republicado. Validacao e publicacao nao sao uma transacao distribuida: uma remocao concorrente pode ocorrer apos o commit.

## Atualizar instalacao existente

1. Implantar backend revisado e validado.
2. Concatenar Core.gs, Approval.gs, Bridge.gs e Calendar.gs nessa ordem em Code.gs.
3. Salvar no projeto Google existente e atualizar a mesma implantacao web app para nova versao. Preservar URL, propriedades e manifesto.
4. Nao executar instalarIntegracao novamente. O timer existente processa linhas preenchidas por API ou manualmente.
5. Conferir os resultados no servidor e em L:M. Calendario mantem sua flag separada.

Nenhuma nova variavel, permissao OAuth ou migration. Preservar HMAC e contas proprietarias. Limites existentes: 300 linhas, grade ate 5.000, dez preparacoes/importacoes por passagem. Horarios em America/Sao_Paulo. Para rollback, pausar ponte/publicacao e reconciliar filas antes de voltar ao fluxo de aprovacao humana.

O check.mjs testa politica e criptografia localmente, sem simular servicos Google. Nao comprova implantacao no Google.
