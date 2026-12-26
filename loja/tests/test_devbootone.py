"""Product discovery and the Portuguese presentations in the product-pages branch table."""
import re
import unittest
from pathlib import Path
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

from tests.pagina import Pagina

PUBLIC = Path(__file__).resolve().parents[2] / "public"
SITE = "http://localhost"
ONE, CAIXA = "/devbootone/", "/caixaclaro/"
PRODUCTS = {"Devboot One": ONE, "Caixa Claro": CAIXA}
HOMES = ("/", "/en/")


class ProductPage(Pagina):
    def __init__(self, html):
        self.anchors = []
        self.controls = []
        self.labels = set()
        self._anchor = None
        self._product_section_depth = None
        super().__init__(html)

    def _abrir(self, tag, attrs):
        super()._abrir(tag, attrs)
        attrs = dict(attrs)
        if tag == "section" and attrs.get("id") == "produtos":
            self._product_section_depth = len(self.pilha)
        if tag == "a" and attrs.get("href"):
            scope = None
            if "footer" in self.pilha:
                scope = "footer"
            elif self._product_section_depth is not None:
                scope = "product section"
            self._anchor = (attrs["href"], scope, [])
        if tag == "input" and attrs.get("type") == "radio":
            self.controls.append(attrs)
        if tag == "label" and attrs.get("for"):
            self.labels.add(attrs["for"])

    def handle_data(self, data):
        super().handle_data(data)
        if self._anchor:
            self._anchor[2].append(data)

    def handle_endtag(self, tag):
        super().handle_endtag(tag)
        if tag == "a" and self._anchor:
            href, scope, parts = self._anchor
            self.anchors.append((href, scope, " ".join(" ".join(parts).split())))
            self._anchor = None
        if tag == "section" and len(self.pilha) == self._product_section_depth:
            self._product_section_depth = None


def local_file(path):
    path = PUBLIC / unquote(path).lstrip("/")
    return path / "index.html" if path.is_dir() or not path.suffix else path


def read_page(path):
    return ProductPage(local_file(path).read_text(encoding="utf-8"))


def whatsapp_messages(page):
    for href, _, _ in page.anchors:
        link = urlsplit(href)
        if link.hostname in {"wa.me", "api.whatsapp.com"}:
            yield from parse_qs(link.query).get("text", ())


class ProductPages(unittest.TestCase):
    def assert_product_link(self, page, source, name, target, scope=None):
        for href, area, text in page.anchors:
            link = urlsplit(urljoin(SITE + source, href))
            if (scope is None or area == scope) and name in text:
                if (link.netloc, link.path) == (urlsplit(SITE).netloc, target):
                    return
        self.fail(f"{source} {scope or 'directory'} has no named {name} link to {target}")

    def test_home_products_and_footer_open_both_portuguese_presentations(self):
        for source in HOMES:
            page = read_page(source)
            for scope in ("product section", "footer"):
                for name, target in PRODUCTS.items():
                    with self.subTest(source=source, scope=scope, product=name):
                        self.assert_product_link(page, source, name, target, scope)

    def test_both_link_directories_name_and_open_the_two_products(self):
        for source in ("/links/", "/en/links/"):
            page = read_page(source)
            for name, target in PRODUCTS.items():
                with self.subTest(source=source, product=name):
                    self.assert_product_link(page, source, name, target)

    def test_home_whatsapp_messages_name_each_product(self):
        for source in HOMES:
            messages = list(whatsapp_messages(read_page(source)))
            for name in PRODUCTS:
                other_products = PRODUCTS.keys() - {name}
                with self.subTest(source=source, product=name):
                    self.assertTrue(
                        any(name in msg and all(other not in msg for other in other_products)
                            for msg in messages),
                        f"{source} has no WhatsApp message specifically about {name}",
                    )

    def test_direct_entry_to_one_presents_individual_and_combined_services(self):
        page = read_page(ONE)
        self.assertIn("Devboot One", page.titulo)
        self.assertTrue(
            re.search(
                r"(?i)(?:uma solução|soluções avulsas|serviços avulsos).{0,100}combin",
                page.visivel,
            ),
            "Devboot One should offer individual and combined services",
        )
        self.assertTrue(
            any(tag == "img" and "ilustração" in attrs.get("alt", "").lower()
                for tag, attrs in page.links),
            "Devboot One should show the approved service illustration",
        )
        self.assertIn("/", [href for href, scope, _ in page.anchors if scope == "footer"])
        self.assertTrue(any("Devboot One" in msg for msg in whatsapp_messages(page)))

    def test_solution_details_define_fleet_personnel_and_finance(self):
        page = read_page(ONE)
        for expectation in (
            r"(?i)FrotasPro.{0,120}rastreamento veicular",
            r"(?i)decisão.{0,60}exclusiv[ao].{0,60}(contratante|cliente)",
        ):
            with self.subTest(expectation=expectation):
                self.assertTrue(
                    re.search(expectation, page.visivel),
                    f"The Devboot One solutions do not explain {expectation}",
                )
        self.assert_product_link(page, ONE, "Caixa Claro", CAIXA)

    def test_one_company_and_municipality_examples_are_selectable_without_javascript(self):
        page = read_page(ONE)
        switches = {control.get("id"): control.get("name") for control in page.controls}
        self.assertTrue(
            switches.get("priv") and switches["priv"] == switches.get("pub"),
            "The approved company and municipality cases need two radio options in one group",
        )
        self.assertTrue({"priv", "pub"} <= page.labels, "Both options need a label")
        for phrase in (
            "O encarregado saiu de férias. Quem libera o veículo?",
            "Como conferir o abastecimento de cada secretaria?",
        ):
            with self.subTest(example=phrase):
                self.assertIn(phrase, page.visivel)

    def test_caixa_claro_explains_the_proposal_and_offers_contact(self):
        self.assertTrue(local_file(CAIXA).is_file(), "Caixa Claro has no presentation")
        page = read_page(CAIXA)
        self.assertIn("Caixa Claro", page.titulo)
        for phrase in (
            "em estudo", "pequenas empresas", "fluxo de caixa",
            "contas a pagar", "contas a receber",
        ):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, page.visivel.lower())
        self.assertNotRegex(page.visivel.lower(), r"\bpiloto\b")
        self.assertIn("/", page.hrefs())
        self.assertTrue(any("Caixa Claro" in msg for msg in whatsapp_messages(page)))

    def test_product_pages_can_be_indexed_at_their_canonical_addresses(self):
        for source in PRODUCTS.values():
            with self.subTest(page=source):
                page = read_page(source)
                for agent in ("robots", "googlebot", "bingbot"):
                    directives = re.split(r"[,\s]+", page.meta.get(agent, "").lower())
                    self.assertTrue({"noindex", "nofollow", "none"}.isdisjoint(directives))
                self.assertEqual(
                    [attrs.get("href") for tag, attrs in page.links
                     if tag == "link" and attrs.get("rel") == "canonical"],
                    ["https://www.devboot.com.br" + source],
                )

    def test_product_links_assets_and_fragments_resolve(self):
        for source in PRODUCTS.values():
            with self.subTest(page=source):
                self.assertTrue(local_file(source).is_file(), f"{source} does not resolve")
                page = read_page(source)
                for _, attrs in page.links:
                    for ref in (attrs.get("href"), attrs.get("src")):
                        if not ref:
                            continue
                        link = urlsplit(urljoin(SITE + source, ref))
                        if link.netloc != urlsplit(SITE).netloc:
                            continue
                        path = local_file(link.path)
                        with self.subTest(ref=ref):
                            self.assertTrue(path.is_file(), f"{ref} does not resolve from {source}")
                            if link.fragment and path.suffix == ".html":
                                target = page if link.path == source else read_page(link.path)
                                self.assertIn(unquote(link.fragment), target.ids)

    # @covers-existing: preserve One's removal of the preview strip.
    def test_one_has_no_preview_strip_or_preview_title(self):
        page = read_page(ONE)
        self.assertNotIn("proto", page.classes)
        self.assertNotRegex(page.titulo, r"(?i)pr[ée]via")


if __name__ == "__main__":
    unittest.main()
