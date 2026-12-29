# TASK-490 - API de leitura Lectum para Muse

| Campo | Valor |
| --- | --- |
| Status | Implementada localmente; aceite externo pendente |
| ADR | ADR-0776 |
| Base | homolog local 48d4d473f412a06c6ce43b7f500749ce336d4c97, sem remoto |

## Escopo autorizado

Revisão 2 aprovada em 21/12/2026. Marco 1: fatias 3, 4A, 4B.
Marco 2 preparado: 2A, 2B, 5A. Nenhum push, merge, deploy, token real,
ativação de coleta ou rotina no provedor. Feed, jornada, sessões diárias completas,
Instagram e coleta de autorização de reuso permanecem fora.

## Critérios e evidências

- [x] Clone independente preservando commits locais; nenhuma escrita no outro checkout.
- [x] Nomes das duas migrations coordenados; aplicação apenas no PostgreSQL dedicado.
- [x] Autenticação por domínio, autorização anterior aos dados, cursor opaco e auditoria durável.
- [x] Catálogo/detalhe público elegível, tombstones, legendas existentes completas.
- [x] Download assinado por 30 minutos somente com readiness persistida recente; GET sem provider.
- [x] Preparo manual limitado a 10 IDs, lock e tentativas limitadas, desativado por padrão.
- [x] Captura idempotente transacional opcional, preservando o gate de permissão existente.
- [x] Snapshot da entrada observada, booleanos sem IDs brutos, classificação sem IP/UA persistidos.
- [x] Séries canônica e legadas separadas, reconciliação desconhecida como null.
- [x] SQL agregado exato para 18/12/2026, timeout e modelo JSON, validado no banco dedicado.
- [ ] Conferência do dia conhecido com export real devolvido pelo responsável.
- [ ] Download de original real após preparo explicitamente autorizado em ambiente controlado.
- [ ] Decisão de finalidade, base de privacidade, aviso, retenção e recusa/revogação para ativar captura.

Testes automatizados usam fixtures transitórias apenas no banco dedicado e não
constituem aceite de dados reais. A tarefa não é declarada funcional em produção.

## Validação

Comandos/evidências finais em MUSE-READ.md e relatório da execução.
Sem alterações visuais. Testes HTTP reais em loopback e PostgreSQL próprio;
nenhuma credencial/provedor remoto nos testes.

## Operação

Migrations aditivas: 20261222021000_muse_read_foundation e
20261222022000_muse_contact_snapshot. Rollback operacional: manter flags desligadas,
revogar hash do domínio, conservar tabelas para compatibilidade; nenhuma reversão
destrutiva. O pool de leitura Muse exige sessão UTC e é limitado a quatro conexões.

## Extensão autorizada — acompanhamento individual (28/12/2026)

Implementar duas rotas GET com domínio monitoring:read, sem migration e sem ativação.
Resumo mínimo: identidade pública quando publicada, plano/status/fim do período,
completude pela regra existente com pendências públicas, última atividade observada,
inventário de publicações e cliques por fonte. Períodos fechados 7/30/90 dias e anterior.
Não inferir renovação, publicação histórica ou ausência de atividade por falta de coleta.
Consulta completa paginada, sem updated_since: snapshot consistente por página, sem
prometer snapshot entre páginas; IDs ordenados, corte de criação na primeira página.
CRM externo: modelo vazio e roteiro manual de próxima ação/retorno, sem envio automático.
Aceite: HTTP/PostgreSQL próprio, escopos, cursor, períodos/fuso, dados privados ausentes,
cliques independentes, ausência de renovação inferida e exclusão de pacientes.

### Aceite local da extensão

- [x] Rotas GET, domínio monitoring independente, cursor, limites e auditoria reutilizados.
- [x] Fatos de perfil/plano/atividade/publicações/cliques com cobertura explícita.
- [x] Pacientes, dados privados e conteúdo de perguntas ausentes do retorno.
- [x] Fim de período separado de renovação; atividade observada separada de login.
- [x] PostgreSQL exclusivo: teste HTTP e casos de cursor, fuso, privacidade e fontes passaram.
- [x] Contrato/OpenAPI e modelo de ficha externa preparados; sem envios ou agenda.
- [ ] Piloto com profissionais reais após conexão/credencial/publicação autorizadas.

Backend check: 1.808 aprovados, 97 ignorados; zero falhas. Integração Muse: 12 aprovados;
último ajuste de contagens sem vídeo validado nos três testes de monitoring.
Schema e módulo de distribuição preservados. Não há migration nesta extensão.
