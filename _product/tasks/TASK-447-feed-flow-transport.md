# TASK-447 - Transporte das dobras persistidas

## Escopo
API aditiva para iniciar, retomar e avancar a dobra, com identidade e permissao
atuais, contexto validado no servidor e revisao concorrente. Inicio repetido
reutiliza o snapshot; o navegador nao fornece membros, pontuacoes ou preferencias.

## Aceite
- [x] Contrato estrito, resposta minima e nova flag opcional desligada por padrao.
- [x] Inicio idempotente, inclusive concorrente; sem sobrescrever outro dono/contexto.
- [x] Retomada, avanco, conflito e observacao pendente tratados por HTTP real.
- [x] Ausencia de permissao/sessao/contexto valido nao produz dobra.
- [x] Testes PostgreSQL/HTTP, check geral, build backend e smoke aprovados.

## Operacao e limites
VIDEO_DISTRIBUTION_FEED_ENABLED e opcional e precisa ser exatamente true, junto
das flags de exposicao e resultados. Nao ativar nesta etapa: hidratacao dos posts,
frontend, preferencias completas, mistura de temas, exploracao e validacao de
custo ainda precisam ser integradas antes do uso publico. Feed legado inalterado.
Sem migration ou dependencia nova; rollback de codigo/flag, sem apagar dados.
Identificador UUID de inicio e opaco, fornecido pelo cliente como chave de retry;
propriedade, contexto e validade continuam exclusivamente validados no servidor.

## Evidencias locais
- Check geral do repositorio aprovado na versao 0.1.988.
- 49 testes reais PostgreSQL/HTTP aprovados, sem skips, incluindo concorrencia,
  consentimento, isolamento e retorno do WhatsApp preservando outros interessados.
- Build backend aprovado apos tipar e validar o DTO recebido pelo teste HTTP.
- Smoke compilado: /health, /ready e /ping 200; transporte desligado 204/no-store.
- Sem push, deploy ou ativacao; nenhuma alteracao de schema ou dependencia.
