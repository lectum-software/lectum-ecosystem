# Previa privada com a tela publica

## Decisao
Reutilizar PsychologistProfileLogic, cabecalho, abas, video e detalhes do perfil publicado.
Um adaptador explicito mapeia os campos editaveis, sem CPF, nascimento ou endereco completo.
A previa recebe dados privados do proprio usuario e complementos publicos reais (depoimentos e experiencia).
Sua navegacao de abas e local, sem alterar a URL do editor.

O proprio dono autenticado pode consultar seu perfil e suas abas mesmo quando oculto ou incompleto.
Visitantes diferentes continuam sujeitos aos filtros publicos de elegibilidade.
Contatos, favoritos, compartilhamento e medicao ficam inativos durante a previa.
A faixa vermelha permanece fixa para perfis ocultos; a estrutura abaixo usa os componentes publicados.

## Compatibilidade
Ano de inicio deixa de ser coletado. Valores anteriores permanecem preservados.
Formacao em andamento nao exige ano inicial nem final; titulo e instituicao continuam validados.
Data de retorno usa o CalendarController no modo pt-BR e converte para ISO no envio.
Escolhas existentes de lembrete sao mantidas ao editar; a nova pausa usa auto como padrao.
Sem alteracao destrutiva ou migration.
