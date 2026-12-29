# ADR-0778 — Fontes agregadas de mídia separadas da jornada

Status: validado localmente; operação externa pendente; parâmetros aprovados 29/12/2026.

Termo de pesquisa pertence exclusivamente à fonte agregada Google Ads. Não coletar,
armazenar nem propagar utm_term na jornada individual, mesmo em catálogo aprovado.
Dados antigos não serão apagados em produção nesta tarefa; bloquear novas cópias e projeções.

Importação por export agregado autorizado, sem chamadas ao provedor e sem scheduler.
Semanas fechadas, chave campanha/termo revisado, uma fotografia imutável por semana.
Suprimir células pequenas antes de persistir; não devolver totais que permitam
subtração. Conversão Google tem definição e ação explícitas, não significa contato
clínico, consulta ou clique qualificado interno. Custo por resultado só quando a
conversão estiver validada, com denominador positivo. Sem join com sessões Lectum.
Retenção de termos separada e obrigatória; resumo de vídeo aprovado em 730 dias.

Resumo diário usa páginas de entregas e estatísticas suficientes, sem limite de
100 vídeos/1000 grupos. Substituição atômica em RepeatableRead; falha preserva
fotografia anterior. Alerta de volume/tempo fixo sem identificadores, flag desligada.

Decisão final: 730 dias também para termos; 5 cliques em semana ou 10 em 28 dias.
Blocos de 28 dias ancorados em 05/01/2026, semanas de segunda a domingo. Uma
resolução por bloco, imutável após primeira importação: não publicar semana e 28
dias sobrepostos. Agregados suprimidos e excluídos ficam separados sem texto,
sem corte adicional por campanha; catálogo humano obrigatório impede ingestão
de termos não revisados. Regex sozinha não reconhece nome pessoal; não é garantia
de anonimização. Arquivos originais/catálogo exigem guarda operacional restrita.

Monitoring: fotografia projetada em RepeatableRead, reutilizada nos cursores
existentes por até 24h, sem contato privado ou campos usados só na validação de
perfil. Remoção/indisponibilidade de conta revalidada a cada página.
Live feed e diário percorrem evidências em blocos e recomputam taxas a partir de
estatísticas suficientes. Timeouts continuam guardas operacionais explícitas,
sem truncamento; não equivalem a promessa de capacidade ilimitada.


## Fechamento adicional de 29/12/2026
A base real permanece /api/private/ai-read/v1. Correção apenas documental.
Analytics percorre agregados SQL por cursor de 250 grupos em transação somente
leitura RepeatableRead; DISTINCT é calculado pelo PostgreSQL antes do fracionamento.
Não somar únicos de campanhas para obter únicos globais. SQL10s/tx60s continuam
guardas; erro cancela resposta inteira, nunca retorna fotografia parcial.
Padrão dos termos passa a 28 dias; semana continua explícita e sujeita ao bloqueio
de resolução existente. Fila operacional referencia índices do export, sem texto
na API ou logs. Procedimento aprovado: Túlio revisa fila/catálogo a cada28 dias antes de importar;
export/fila em pasta privada fora do Git, expurgo aos30 dias. Catálogo ativo pode
perder termo sensível a qualquer momento. Remoção no catálogo não apaga payload
antigo; desligar leitura até tratamento autorizado se houver dado já importado.
