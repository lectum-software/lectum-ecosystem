# TASK-495 - Acompanhamento interno de pulos rapidos

## Regra aprovada

Ultimos 30 dias, 100 passagens mensuraveis de pelo menos 30 visitantes distintos,
taxa de abandono antes de dois segundos pelo menos duas vezes a referencia no
mesmo contexto. Falhas de reproducao nao contam. Sem penalidade ou mensagens.

## Implementacao

Persistir encerramento confirmado e confiabilidade da reproducao no recibo
existente. Campos opcionais sem backfill: historico sem evidencia fica fora.
Referencia exclui o profissional avaliado, separa superficie/comunidade e exige
tambem 100 passagens e 30 visitantes. Referencia sem nenhum pulo nao oferece
base para uma comparacao relativa; resultado insuficiente, nunca alerta por zero.
Identidades de conta e visitante so se unem por vinculo comprovado, sem fingerprint.
Consulta interna, somente agregados. Nenhuma remocao de conteudo.

## Operacao

Com o banco de destino verificado explicitamente:

```sh
pnpm --dir backend exec tsx src/operations/video-distribution/inspect-quick-skips.ts <professional-id>
```

Retorna null sem profissional/ativacao, insufficient_data sem amostra comparavel,
frequent_quick_skips para acompanhamento e not_flagged nos demais casos.
Consulta de janela recente apenas; nao cria historico permanente de diagnosticos
nem usa marcadores pessoais de visto/pulado como se fossem eventos de passagem.
Backend anterior rejeita campo novo com 400: frontend repete contrato antigo uma
vez, se ainda permitido. Sem nova permissao ou coleta fora do fluxo existente.

## Aceite

- [x] Medicao de encerramento distingue falhas, retries e clientes antigos.
- [x] Politica cobre fronteiras, referencia insuficiente e zero.
- [x] Consulta PostgreSQL isola contexto, janela, titular e ativacao.
- [x] Migration aditiva local, checks, builds e ADR; fechamento em commit sem deploy.

## Evidencias locais - 2026-12-25

- Migration aplicada somente em loopback 55461/lectum_distribution_test, sem reset.
- 407 testes de distribuicao PostgreSQL, sem skips ou falhas.
- 38 testes HTTP adicionais apos a verificacao de compatibilidade do finish.
- Check backend: 1818 aprovados, 103 opt-in ignorados, zero falhas.
- Check frontend completo aprovado; check raiz integrado concluido na TASK-496,
  com frontend, backend, admin e video sem falhas.
- Reproducao com Playwright disponivel: 47 testes aprovados, nenhum skip.
- Builds backend/frontend aprovados; health/ready/ping 200 em 0.1.1039 antes do bump.
- Nenhum endpoint produtivo, envio, push, deploy ou ativacao executado.
