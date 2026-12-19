# ADR-0763 - Estado de indicacao na assinatura do usuario

## Status

Aceita para implementacao local; incidente produtivo ainda sem causa confirmada.

## Contexto

O frontend tratava uma solicitacao de teste como plano gratuito comum e apresentava
upgrade. O admin confundia operacao em revisao com ativacao em andamento. Logs
genericos nao distinguiam guard local de falha externa.

## Decisao

Adicionar referral opcional ao billing/current, com consulta local limitada ao
usuario, perfil e identidade Stripe do ambiente. A leitura nao cria tentativas,
nao concede acesso e nao substitui as validacoes financeiras. Teste ativo exige
registro confirmado, assinatura remota e beneficio local ainda vigente.

Reutilizar componentes, tokens e rotas existentes para Minha assinatura. Estados
terminais usam o plano efetivo. Cancelar renovacao nao equivale a encerrar teste.
Acao destrutiva continua exigindo confirmacao e o endpoint existente verifica
novamente a elegibilidade. O frontend nao recebe registros de auditoria internos.

Excluir da descoberta de cobrancas apenas contratos sem assinatura remota. Nao
ocultar contratos remotos inconsistentes. Acrescentar categorias e checkpoints
fechados nos logs; nunca serializar erro, SDK, SQL, stack ou dados de cliente.

## Consequencias

Contrato aditivo, sem migration ou alteracao de direitos. Rollout backend primeiro.
Consulta pode atualizar estado local periodicamente, mas nao tenta pagamentos.
Diagnostico melhor nao significa ativacao recuperada: exige evidencia posterior
da conta real, sem forcar cobranca, reiniciar prazo ou remover protecoes.
