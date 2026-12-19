# ADR-0765 - Diagnostico administrativo de CPF coincidente

## Status

Aceito em 2026-12-19.

## Contexto

O conflito generico de indicacao nao explica ao administrador a coincidencia
de CPF entre indicador e indicado, inclusive em operacoes anteriores ao diagnostico.

## Decisao

Nas leituras administrativa e autenticada, comparar CPFs validos normalizados das duas contas.
Somente solicitacoes em verificacao, sem teste confirmado, recebem a mensagem
explicita e orientacao que respeita o guard existente de cancelamento seguro.
O CPF do indicador e selecionado internamente, mas nunca serializado na resposta.
Demais conflitos continuam genericos: nao inferir a causa sem evidencia.

## Consequencias

Sem nova tentativa financeira, alteracao de elegibilidade ou registro artificial
no historico. Estados terminais mantem precedencia. O diagnostico reflete os
dados atuais, nao prova qual validacao disparou no passado. O read model do usuario
recebe block_reason opcional (same_cpf ou null), sem documentos. Teste ja iniciado
nao recebe esse diagnostico. A assinatura remove a espera e o refresh nesse caso,
oferecendo suporte e o cancelamento somente quando autorizado pelo guard existente.
Minhas indicacoes usa a mesma mensagem. Erros temporarios mantem o comportamento
anterior. Nao presumir cobranca ou pendencia financeira. Backend e frontend devem
ser publicados; nao ha migration. Componentes visuais existentes sao preservados.
