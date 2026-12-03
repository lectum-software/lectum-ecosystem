# TASK-383 - Aviso de valores antes do WhatsApp

| Campo | Valor |
| --- | --- |
| Status | Implementada localmente; publicacao pendente |

## Escopo aprovado

Primeiro contato: modal Sobre valores, Material Symbols Paid azul, texto aprovado
e botao Entendi, continuar para o WhatsApp. X, Escape e backdrop cancelam sem confirmar.
Confirmacao por conta no servidor e por navegador para visitantes. Sem envio de mensagem.

## Aceite

- [x] Todos os caminhos compartilhados de contato passam pelo aviso antes de tracking ou redirecionamento.
- [x] Persistencia por conta, isolamento entre contas e fallback local sem API.
- [x] Modal fiel a previa em mobile e desktop, foco, cancelamento e clique repetido testados.
- [x] Checks e builds de frontend e backend.
- [ ] Publicacao homolog -> PR -> main sem deploy homolog e verificacao em producao.

## Rollout

Backend primeiro (rota aditiva, sem migration), frontend depois. Se API indisponivel,
o aviso continua aparecendo; confirmacao usa recibo local e tenta sincronizar no proximo contato.
Nao modificar precos, checkout, politicas de contato ou preferencias de marketing.

## Validacao local

Chrome real: componente e provider em 320, 390 e 1440px, com CSS e fonte do produto.
Cancelamento por X/Escape/backdrop, repeticao, reload, troca de conta/rota,
API indisponivel e armazenamento bloqueado verificados no harness de regressao.
Integracao com PostgreSQL isolado em loopback: persistencia real, concorrencia,
isolamento entre contas e ausencia de dados do contato no recibo.
Links do WhatsApp do suporte nao sao alterados. Nenhuma mensagem foi enviada.
Suite backend final: 1578 aprovados, zero falhas, 63 testes opt-in nao habilitados.
O teste PostgreSQL especifico desta entrega foi executado separadamente e passou.
Builds 0.1.891 de frontend/backend aprovados; integracao visual nao substitui teste em iPhone fisico.
0.1.892 classifica a flag opt-in de teste como excluida do template de producao, sem alterar runtime.

## Correcao de retorno (2026-12-03)

- [x] Fechar o aviso nativo antes de liberar o portal de redirecionamento.
- [x] Compartilhar ownership de scroll lock com as demais modais.
- [x] Fechar transicao no retorno do aplicativo e na restauracao via bfcache.
- [x] Testar primeiro contato, contato repetido, retorno e fechamento manual em Chrome.
- [x] Frontend check completo, typecheck, build de producao local e guards de tamanho/ciclos.
- [ ] Publicar a correcao e validar retorno no dispositivo do usuario.

Teste local usa os componentes reais e eventos de ciclo de vida controlados;
nao substitui validacao em iPhone fisico nem realiza contato com profissionais.
25 testes direcionados aprovados sem skips; teste do fluxo mobile repetido em 390px.
