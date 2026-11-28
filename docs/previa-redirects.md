# /previa/ redirects (28/11/2026)

The home preview that lived under `/previa/` became the home itself (`/` and `/en/`). Devboot One
moved to `/devbootone/`. The GreenVision landing is offline: its address sends the visitor to the
current site. `nginx/default.conf` keeps the old URLs alive. Redirects are relative
(`absolute_redirect off`) so they keep the public scheme behind Traefik; only GreenVision is absolute.

| Request path | Status | Location |
|---|---|---|
| `/previa`, `/previa/` | 301 | `/` |
| `/en/previa`, `/en/previa/` | 301 | `/en/` |
| `/en/previa/<anything>` | 301 | `/en/` |
| `/previa/devboot-one`, `/previa/devboot-one/`, `/previa/devboot-one/<anything>` | 301 | `/devbootone/` |
| `/previa/greenvision`, `/previa/greenvision/`, `/previa/greenvision/<anything>` | 302 | `https://greenvision.agr.br/` |
| any other `/previa/<anything>` (e.g. `/previa/assets/home.css`, `/previa/devboot-onexyz`) | 301 | `/` |
| `/devbootone` | 301 | `/devbootone/` (nginx's own directory redirect; relative, no host/port) |

Notes

- GreenVision is 302 on purpose: "for now". Make it 301 only if the owner decides it is permanent.
- Query strings are dropped by `return`. Nothing under `/previa/` took a query that matters.
- Exact-match locations keep `/previa/devboot-onexyz` out of the Devboot One rule; `^~` stops any
  regex location from taking over. The `^~ /previa/` catch-all is the least specific on purpose.
- Proof: the real config run in `nginx:stable-alpine` (the tag `docker-compose.yml` uses) with
  `public/` mounted read-only, every row requested with `curl -sI`. Re-run it after any change here.
