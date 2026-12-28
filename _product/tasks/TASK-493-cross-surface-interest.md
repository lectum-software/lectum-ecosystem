# TASK-493 - Interesse entre telas na dobra carregada

## Escopo

Preservar interesse positivo demonstrado em outra entrega do mesmo profissional,
posterior a entrega atual da dobra, do mesmo visitante/ativacao. Retencao nos
limiares aprovados ou visita ao perfil; cinco segundos sozinhos nao bastam.
Nao creditar essa acao ao video original nem movimentar a fila global.

## Protecoes

Somente evidencias recentes revalidadas no catalogo, com consentimento e dono
atuais. Nao reutilizar evidencia anterior para sustentar indefinidamente dobras
novas. Contato confirmado, ocultacao e indisponibilidade continuam prevalecendo.
Consulta limitada aos cinco membros, ate vinte evidencias positivas recentes por
membro; falta de evidencia valida nao inventa interesse.

## Aceite

- [x] Perfil e retencao em outra entrega preservam o profissional.
- [x] Visitante alheio, evidencia antiga/fraca e catalogo removido nao promovem.
- [x] Evidencia externa nao renova a dobra seguinte sem nova interacao.
- [x] Regressao PostgreSQL, check/build, ADR e commit local; sem ativacao.

## Evidencias locais

- Regressao PostgreSQL isolada: 387 testes aprovados, zero skips.
- Teste adicional do fluxo persistido e regressao focada: 86 aprovados,
  zero skips; inclui recibos reais, fechamento da dobra e proxima entrega.
- Nenhuma escrita em producao, nenhuma mudanca visual ou migration.
- Check backend: 1812 aprovados, 101 opt-in ignorados, zero falhas.
- Build aprovado e health/ready/ping 200 no artefato 0.1.1037; commit 0.1.1038.
