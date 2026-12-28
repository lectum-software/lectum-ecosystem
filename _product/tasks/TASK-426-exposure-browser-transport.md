# TASK-426 - Transporte de exposicoes no navegador

Status: validada localmente; emissor do feed pendente.
Data: 2026-12-20.

## Escopo
Conectar o coletor qualificado ao endpoint existente quando o chamador fornecer
um ID de exposicao emitido pelo servidor. Nao fabricar IDs no cliente nem ativar
a coleta antes da emissao confiavel no feed.

## Criterios
- [x] Uma requisicao por exposicao em voo, snapshot cumulativo e retries limitados.
- [x] Recusa/flag desligada encerram envio; permissao e identidade rechecadas.
- [x] Troca de player preserva acumulador e relogio sem contar dois players.
- [x] Testes automatizados, navegador real e checks frontend/raiz.

## Deploy e rollback
Sem env, migration, dependencia ou layout novo. Flags backend existentes continuam
desligadas. Campo opcional distributionExposureId preserva clientes antigos.
O feed ainda nao o emite; a integracao publica permanece pendente. Sem push/deploy.

## Limites
Estado apenas em memoria deste documento, isolado por permissao/visitante/sessao.
No maximo 100 exposicoes por documento, sem expulsar IDs e reiniciar contagens.
Limite de 1000 intervalos por exposicao permanece. Saturacao perde telemetria,
nao afeta reproducao. Cada entrega tem no maximo duas retentativas consecutivas;
apos falha terminal nao reinicia durante este documento. Nao ha outbox persistente.
Snapshots acima de 48KB usam fetch normal; fechamento pode perder o ultimo envio.
Revogacao interrompe coleta e tentativas, mas nao desfaz uma requisicao que o
servidor ja tenha recebido. Backend sempre revalida sua permissao atual.

## Evidencias locais
- Onze testes de coletor/transporte passaram, nenhum ignorado. Incluem coalescencia,
  reenvio, timeout, recusa, resposta invalida, identidade, revogacao e troca de player.
- Chrome isolado, stream real de video: 4973ms visiveis; 4973ms apos sair da tela;
  9944ms apos substituir o player; 9944ms apos revogar. Nenhuma sessao pessoal usada.
- Check completo frontend passou: Biome, ESLint, privacidade, TypeScript e suites
  de regressao. Suites browser opcionais preexistentes continuam ignoradas sem
  PLAYWRIGHT_MODULE no check geral; teste browser afetado rodou separadamente.
- Checks raiz de versao, container logging, tasks, ADRs, env, tamanho, encoding,
  source-safety, segredos e ciclos passaram. Build nao exigido: sem UI/rota nova.
- Versao local 0.1.967; sem banco, provider ou ambiente publicado acessado.
- Integracao real do emissor do feed com o navegador e banco ainda nao validada;
  nao confundir testes deste transporte com conclusao da TASK-406.
