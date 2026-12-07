# SEO do site institucional

## Domínio canônico: `https://geekpoptoys.com.br` (06/11/2026)

O domínio principal é **geekpoptoys.com.br, sem www** (decisão do Leo,
06/11/2026). `geeketoys.com.br` é legado **mas continua no ar e em uso**: não se
redireciona para o novo. O SEO resolve-se só pelo canonical — todas as páginas,
em qualquer host, declaram `https://geekpoptoys.com.br`:

| Onde | Fonte |
|---|---|
| canonical / og / twitter da home (HTML estático) | `index.html` |
| canonical / og por rota (`/links`, `/galeria`, `/termos`, `/privacidade`, álbuns) | `SeoHead` → `SITE_URL` em `src/lib/seo.ts` |
| title/description de cada rota fixa (fonte única) | `src/lib/seo-routes.ts` (`ROUTES_SEO`) |
| head estático por rota (`dist/<rota>/index.html`) | plugin `seoShells` em `vite.config.ts` |
| corpo pré-renderizado por rota + `dist/404.html` | `prerenderBodies` em `vite.config.ts` (renderiza `src/entry-server.tsx`) |
| sitemap (com `lastmod` por `git log`) | gerado no build pelo mesmo plugin (`buildSitemap`) |
| robots | `public/robots.txt` (`Sitemap:`) |
| JSON-LD (`@id`, `url`, `logo`, sameAs da loja) | `index.html` (`@graph`) |

`src/lib/seo.test.tsx` trava isso: reprova se o `index.html` citar
`geeketoys.com.br`/`www.geeketoys.com.br`/`www.geekpoptoys.com.br` como URL, se o
sitemap ou o robots mudarem de domínio, ou se o `SeoHead` gerar canonical fora
de `geekpoptoys.com.br`.

**Links de navegação (21/11/2026, decisão do Leo):** loja e clube abrem em
`shop.geekpoptoys.com.br` e `club.geekpoptoys.com.br` (`SHOP_URL`/`CLUB_URL` em
`src/lib/shop-api.ts`; `src/lib/nav-hosts.test.ts` reprova URL `*.geeketoys` fora de
`api.*`/`radio.*`). Quem estava logado ou tinha carrinho no host antigo entra uma vez
deslogado e com o carrinho vazio: sessão e carrinho vivem no `localStorage`, que é por
origem. As chamadas da API, a rádio e o e-mail `contato@geeketoys.com.br` continuam no
legado.

### Domínios na Vercel (projeto geek-toys-home, estado em 06/11/2026)

| Domínio | Configuração |
|---|---|
| `geekpoptoys.com.br` | serve o site (200) |
| `www.geekpoptoys.com.br` | 308 → `https://geekpoptoys.com.br` (desde 27/11/2026, domínio na Vercel) |
| `geeketoys.com.br` | 307 → `www.geeketoys.com.br` (legado, não mexer) |
| `www.geeketoys.com.br` | serve o site (200) (legado, não mexer) |

Não crie redirect dos domínios legados para o novo: o Leo pediu para mantê-los
(«vai ser usado»). Configuração gravada em
`~/.cache/nono/vercel-domains-antes.json` (fora do repo).

## JSON-LD

Um bloco com `@graph`: `Organization` (`/#organization`, dados legais de
`src/lib/company.ts`), `Store` (`/#store`, a loja física: telefone, geo e horário do Perfil da Empresa no
Google, e-mail exibido no site e endereço) e
`WebSite` (`/#website`). Store e WebSite apontam para a Organization pelo `@id`.
O teste confere telefone, e-mail, CNPJ e razão social contra essas fontes —
mudou um contato, mude o `index.html` junto.

Fonte da verdade do telefone, geo e horário: o **Perfil da Empresa no Google**
(Leo, 06/11/2026) — telefone +55 21 98546-4666 (o (11) 91466-2881 segue como
WhatsApp de atendimento no site), pino `-22.9652592, -43.1800191`, Seg–Sex
09:00–19:00 e Sáb 09:00–16:00. O teste trava esses valores.

## Alt das imagens

Fotos fixas da loja (`GallerySection`) têm alt que descreve o que aparece.
Fotos da API usam a legenda; sem legenda, `photoAlt()` monta
"<álbum> na GeekPop & Toys, foto N". Capa de álbum: "Capa do álbum <nome>".

## Head estático por rota (21/11/2026)

Até 21/11 o HTML bruto de **todas** as rotas, em todos
os hosts, trazia title, description e canonical da home; só o JS (`SeoHead`) os
trocava. O plugin `seoShells` (`vite.config.ts`) agora escreve no build um
`dist/<rota>/index.html` para cada rota fixa de `ROUTES_SEO`, com o head próprio
(title, description, canonical, og, twitter e `BreadcrumbList`). O corpo continua
SPA. A Vercel serve o ficheiro antes do rewrite (`vercel.json` não mudou).

- Rota fixa nova no `App.tsx` → entra em `ROUTES_SEO`; `seo.test.tsx` lê os
  `<Route path>` e reprova se faltar (também tamanho e unicidade de title/description).
- `index.html` (home) tem de repetir `HOME_SEO` (teste).
- `lastmod`: último commit dos ficheiros da rota (`sources`); num clone raso a data do
  commit de fronteira é descartada e a rota fica sem `lastmod` (nunca a data do build).
- BreadcrumbList só nas sub-rotas e nos álbuns (`SeoHead` com `crumbs`), nunca no `index.html`.
- Álbuns `/galeria/:slug` não estão no sitemap (vêm da API).

## Corpo pré-renderizado e 404 real (24/11/2026)

- O build renderiza o corpo de cada rota de `ROUTES_SEO` (`renderToString` de
  `src/entry-server.tsx`, num build SSR dentro do plugin) para o `<div id="root"
  data-route>` de cada shell: robôs sem JS leem o `<h1>` e o texto. Dados da API
  (produtos, evento, galeria, rádio) não entram: saem no estado de carregamento.
- **Sem hidratação**: o 1.º render do cliente depende do browser (evento em
  `localStorage`, pista da promo, Natal, `?season=`), por isso o `main.tsx` usa
  `createRoot`, que troca esse HTML num só commit. Antes carrega o chunk da página
  (`preloadRoute`, `src/routes.ts` + `src/lib/lazy-page.tsx`) para não pintar o
  fallback vazio do `Suspense`. CLS medido igual ao anterior (390/1280/1440).
- `vercel.json` já não tem o rewrite SPA: a Vercel serve o ficheiro da rota e o resto
  cai no `dist/404.html` com **status 404** (noindex, sem canonical nem og:url, corpo
  = `NotFound`). Só `/galeria/:slug` tem rewrite para `/galeria/index.html`.
- **Primeira pintura = posição final** (qa 24/11): o build renderiza a reserva da faixa de
  promo a partir da mesma pista (`#promo-hint`, `src/lib/page-data.ts`) e põe depois do
  corpo da home um script inline (`src/lib/first-paint.ts`) que, antes de pintar, publica
  `--promo-banner-h` (medida) e `--natal-banner-h` (janela, `?season=` e dispensa iguais
  aos componentes). Com o JS atrasado 1,5 s o `<h1>` nasce em 212 px (390) e 567 px
  (1440) e não se mexe na montagem; antes nascia em 80/520 e descia. A animação de entrada
  não se repete na montagem (`html[data-prerendered]` em `index.css`).
- **Álbuns**: o build lê `/gallery` e escreve `dist/galeria/<slug>/index.html` com head
  próprio (title, canonical, breadcrumb), corpo do álbum e `#album-data` (1.º render do
  cliente = o álbum). Álbum criado depois do build cai no `galeria/_album.html` (rewrite
  do `vercel.json`): estado de carregamento, sem canonical. Os álbuns entram no sitemap.
  Álbum inexistente: «Álbum não encontrado» com noindex (status 200, a API decide).
- **Uma só meta de robôs** (27/11/2026): o `index.html` tinha também `<meta name="googlebot"
  content="index, follow">`, fixa; o `SeoHead` só troca a `robots`, por isso o 404 e o álbum
  inexistente diziam `noindex` e `index` ao mesmo tempo. Saiu (o omissão já é index);
  `seo.test.tsx` reprova se voltar. Álbum inexistente continua 200 + noindex: o rewrite
  `/galeria/:slug` → `_album.html` existe para álbuns criados depois do build (decisão em aberto).
- **404 manda**: no `dist/404.html` (`data-route="/404"`) o cliente mostra sempre o
  `NotFound`, mesmo que o router case-insensitive case a URL (`/Termos`).
- Rota nova no `App.tsx`: também em `src/routes.ts` (`pageFor`) e, se for dinâmica,
  rewrite no `vercel.json`. `src/entry-server.test.tsx` lê os `<Route path>` e reprova
  rota sem corpo, rota dinâmica sem rewrite e qualquer catch-all no `vercel.json`.

## Search Console: duplicados que não eram a própria canonical (2026-12-07)

Medido no apex, sem seguir redirects: `/termos`, `/links`, `/galeria`, `/privacidade` e os álbuns também respondiam **200 com a barra final**, e `/index.html` (e `/index.html/`) respondia 200. O canonical desses HTML apontava para o URL sem barra / sem `index.html` — não para eles próprios. Não entram no sitemap. O `middleware.ts` faz 301 num salto para o URL canónico, **só** nos hosts `geekpoptoys.com.br` e `www.geekpoptoys.com.br`. `trailingSlash` no `vercel.json` não serve: aplicava-se também a `www.geeketoys.com.br`, que tem de continuar a servir (`/termos/` lá é 200). O matcher não inclui a página canónica nem `/assets/` (o hash do JS tem maiúsculas): essas ficam ficheiro estático.

Caixa: `/Termos` era 404 (o router até casaria, o `404.html` é que manda). `/galeria/Geekpop-night-k-pop` era **200** com `index, follow` e sem canonical; a API trata o slug como sensível à caixa (404) e o JS punha `noindex`. O mesmo 301 dobra para minúsculas. `/contato` e outras rotas que não existem continuam 404 — não se inventa página.

`noindex` que fica de propósito: `dist/404.html`, e um álbum a que a API respondeu 404 (shell genérico, para álbuns criados depois do build). As 8 URLs do sitemap são 200, `index` e canonical delas próprias; «rastreada, mas não indexada» nessas é decisão do Google.

## Search Console: validação reprovada a 03/12/2026 (corrigido 05/12/2026)

- Sitemap da vitrine: 8/8 URLs em 200, sem noindex, canonical = URL; 0 links
  internos quebrados (60 caminhos do HTML pré-renderizado das 8 páginas, todos
  200; rota inexistente = 404 real).
- Álbum `/galeria/:slug`: `fetchGalleryAlbum` devolvia `null` para qualquer erro
  e o álbum ainda não pré-renderizado (novo depois do build) saía «Álbum não
  encontrado» + noindex numa falha de rede. Agora só o 404 da API é «não
  existe»; outra falha mostra «Não foi possível carregar o álbum» + «Tentar de
  novo», sem noindex (`Gallery.test.tsx`, resposta × cópia do build).
- Categorias da secção de produtos: a API manda `listed`; a home não liga a
  categoria vazia da loja (a página dela é noindex).

## Desempenho (21/11/2026)

- Fontes self-hosted (`src/assets/fonts/`, OFL) com preload das latin: o CSS do Google
  bloqueava a pintura (~480 ms) e a troca de fonte dava ~0,009 de CLS.
- Faixa de promo acima do hero: entrava ~1,3 s depois e empurrava o hero (CLS 0,09). O
  build grava `/promo` como pista (`#promo-hint`) e o `ShopPromoBanner` reserva a altura,
  invisível, até a API responder; a pista não é oferta nem entra nos preços. `public/boot.js`
  adianta `/promo` e `/events/active`, e a app reutiliza esses pedidos sem esperar por eles.
  Não segurar o primeiro render à espera da API (tentativa de 21/11: LCP 2,66 → 4,16 s).
  A faixa de evento ainda pode empurrar o hero na primeira visita quando houver evento ativo.
- Hero em WebP 768/1280/1920 com `fetchpriority=high` e preload (mesmo `srcset`) só no
  `index.html` da raiz; logo 3D em `<picture media>` (o telemóvel não o descarrega);
  logo da navbar/rodapé em WebP 192 px com dimensões.
- Fotos de produto pedem a miniatura `.thumb.webp` da API (`src/lib/product-thumb.ts`,
  mesma convenção da loja) com recuo para o original no `onError`.
- Rotas secundárias em `lazy()`.
