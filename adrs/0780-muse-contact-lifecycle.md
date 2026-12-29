# ADR-0780 — Ciclo de vida da captura canônica Muse P2

Status: validado localmente; publicação e ativação não autorizadas nesta etapa. Reserva confirmada pelo chat paralelo em 29/12/2026.

O P2 exige recibo de permissão já existente no servidor e ticket emitido pelo backend, vinculado a profissional, sessão pseudonimizada e recibo. Ticket dura cinco minutos; reenvio do mesmo ticket não duplica contato. Depois da expiração/expurgo, o ticket é recusado, sem tombstone individual permanente. Um novo ticket é uma nova ação: não deduplicamos indefinidamente pessoas.

Captura exige flag, segredo de pseudonimização, deadline de ambiente e controle persistido com prazo de até uma hora. OFF impede novas escritas canônicas; transação já admitida pode terminar dentro do timeout. SHARE locks no recibo serializam captura e revogação. Triggers apagam tickets, smoke e snapshots da permissão revogada; histórico agregado operacional não guarda identidade. Recusa impede novos tickets e o navegador descarta payload e cache de atribuição. Isso não valida finalidade/base jurídica do consentimento atual.

Leitores usam view com corte de 30 dias. Expurgo separado, dry-run padrão, flag própria, lock transacional, até 500 itens por conjunto, timeout SQL cinco segundos. Marcador booleano na origem impede reclassificação como legado; não altera regras de distribuição. Registros funcionais de contato e consentimento preexistentes seguem suas políticas próprias; este lote não apaga o cadastro funcional.

Smoke exige credencial interna verificada no servidor, além de permissão; grava em tabela separada com prazo de 30 minutos. Não cria contact_request, portanto não dispara notificação nem resultado de distribuição. Frontend usa resultado do ticket para suprimir o evento do clique no GA4/Meta. Não usar formulário de telefone nem conta/paciente real como fixture.

Migration expansiva 20261229180000_muse_contact_lifecycle; mantém versões antigas compatíveis estruturalmente. Nunca fazer down/reset. Rollback de aplicação somente com captura OFF, pois versão anterior não oferece estes controles. Catálogo social e algoritmo intactos. Nenhuma rotina ou adaptador remoto é instalado automaticamente.

### Bytes da migration

SHA256 aplicado localmente: c67470b5a1d69bf56fc67253c51c889572c90d0da2c73d04b5655618325d58a4. O arquivo possui um CRLF final vindo do rascunho. Como já foi aplicado, seus bytes não foram normalizados. Uma regra nominal -text em .gitattributes impede Git de mudar esse checksum ao preparar o commit; demais migrations e regras permanecem intactas. Comparação futura deve exigir exatamente este checksum.
