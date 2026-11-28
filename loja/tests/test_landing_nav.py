"""The home's header links to the shop, between Segurança and Blog.

The home has no test runner of its own; this is the one place its nav is pinned. The header has two
lists: the bar (`nav.bar-links`, desktop) and the Menu overlay (`nav.menu-nav`, phone), and both
must carry the shop link. It replaced the old `.nav-link` list when the new home was published.
"""
import unittest
from html.parser import HTMLParser
from pathlib import Path

LANDING = Path(__file__).resolve().parents[2] / "public" / "index.html"
LISTS = ("bar-links", "menu-nav")


class NavLists(HTMLParser):
    """label -> href for every link, per nav list. A menu link wraps its label in span.ml."""

    def __init__(self):
        super().__init__()
        self.lists = {k: [] for k in LISTS}
        self._list = None
        self._href = None
        self._text = ""
        self._ml = None
        self._in_ml = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get("class") or "").split()
        if tag == "nav":
            self._list = next((k for k in LISTS if k in classes), None)
        elif tag == "a" and self._list:
            self._href, self._text, self._ml = a.get("href"), "", None
        elif tag == "span" and self._href is not None and "ml" in classes:
            self._in_ml = True
            self._ml = ""

    def handle_data(self, data):
        if self._href is not None:
            self._text += data
            if self._in_ml:
                self._ml += data

    def handle_endtag(self, tag):
        if tag == "span":
            self._in_ml = False
        elif tag == "a" and self._href is not None:
            label = self._ml if self._ml is not None else self._text
            self.lists[self._list].append((label.strip(), self._href))
            self._href = None
        elif tag == "nav":
            self._list = None


def nav_lists():
    p = NavLists()
    p.feed(LANDING.read_text(encoding="utf-8"))
    return p.lists


class LandingNav(unittest.TestCase):
    # @covers-existing: the home already links the shop; this pins it where the old test read a markup that is gone.
    def test_home_header_links_loja_between_seguranca_and_blog_in_bar_and_menu(self):
        for name, links in nav_lists().items():
            with self.subTest(list=name):
                labels = [t for t, _ in links]
                self.assertEqual(labels, ["Produtos", "Segurança", "Loja", "Blog", "Contato"])
                self.assertEqual(dict(links)["Loja"], "/loja/")
                self.assertEqual(dict(links)["Blog"], "/blog/")


if __name__ == "__main__":
    unittest.main()
