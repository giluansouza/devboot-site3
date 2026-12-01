"""Every /loja/ page carries the home's header: same markup, same stylesheet, same script.

The owner asked (28/11/2026) for "the same header on the shop". The home (public/index.html) is the
reference; the shop renders it from one template (loja/static/cabecalho.html) and loads the shared
`/assets/header/header.css` and `header.js`. These tests pin the three ways it could drift: the
markup, the links, and the assets that make it look and behave the same.

Differences the shop is allowed, and the only ones: the brand and the in-page anchors point at the
home (`/`, `/#produtos`), Loja is marked as the current page, and the shop is Portuguese only, so
the panel has no Idioma row.
"""
import re
import unittest
from pathlib import Path

import gerar
from tests.pagina import Pagina
from tests.test_landing_nav import NavLists

RAIZ = Path(__file__).resolve().parents[2]
PUBLIC = RAIZ / "public"
HOME = (PUBLIC / "index.html").read_text(encoding="utf-8")
HEADER_CSS = PUBLIC / "assets" / "header" / "header.css"
HEADER_JS = PUBLIC / "assets" / "header" / "header.js"


def paginas_da_loja():
    dados, tokens = gerar.carregar(RAIZ)
    arquivos = gerar.renderizar(dados, tokens, RAIZ / "loja" / "static", PUBLIC / "loja" / "img")
    return {k: v.decode("utf-8") for k, v in arquivos.items() if k.endswith(".html")}


PAGINAS = paginas_da_loja()


def bloco_do_cabecalho(html):
    """The header, the Menu overlay and everything in them: from <header class="bar"> to the end of the overlay."""
    m = re.search(r'<header class="bar">.*?</header>\s*<div class="menu" id="menu" hidden>.*?'
                  r'<div class="menu-foot">.*?</div>\s*</div>', html, re.S)
    assert m, "no header block found"
    return re.sub(r">\s+<", "><", m.group(0))


def listas(html):
    p = NavLists()
    p.feed(html)
    return p.lists


def o_da_loja(html_da_home):
    """What the home's header block becomes in the shop: the three allowed differences, spelled out."""
    b = html_da_home
    b = b.replace('<a class="brand" href="#topo"', '<a class="brand" href="/"')
    b = re.sub(r'<p class="dial-h">Idioma</p><div class="seg" data-set="lingua">.*?</div>', "", b, flags=re.S)
    b = b.replace('href="#produtos"', 'href="/#produtos"').replace('href="#contato"', 'href="/#contato"')
    b = b.replace('<a class="ul" href="/loja/">Loja</a>', '<a class="ul" href="/loja/" aria-current="page">Loja</a>')
    b = b.replace('<a href="/loja/"><span class="mn">↗</span><span class="ml">Loja</span></a>',
                  '<a href="/loja/" aria-current="page"><span class="mn">↗</span><span class="ml">Loja</span></a>')
    return b


class CabecalhoIgualAHome(unittest.TestCase):
    # @covers-existing: sanity guard for the loops below; they would pass vacuously on an empty page set.
    def test_there_are_pages_to_check(self):
        self.assertIn("index.html", PAGINAS)
        self.assertIn("404.html", PAGINAS)
        self.assertGreater(len(PAGINAS), 5)

    def test_every_page_carries_the_homes_header_markup_with_only_the_allowed_differences(self):
        esperado = o_da_loja(bloco_do_cabecalho(HOME))
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                self.assertEqual(bloco_do_cabecalho(html), esperado)

    def test_bar_and_menu_lists_are_the_homes_with_loja_marked_current(self):
        da_home = listas(HOME)
        for k, html in PAGINAS.items():
            for nome, links in listas(html).items():
                with self.subTest(page=k, list=nome):
                    self.assertEqual([t for t, _ in links], [t for t, _ in da_home[nome]])
                    self.assertEqual(dict(links)["Loja"], "/loja/")
                    self.assertEqual(dict(links)["Blog"], "/blog/")
                    self.assertEqual(dict(links)["Segurança"], "/loja/")
                    self.assertEqual(dict(links)["Produtos"], "/#produtos")
                    self.assertEqual(dict(links)["Contato"], "/#contato")

    def test_the_wordmark_links_to_the_home(self):
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                self.assertRegex(html, r'<a class="brand" href="/" aria-label="Devboot, início">')
                self.assertIn('src="/img/devboot-wordmark.svg"', html)
                self.assertIn('src="/img/devboot-wordmark-dark.svg"', html)

    def test_the_gear_button_has_its_accessible_name_and_the_panel_has_no_language_row(self):
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                self.assertIn('<span class="sr">Ajustes</span></button>', html)
                self.assertIn('aria-controls="dial-panel"', html)
                self.assertIn('class="dial-x" type="button" aria-label="Fechar"', html)
                self.assertIn('data-set="tema"', html)
                self.assertIn('data-set="mov"', html)
                self.assertNotIn("Idioma", html)
                self.assertNotIn('data-set="lingua"', html)
                self.assertNotIn("English", html)

    def test_the_old_shop_nav_is_gone(self):
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                for velho in ("/#desenvolvimento", "/#cftv", 'id="themeBtn"', 'id="burger"', 'class="nlink"',
                              'class="nav"', 'id="links"'):
                    self.assertNotIn(velho, html)

    def test_no_dead_anchor_survives_in_the_generated_files(self):
        for arq in (PUBLIC / "loja").rglob("*.html"):
            with self.subTest(file=str(arq.relative_to(PUBLIC))):
                texto = arq.read_text(encoding="utf-8")
                self.assertNotIn("/#desenvolvimento", texto)
                self.assertNotIn("/#cftv", texto)


class MesmosArquivosQueAHome(unittest.TestCase):
    def test_the_header_assets_exist(self):
        self.assertTrue(HEADER_CSS.is_file())
        self.assertTrue(HEADER_JS.is_file())

    def test_the_home_and_the_english_home_load_them_too(self):
        for arq in ("index.html", "en/index.html"):
            with self.subTest(page=arq):
                p = Pagina((PUBLIC / arq).read_text(encoding="utf-8"))
                self.assertIn("/assets/header/header.css", [h.split("?")[0] for h in p.hrefs("link")])
                self.assertIn("/assets/header/header.js",
                              [a["src"].split("?")[0] for t, a in p.links if t == "script" and a.get("src")])

    def test_every_shop_page_loads_them_before_its_own_stylesheet_and_script(self):
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                p = Pagina(html)
                css = [h.split("?")[0] for h in p.hrefs("link") if "/assets/" in h or "loja.css" in h]
                self.assertEqual(css, ["/assets/header/header.css", "/loja/loja.css"])
                js = [a["src"].split("?")[0] for t, a in p.links if t == "script" and a.get("src")]
                self.assertEqual(js, ["/assets/header/header.js", "/loja/loja.js"])

    # @covers-existing: the shop never loaded home.css; this pins the decision to share header.css, not the whole home sheet.
    def test_the_shop_does_not_load_the_homes_own_stylesheet(self):
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                self.assertNotIn("/assets/home/home.css", html)
                self.assertNotIn("/assets/home/home.js", html)

    def test_the_first_paint_script_is_the_homes_word_for_word(self):
        def inline(html):
            return [re.sub(r"\s+", " ", s).strip() for s in re.findall(r"<script>(.*?)</script>", html, re.S)
                    if "devboot-tema" in s][0]
        for k, html in PAGINAS.items():
            with self.subTest(page=k):
                self.assertEqual(inline(html), inline(HOME))


class TemaEMovimentoSaoOsDaHome(unittest.TestCase):
    def test_the_script_stores_the_same_two_keys_the_head_script_reads(self):
        js = HEADER_JS.read_text(encoding="utf-8")
        self.assertIn("'devboot-tema'", js)
        self.assertIn("'devboot-movimento'", js)

    def test_the_shops_own_script_no_longer_runs_a_theme_button_or_a_menu(self):
        js = (RAIZ / "loja" / "static" / "loja.js").read_text(encoding="utf-8")
        for morto in ("themeBtn", "burger", "data-tema", "devboot-tema", "data-menu"):
            self.assertNotIn(morto, js)

    def test_the_shops_stylesheet_follows_the_homes_theme_attribute_and_the_phone_scheme(self):
        css = PAGINAS and gerar.renderizar(*_entrada())["loja.css"].decode()
        self.assertIn(':root[data-theme="dark"]', css)
        self.assertIn(':root:not([data-theme="light"])', css)
        self.assertNotIn("data-tema", css)
        for morto in (".theme-btn", ".burger", ".nlink", ".iconbtn", ".navr"):
            self.assertNotIn(morto, css)

    def test_the_shop_honours_less_motion(self):
        css = gerar.renderizar(*_entrada())["loja.css"].decode()
        self.assertIn('html[data-motion="menos"]', css)

    def test_the_header_palette_is_the_homes_palette(self):
        """header.css scopes the home's tokens to the header so the shop's own --bg and --line do not leak in.
        Two copies of a palette drift unless something compares them."""
        home = (PUBLIC / "assets" / "home" / "home.css").read_text(encoding="utf-8")
        cab = HEADER_CSS.read_text(encoding="utf-8")

        def tokens(css, abre):
            m = re.search(re.escape(abre) + r"\s*\{([^}]*)\}", css)
            self.assertTrue(m, f"{abre} not found")
            return dict(re.findall(r"(--[\w-]+):\s*([^;]+);", m.group(1)))

        for abre_home, abre_cab in ((":root", ".bar, .menu"),
                                    (':root[data-theme="dark"]', ':root[data-theme="dark"] .bar, :root[data-theme="dark"] .menu')):
            h, c = tokens(home, abre_home), tokens(cab, abre_cab)
            for k, v in c.items():
                if k in h:
                    self.assertEqual(h[k], v, f"{abre_cab}: {k}")
            for k in ("--bg", "--ink", "--line"):
                self.assertIn(k, c, abre_cab)
        self.assertIn("--sig", tokens(cab, ".bar, .menu"))


def _entrada():
    dados, tokens = gerar.carregar(RAIZ)
    return dados, tokens, RAIZ / "loja" / "static", PUBLIC / "loja" / "img"


if __name__ == "__main__":
    unittest.main()
