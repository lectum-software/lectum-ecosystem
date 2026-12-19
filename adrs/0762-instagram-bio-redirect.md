# ADR-0762 - Redirecionamento temporario da bio do Instagram

## Status

Aceita.

## Decisao

Usar redirects de next.config.ts, junto aos redirecionamentos existentes,
com permanent: false (HTTP 307) para /psicologos-em-video. O destino absoluto
e a pagina inicial www.lectum.com.br com os tres parametros UTM solicitados.
Nao criar pagina, redirecionamento permanente ou script no navegador.

## Consequencias

A alteracao exige publicacao do frontend. O link nao e adicionado ao sitemap.
Teste usa a configuracao real e o resolvedor de rotas do Next.js.
