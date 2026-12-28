# ADR-0769 - Shell unico durante validacao de acesso

Data: 2026-12-28
Status: aceito

## Contexto

A sessao e a consulta de cadastro podem resolver em sequencia no primeiro
acesso. O ramo de cadastro desmontava a navegacao, trocava o texto e
perdia o espacamento do shell, como documentado na TASK-499.

## Decisao

Exibir o mesmo estado de carregamento ate a conclusao das verificacoes,
mantendo a navegacao existente. Conteudo protegido continua desmontado
enquanto a verificacao esta pendente ou um redirecionamento e necessario.
Falhas de sessao, reset de senha e falhas cadastrais conservam seus fluxos.
Nao usar temporizadores para ocultar erros nem salvar permissao local para
suprimir uma consulta. Cache bem-sucedido segue a ADR-0766.

## Consequencias

Elimina o salto visual confirmado na abertura, mas nao elimina a latencia
de rede nem a validacao obrigatoria. Nao demonstra por si so que toda
ocorrencia de consulta durante navegacao foi reproduzida. Sem backend,
migration ou configuracao nova. Reversao restrita ao frontend.
