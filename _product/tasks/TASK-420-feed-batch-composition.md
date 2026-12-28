# TASK-420 - Composicao da dobra com catalogo e fila

Status: validada localmente; sem publicacao.
Data: 2026-12-20.

## Escopo
Compor fila persistente, catalogo por profissional, classificacao de videos e
retomada apos contato. Servico interno, nao exposto via HTTP nesta etapa.

## Criterios
- [x] Ordem dos profissionais vem da fila, nao do ranking dos videos/posts.
- [x] Percorre paginas vazias e as duas fontes antes de montar a dobra.
- [x] Classificador nao injeta, duplica ou remove candidatos.
- [x] Preserva interesse e segunda chance; contato remove apenas seu destinatario.
- [x] Recusa de medicao nao reutiliza historico comportamental.
- [x] Testes, TypeScript, checks e build locais.

## Limites
Classificador obrigatorio recebe candidatos reais e retorna sua ordem, sem
inventar pesos ou usar engajamento do post como substituto. Sua implementacao
com evidencias persistidas, limites de trabalho retomaveis, apresentacoes,
estado do funil e consumidor HTTP/frontend ainda sao necessarios antes de ativar.
Nenhuma flag ativada, schema ou layout alterado. Sem push/deploy.

## Evidencias
- Composicao e politica de dobras: 24 testes passaram.
- Catalogo e composicao com PostgreSQL isolado: 9 testes passaram, nenhum
  ignorado. Contato confirmado pendente remove o destinatario antes do worker.
  Classificador no teste tem ordem explicita, nao simula qualidade/conversao.
- Backend check completo: Biome, runtime deps, TypeScript; 1754 testes passaram,
  zero falhas e 78 integracoes opcionais ignoradas. Build passou.
- Versao, tasks, ADRs, tamanho, ciclos, encoding, source-safety, segredos e
  diff passaram. Instancia PostgreSQL local encerrada apos testes.
- Versao 0.1.961. pnpm aninhado ainda alerta Node 24.16 inferior ao minimo
  24.22.1; revalidar runtime suportado antes da publicacao.
- Sem UI alterada; nao houve smoke do funil em navegador ou ambiente remoto.
