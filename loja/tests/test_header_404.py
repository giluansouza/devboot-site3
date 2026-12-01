"""The 404 pages wear the home's header, and load the shared header assets.

public/404.html (Portuguese) and public/en/404.html (English) are served by nginx for any unknown
address, at any depth (/a/b/c). Each carries a copy of its home's header (public/index.html,
public/en/index.html). The header's CSS and script live in /assets/header/ (shared with the home
and the shop); a 404 that loads only home.css and home.js would lose the header's look and its
Menu and gear panel the day the header files were split out. These tests pin both halves, in the
style of test_header.py: the markup, and the assets.

Differences a 404 may have from its home, and only these: it is served at any depth, so the brand
and the in-page anchors are absolute (`/`, `/#produtos`; `/en/`, `/en/#produtos` in English).
The 404 keeps the Idioma row, like the home: it is a site page, in both languages.
"""
import re
import unittest
from pathlib import Path

from tests.pagina import Pagina
from tests.test_header import bloco_do_cabecalho

PUBLIC = Path(__file__).resolve().parents[2] / "public"
PARES = (("PT", "index.html", "404.html", ""), ("EN", "en/index.html", "en/404.html", "/en"))


def ler(rel):
    return (PUBLIC / rel).read_text(encoding="utf-8")


def da_404(html_da_home, base):
    """The home's header block as its 404 page carries it: absolute addresses, the same markup otherwise."""
    b = html_da_home
    b = b.replace('<a class="brand" href="#topo"', f'<a class="brand" href="{base}/"')
    return b.replace('href="#produtos"', f'href="{base}/#produtos"').replace('href="#contato"', f'href="{base}/#contato"')


class CabecalhoDa404(unittest.TestCase):
    # @covers-existing: the 404 pages already carry the home's header and script; this pins it so they cannot drift.
    def test_each_404_carries_its_homes_header_markup(self):
        for nome, home, pagina404, base in PARES:
            with self.subTest(page=nome):
                self.assertEqual(bloco_do_cabecalho(ler(pagina404)), da_404(bloco_do_cabecalho(ler(home)), base))

    # @covers-existing: the 404 pages already carry the home's header and script; this pins it so they cannot drift.
    def test_the_404_keeps_the_language_row(self):
        for nome, _, pagina404, _ in PARES:
            with self.subTest(page=nome):
                self.assertIn('data-set="lingua"', ler(pagina404))

    # @covers-existing: the 404 pages already carry the home's header and script; this pins it so they cannot drift.
    def test_the_first_paint_script_is_the_homes_word_for_word(self):
        def inline(html):
            return [re.sub(r"\s+", " ", s).strip() for s in re.findall(r"<script>(.*?)</script>", html, re.S)
                    if "devboot-tema" in s][0]
        for nome, home, pagina404, _ in PARES:
            with self.subTest(page=nome):
                self.assertEqual(inline(ler(pagina404)), inline(ler(home)))


class Ativos404(unittest.TestCase):
    def test_each_404_loads_the_header_assets_by_absolute_path_before_the_homes(self):
        for nome, _, pagina404, _ in PARES:
            with self.subTest(page=nome):
                p = Pagina(ler(pagina404))
                css = [h for k, h in p.ordem if k == "stylesheet"]
                js = [a["src"] for t, a in p.links if t == "script" and a.get("src")]
                self.assertEqual([c.split("?")[0] for c in css],
                                 ["/assets/header/header.css", "/assets/home/home.css", "/assets/home/notfound.css"])
                self.assertEqual([j.split("?")[0] for j in js], ["/assets/header/header.js", "/assets/home/home.js"])
                for ref in css + js:
                    self.assertTrue(ref.startswith("/"), f"{ref}: a 404 is served at any depth, so every address is absolute")

    def test_the_files_those_addresses_name_exist(self):
        for rel in ("assets/header/header.css", "assets/header/header.js", "assets/home/home.css",
                    "assets/home/home.js", "assets/home/notfound.css"):
            with self.subTest(file=rel):
                self.assertTrue((PUBLIC / rel).is_file())


if __name__ == "__main__":
    unittest.main()
