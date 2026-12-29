# Lectum → Muse — três fechamentos locais

29/12/2026. Versão 0.1.1054, clone isolado lectum-muse-feed, branch homolog.
Base f7e01170d (0.1.1053). Sem migration nova; social e algoritmo preservados.

## 1. Base real da rota: corrigido

Base real e mantida: /api/private/ai-read/v1.
Montagem: backend/src/main/server/imports/write.ts:372.
Corrigidos o relatório e a entrada /ads/search-terms no OpenAPI. Não havia mudança
de rota no código. Bearer próprio, domínio, limites, revalidação de credencial e
auditoria antes da resposta continuam no wrapper endpoint, sem alteração.

## 2. Analytics: corrigido

Removido teto de 1.000 grupos que gerava 422. Cursor SQL busca 250 agregados por vez
em transação RepeatableRead somente leitura. COUNT DISTINCT é calculado no banco
para cada grupo inteiro; total global separado, sem somar únicos entre campanhas.
Resposta completa ou erro, sem truncamento ou média de médias.
Guardas: SQL 10s, transação 60s, espera 1s; sinal analytics_resource_pressure após
5s ou 10.000 grupos. Sinal não é teto. Publicação de alertas segue desligada.
Resumo completo ainda ocupa memória e é repetido por página HTTP de cliques;
volume máximo real depende do ambiente e continua exigindo observação no piloto.

Teste: 1.502 grupos, 4.506 cliques. Duas consultas em 179ms no banco local.
Três cliques e dois únicos por grupo; apenas dois únicos globais, corretamente.
Grupos nulos/vazios, paginação de eventos e comparação de resumos conferidos.

## 3. Termos: procedimento aprovado e implementação local

Resolução padrão: 28 dias fixos, mínimo de 10 cliques. Semana explícita mantém
mínimo de 5; não se pode sobrepor resoluções do mesmo bloco. Retenção agregada:
730 dias. Importador assume 28_days quando resolution for omitida.

Túlio é responsável por revisar fila e catálogo a cada 28 dias, antes da importação.
Pode remover termo sensível a qualquer momento. Export original e fila têm prazo
de 30 dias, fora do Git; catálogo ativo não recebe esse prazo automaticamente.

Local definido para operação: C:/Users/tulio/Documents/Lectum-privado/Muse-termos,
subpastas exports, review e catalog. Pasta ainda não provisionada: restringir ACL
e compartilhamento antes de receber arquivos. Catálogo: catalog/approved.json,
configurado em MUSE_SEARCH_TERMS_REVIEWED_FILE; apenas versão ativa.

A saída operacional do importador agora inclui:
- source_ref: fingerprint SHA-256 do arquivo exato;
- excluded_totals/excluded_cells: cobertura das exclusões;
- review_pending e review_queue: índices zero-based de linhas fora do catálogo,
  com motivo; sem texto, contato ou identificador individual.

Executar o dry-run a partir do backend:

~~~sh
pnpm exec tsx src/operations/muse/search-terms.ts import CAMINHO_DO_EXPORT
~~~

Sem --apply não persiste agregado. O comando não cria um arquivo de fila
automaticamente: guardar o JSON de saída na pasta privada.

Túlio guarda essa saída na pasta review e resolve os índices no export cujo
source_ref coincide. Revisa, atualiza catálogo e repete dry-run antes de --apply.
A API Muse continua recebendo somente totais excluídos, nunca a fila ou texto
não aprovado. A fotografia aplicada é imutável: não reaplicar com catálogo
diferente; termos aprovados depois só participam de futuros períodos.

Expurgo manual aos 30 dias de criação do export/fila, incluindo cópias e lixeira/
backups acessíveis; revisão não renova prazo. Registrar só data/quantidade.
Nenhum agendamento ou exclusão real foi feito. Remover do catálogo não apaga dado
já importado: se termo sensível existir em payload antigo, desligar leitura e
tratar período afetado antes de reabertura autorizada.

## Evidências

- 8 testes direcionados: 8 aprovados, nenhum skip.
- Escala/deduplicação e captura canônica/fuso no PostgreSQL dedicado 55472.
- Fundação: autenticação, escopos, limites e auditoria.
- Termos: resolução imutável, cursor, revogação, retenção, padrão 28 dias e fila
  sem texto não aprovado. Fixtures removidas.
- Build do backend: aprovado (exit 0). pnpm check completo na raiz: aprovado
  (exit 0), incluindo frontend, backend, admin e vídeo.
- Suíte geral do backend: 1.964 testes, 1.849 aprovados, 115 skips condicionais,
  nenhuma falha. Os 8 testes dedicados acima foram executados sem skips.
- Sem testes com contas, export real ou provedor.

## Estado desligado e autorizações

Verificação local: 14 flags Muse do backend e 2 do frontend desligadas nos
templates; 13 campos de credenciais Muse vazios. Não há configuração Muse nos
arquivos .env locais encontrados nem no processo invocador; ausência mantém
recusa por padrão. Configuração remota não foi consultada.
Nenhum token real gerado. As credenciais fixas dos testes existem só nos processos
de teste. Nenhuma chamada ao Google, mídia ou outro provedor.
Nenhuma rotina Muse agendada/criada. No Agendador do Windows, a busca Muse/Lectum
encontrou apenas tarefas preexistentes de desenvolvimento admin/backend; não foram
alteradas. Destino de alertas e scheduler de produção continuam não provisionados.

Para publicar desligado: autorização separada do usuário, reconferência do lote
com o trabalho paralelo, ordem das migrations existentes e configuração remota
OFF/credenciais vazias, gatilhos e checks do fluxo de publicação.
Este fechamento não cria migration nem aplica banco compartilhado.

Para ativar: autorização explícita posterior e separada por capacidade; credenciais
no cofre/hashes configurados pelo responsável; guarda privada/expurgo operacional;
catálogo humano revisado, conversão Google validada, export de 18/12/2026 conciliado,
aceite controlado e configuração de privacidade/recusa/retenção conforme decisão
registrada, validação de proxy/logs/provedor/custos e destino de alertas.
O aceite histórico de 18/12 e a conversão Google permanecem pendentes.
Não houve push, merge, deploy, publicação ou ativação.

## Arquivos de evidência

Na pasta outputs deste chat:
- muse-three-closures-targeted.log
- muse-three-closures-root-check.log
- muse-three-closures-build.log
- muse-three-closures-config.json

Tempos medidos: testes direcionados 11,24s; suíte geral backend 195,66s;
duas consultas de escala 179ms. Não são estimativas de desempenho em produção.
Banco dedicado após testes: snapshots=0, entregas=0, termos=0.
