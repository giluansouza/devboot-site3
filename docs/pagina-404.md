# The 404 page (28/11/2026)

An unknown address answers **404** (never 200, never a redirect) with the site's own page.

| Where | Status | Page |
|---|---|---|
| anywhere at the root (`/nao-existe`, `/a/b/c`, `/foo.css`) | 404 | `public/404.html` (Portuguese) |
| under `/en/` (`/en/nope`, `/en/a/b/c`) | 404 | `public/en/404.html` (English) |
| `/404.html`, `/en/404.html` asked for directly | 404 | the same pages: they are `internal`, not addresses of their own |
| a folder without an index (`/img/`) | 403 | nginx's own: left honest, see below |
| under `/loja/`, and `/loja/404.html` asked for directly | 404 | the shop's own `public/loja/404.html`, untouched |
| `/blog/...` | whatever the blog answers | the blog's own behaviour, untouched |

How it works (`nginx/default.conf`)

- `error_page 404 /404.html;` at the server level; `error_page 404` without `=` keeps the status.
- Only 404 is mapped. A 403 (a folder without an index, or a permission error after a bad deploy, as in the
  umask-077 incident of 23/11/2026) stays a 403: "page not found" would hide a broken deploy.
- `location /en/` carries its own `error_page` pointing at the English page; `location = /en/404.html`
  points at itself, so a direct request does not fall back to the Portuguese page. Likewise
  `location = /loja/404.html` points at itself and serves the shop's page.
- The pages are served at any depth, so **every address inside them is absolute** (`/assets/home/...`,
  `/loja/`). A relative one would break at `/a/b/c`. `loja/tests/test_nginx_notfound.py` fails on it.
- The pages carry `noindex`, no canonical and no hreflang.
- They reuse the home: `assets/home/home.css` and `home.js` (tokens, bar, Menu overlay, settings
  panel, light/dark) plus `assets/home/notfound.css` for the page itself.

Copy (the copy owner may reword; tests key on `data-pagina="404"`, not on the words)

| | Portuguese | English |
|---|---|---|
| tab title | Página não encontrada · Devboot | Page not found · Devboot |
| meta description | A página que você procurou não foi encontrada. | The page you were looking for was not found. |
| kicker | Erro 404 | Error 404 |
| heading | Página / não encontrada | Page / not found |
| line | O endereço pode ter mudado ou não existe mais. | The address may have changed, or it no longer exists. |
| primary action | Voltar ao início → `/` | Back to the home page → `/en/` |
| other actions | Loja `/loja/` · Blog `/blog/` · Contato `/#contato` | Store `/loja/` · Blog `/blog/` · Contact `/en/#contato` |
| group label (screen readers) | Para onde ir | Where to go |
