# TASK-391 - Publicacao pela presenca na planilha e anonimato

## Escopo

Pedido de 16/12/2026: remover a aprovacao manual da planilha. Linhas completas e validas entram na fila automaticamente. Nome Anonimo ou Anônimo, sem diferenca de caixa/espacos externos, usa o anonimato nativo e dispensa foto. Nao publicar registros historicos novamente.

## Aceite

- [x] Apps Script processa B:J sem depender de K ou recibo de edicao humana.
- [x] Campos invalidos, IDs duplicados, revisao divergente e horario vencido bloqueiam publicacao.
- [x] Nome anonimo dispensa leitura/upload da foto e cria post com anonymous=true e identidade editorial nula.
- [x] Revisao automatica pode substituir item cancelado sem novo clique humano.
- [x] Formato legado da ponte permanece compativel com o backend novo.
- [x] Validacao local do escopo e smoke de dependencias isoladas.
- [ ] Instalacao no Apps Script, promocao revisada e verificacao em producao.

## Rollout

Backend primeiro, depois Apps Script. Sem migration ou novas variaveis. Nao executar instalarIntegracao novamente. Coluna K permanece fisicamente por compatibilidade, mas fica sem efeito. Datas e conteudo continuam sendo responsabilidade de quem preenche. Qualquer linha valida existente e futura podera ser publicada apos ativacao. Retirar uma linha da planilha cancela a revisao ainda nao publicada na proxima conferencia, sujeito ao commit ja em andamento.

## Evidencias

ADR-0754. Node 24.24.0: build do backend aprovado; Biome e typecheck aprovados. Suite backend com ambiente local carregado: 1.602 testes passaram, 64 ignorados, zero falhas. Oito testes editoriais dedicados passaram, incluindo integracao PostgreSQL isolada em 127.0.0.1:55439. /health e /ready retornaram 200. Check Apps Script passou (sintaxe, helpers entre arquivos, HMAC, elegibilidade e anonimato).

Atualizacao de 16/12/2026: usuario autorizou publicacao. Base atualizada com origin/homolog (0.1.909); release 0.1.910. Dependencias locais instaladas com lockfiles preservados. pnpm check completo passou para frontend/backend/admin/video; testes opcionais sem FFmpeg/dependencias externas permaneceram ignorados. Build backend e oito testes editoriais PostgreSQL passaram novamente. Smoke local /health e /ready 200 (a primeira repeticao concorrente teve timeout; repeticao isolada passou). Producao antes da promocao: 0.1.909, /health e /ready 200. Google lifecycle E2E e ativacao em producao ainda pendentes. Navegador automatizado indisponivel por helper_unknown_error; deploy manual no Dokploy e atualizacao da implantacao Apps Script exigem verificacao separada.
