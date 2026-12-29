# ADR-0775 — Projeções de observabilidade do Muse

Status: validado localmente com limites de cobertura documentados; nenhuma ativação autorizada.

Reutilizar autenticação por domínio, auditoria fechada e cursores opacos.
A leitura de feed usa exclusivamente entregas/observações persistidas. Não infere
pulo de ausência de telemetria. Separar período civil e estado corrente da leitura:
fechamento do dia não garante fechamento de todas as observações.
Paginação por grupo com limites explícitos; consultas excessivas falham sem
retornar agregados truncados. Nenhum identificador de sessão ou paciente sai.
Coleta permanece desligada; retenção limita disponibilidade histórica.
Migrations novas dependem da reserva entre chats, sem editar migrations aplicadas.

A captura histórica usa triggers de fatos mínimos e uma integração canônica Stripe.
Migrations 20261229010000 e 20261229011000 reservadas e aplicadas no banco local.
As preferências sociais e o algoritmo não foram alterados. O complemento Stripe
é transacional: quando habilitado, falha de histórico impede o commit da projeção,
que deve ser repetida pelo processamento de cobrança. Validar latência no piloto.
Não usar apenas status local cancelada nem avanço de período como prova de eventos.
Catálogo novo aceita pares aprovados, slugs seguros e revisão explícita; JSON em
arquivo montado pode ser substituído atomicamente, sem deploy, em todas instâncias.
Monitoring filtra candidatos paginados: página vazia não encerra scan com cursor.
Limites da leitura feed protegem memória; 422 é explícito e não significa ausência.
