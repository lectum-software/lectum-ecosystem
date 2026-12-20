# TASK-433 - Atribuicao backend de video, perfil e contato

Status: validada localmente; desativada.
Data: 2026-12-20.

## Escopo
Persistir entrada no perfil a partir de uma entrega de video validada pelo
servidor. Vincular contatos confirmados a entrega direta ou a ultima entrada
no perfil nas 24h anteriores, sem alterar a contagem global de resultados.
Contrato aditivo para conexao posterior do frontend; sem layout novo.

## Criterios
- [x] Entrada idempotente, com data do servidor, identidade, consentimento e catalogo validos.
- [x] Clique direto e caminho pelo perfil preservam origem e contexto; janela de 24h.
- [x] Recusa, troca de conta, midia indisponivel e origem ausente nao fabricam atribuicao.
- [x] Contrato antigo continua funcionando e flags desligadas nao gravam atribuicao.
- [x] Migracao aditiva aplicada apenas localmente; testes reais PostgreSQL/HTTP.
- [x] Check/build e health/ready locais.

## Evidencias
- Backend check: 1774 aprovados, zero falhas, 82 testes opt-in ignorados.
- PostgreSQL isolado/HTTP: 28 aprovados, zero ignorados, cobrindo entradas,
  catalogo, resultados e origem; inclui ambos os endpoints reais de contato.
- Testes de permissao existentes: cinco aprovados. Sem origem, o endpoint
  de clique preserva insercao simples, sem transacao adicional.
- Build concluido; backend compilado com /health e /ready HTTP 200.
- Migration 20261220200008_distribution_profile_attribution aplicada no
  PostgreSQL local 55461; nenhuma alteracao de dados remotos.
- Validadores de repositorio e versao 0.1.974 aprovados.
- Ressalva: scripts pnpm reportaram Node 24.16.0 abaixo do requisito
  >=24.22.1. Revalidar em runtime suportado antes de publicar.

## Limites
Nao ativa flags nem conecta ainda os links e botoes do frontend.
Nao implementa agregados de conversao nem retencao de 90 dias.
Entregas atuais abrangem originais/respostas de comunidades; emissao de
entregas de apresentacao/diretorio e integracao visual continuam separadas.
Sem push/deploy. Backend antigo ignora os novos campos opcionais.
Rollback: codigo anterior, mantendo expansao do schema. Aplicar migration
antes do backend novo em publicacao futura; nenhum backfill obrigatorio.
