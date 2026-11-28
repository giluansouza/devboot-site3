"""The Devboot One page (public/devbootone/): its footer and its internal links.

The page has no test runner of its own; this is the one place it is pinned. The banner, numbers and
robots meta are the owner's call and are deliberately not asserted here.
"""
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

PUBLIC = Path(__file__).resolve().parents[2] / "public"
PAGE = PUBLIC / "devbootone" / "index.html"


class Pagina(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []          # every href/src of the page, as written
        self.rodape = []        # (text, href) of the anchors inside <footer>
        self._rodape = False
        self._a = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for k in ("href", "src"):
            if a.get(k):
                self.refs.append(a[k])
        if tag == "footer":
            self._rodape = True
        if tag == "a" and self._rodape:
            self._a = [a.get("href"), ""]

    def handle_data(self, data):
        if self._a:
            self._a[1] += data

    def handle_endtag(self, tag):
        if tag == "a" and self._a:
            self.rodape.append((self._a[1].strip(), self._a[0]))
            self._a = None
        if tag == "footer":
            self._rodape = False


def pagina():
    p = Pagina()
    p.feed(PAGE.read_text(encoding="utf-8"))
    return p


def existe(ref):
    """Does a root-relative or page-relative reference land on a file under public/?"""
    caminho = urlsplit(ref).path
    alvo = PUBLIC / caminho.lstrip("/") if caminho.startswith("/") else PAGE.parent / caminho
    return alvo.is_file() or (alvo / "index.html").is_file()


class DevbootOneFooter(unittest.TestCase):
    def test_footer_links_home_without_the_preview_label_and_has_no_privacy_link(self):
        rodape = pagina().rodape
        self.assertEqual(rodape, [("← Página inicial da Devboot", "/")])

    def test_every_local_link_and_asset_exists(self):
        locais = [r for r in pagina().refs
                  if not re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|#)", r, re.I)]
        self.assertTrue(locais)
        for ref in locais:
            with self.subTest(ref=ref):
                self.assertTrue(existe(ref), f"{ref} does not resolve under public/")


if __name__ == "__main__":
    unittest.main()
