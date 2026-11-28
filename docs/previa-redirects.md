# /previa/ addresses (28/11/2026)

The home preview that lived under `/previa/` became the home itself (`/` and `/en/`). Devboot One
moved to `/devbootone/`. The GreenVision landing is offline: its address sends the visitor to the
current site. Two old links still carry real traffic (the Instagram links page), so
`nginx/default.conf` keeps redirecting them. Every other `/previa/` address used to redirect to the
home; since the owner's decision of 28/11/2026 it is an unknown address and answers **404** with the
site's own 404 page (see `docs/pagina-404.md`).

Redirects are relative (`absolute_redirect off`) so they keep the public scheme behind Traefik; only
GreenVision is absolute.

| Request path | Status | Response |
|---|---|---|
| `/previa/devboot-one`, `/previa/devboot-one/`, `/previa/devboot-one/<anything>` | 301 | `Location: /devbootone/` |
| `/previa/greenvision`, `/previa/greenvision/`, `/previa/greenvision/<anything>` | 302 | `Location: https://greenvision.agr.br/` |
| `/previa`, `/previa/`, `/previa/<anything>` (e.g. `/previa/x`, `/previa/assets/home.css`, `/previa/devboot-onexyz`) | 404 | the Portuguese 404 page |
| `/en/previa`, `/en/previa/`, `/en/previa/<anything>` | 404 | the English 404 page |
| `/devbootone` | 301 | `Location: /devbootone/` (nginx's own directory redirect; relative, no host/port) |

Notes

- GreenVision is 302 on purpose: "for now". Make it 301 only if the owner decides it is permanent.
- Exact-match locations keep `/previa/devboot-onexyz` out of the Devboot One rule; `^~` stops any
  regex location from taking over. With the catch-all gone, a prefix of either name simply falls
  through to the 404.
- Proof: `loja/tests/test_nginx_previa.py` runs the real config in `nginx:stable-alpine` (the tag
  `docker-compose.yml` uses) with `public/` mounted read-only and probes every row.
