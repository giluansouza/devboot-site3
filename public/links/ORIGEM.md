# Origem dos arquivos desta pasta

Nada aqui é carregado de outro site em tempo de execução: cada marca foi baixada ou copiada do repositório.
Baixadas/copiadas em 2026-11-28.

| Arquivo | Origem | Tratamento |
|---|---|---|
| `assets/hanken-grotesk-latin.woff2` | `public/previa/assets/fonts/hanken-grotesk-latin.woff2` (Hanken Grotesk, variável 400-700, SIL OFL 1.1, ver `public/previa/assets/fonts/LICENSES.txt`) | cópia sem alteração; única fonte da página |
| `assets/greenvision.webp` | marca da GreenVision: `public/previa/greenvision/assets/logo-mark.webp`, que veio de https://greenvision.agr.br/greenvision/logo-mark.png (ver `ORIGEM.md` da prévia) | redimensionada de 192 para 144 px de largura, WebP |
| `assets/confereplaca.svg` | https://confereplaca.com.br/favicon.svg (ícone do próprio site, 64×64) | cópia sem alteração |
| `assets/frotaspro.svg` | https://frotaspro.com.br/images/logofrotaspro.svg, idêntico byte a byte a `public/propostas/logofrotaspro.svg` | cópia sem alteração |
| `/img/devboot-icon.svg`, `/img/devboot-wordmark.svg`, `/img/devboot-wordmark-dark.svg` | kit de marca da Devboot, já em `public/img/` | referenciados no lugar; nenhuma cópia |
| `/img/devboot-share-light-1200x630.png` | `public/img/` | imagem Open Graph |

Sem marca própria no repositório nem no site do produto, a página usa pictogramas de linha (a mesma família das capas do Instagram, em `design/instagram/`):
Devboot One, Loja no Mercado Livre e Falar com a Devboot. A loja cita só o nome "Mercado Livre", em texto; não usa o logotipo deles.

## Textos

| Texto | Onde já existia |
|---|---|
| "Uma empresa de tecnologia" | `public/previa/index.html`, abertura: "Devboot — uma empresa de tecnologia" (sem o "Devboot —", que o logotipo acima já diz) |
| "Software, automação e segurança eletrônica" | mesma abertura: "Software · Automação · Segurança eletrônica" |
| "O sistema que se adapta à sua empresa" | prévia da home, cartão do Devboot One (sem o ponto final) |
| "Câmeras comuns para acompanhar ovinos e caprinos" | prévia da home, cartão da GreenVision |
| "Câmeras, gravadores e controle de acesso Intelbras" | `public/loja/index.html`, description |
| "Débitos, multas e leilão pela placa" | prévia da home, lista de produtos (ConferePlaca) |
| "Gestão de frota: imagem ao vivo, motorista e custo por quilômetro" | prévia da home, lista de produtos (FrotasPro) |
| "Falar com a Devboot" | rótulo do botão de contato da prévia da home |
| mensagem do WhatsApp | `public/previa/assets/home.js`, mensagem geral `devboot` |
| "Conversa pelo WhatsApp" | não existia; rótulo do canal, escrito aqui |

## Versão em inglês

`public/en/links/index.html` (URL `/en/links/`) é a mesma página com o texto em inglês; não tem cópia de arquivo: fontes e marcas vêm de `/links/assets/` e `/img/`.
Os destinos dos botões não mudam (os sites de destino estão em português); só a mensagem pré-preenchida do WhatsApp foi traduzida.
