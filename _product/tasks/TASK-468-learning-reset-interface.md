# TASK-468 - Limpeza do aprendizado pela interface

Status: validada localmente, sem publicacao.

## Escopo

Conectar o bloco aprovado de historico na pagina de preferencias ao contrato
real da TASK-466. Invalidar funil local e retomada de reels somente apos ACK,
sem trocar identidade de analytics, consentimento, preferencias ou contatos.
Referencia visual: previa local aprovada; componentes e tipografia reais.

## Criterios

- [x] Confirmacao real, cancelamento, falha e protecao contra troca de conta.
- [x] Geracao por titular invalida continuacoes antigas e outras abas locais.
- [x] Feed novo nao reutiliza ID encerrado; reels nao restauram aprendizado antigo.
- [x] Visitante usa somente identidade preexistente, sem criar permissao.
- [x] Testes, browser mobile/desktop, checks e build aprovados.

Nao inclui consolidacao de 90 dias nem novas fontes pessoais de aprendizado.

Validacoes locais: 5 testes de contrato/geracao, Chrome 320/390/1280 com API
controlada e componentes/Manrope/CSS reais, 26 testes de reels e 2 testes do host
incluindo reset entre abas e Back. Falha, retry, cancelamento, foco, troca de
conta e visitante com identidade existente exercitados. Build frontend aprovado;
servidor local 3179 responde version 0.1.1014, preferencias 200 e editar perfil 307.
Check raiz integral aprovado em .tmp/task468-root-check.log. Sem push/deploy
e sem ativar medicao/distribuicao. Hook real do feed confirmou que falha nao
troca seu ID e ACK inicia um novo. Versao local 0.1.1014.
