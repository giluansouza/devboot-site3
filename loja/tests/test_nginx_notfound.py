"""An unknown address answers 404 with the site's own page, in the visitor's language.

Branch table (input -> condition -> response), probed in the real nginx image against the real
nginx/default.conf and public/. The status is the whole point: a custom page served with 200 is a
soft 404 (search engines index it), and one served by redirect loses the address the visitor typed.

| request                              | condition                    | response                                     |
|--------------------------------------|------------------------------|----------------------------------------------|
| /nao-existe, /a/b/c, /foo.css        | root site, nothing there     | 404, Portuguese page                         |
| /en/nope, /en/a/b/c                  | under /en/, nothing there    | 404, English page                            |
| /404.html, /en/404.html              | the error pages themselves   | 404 (internal, never a 200 page of its own)  |
| /loja/404.html                       | the shop's page itself       | 404 with the shop's page, not the site's     |
| /img/ (a folder without an index)    | nginx says 403 (a broken deploy too) | 403, left honest                     |
| /loja/nao-existe                     | the shop has its own page    | 404, the shop's page, untouched              |
| /, /en/, /loja/, /links/, /devbootone/ | pages that exist           | 200, not the 404 page                        |
| /blog                                | the blog owns its behaviour  | 308 /blog/ (and 502 + its fallback, no blog) |
| asset links inside the 404 page      | served at any depth          | absolute paths, every one answers 200        |

Needs Docker; without it the tests are skipped, loudly.
"""
import re
import unittest

from tests.nginx_probe import NginxProbe
from tests.test_nginx_loja import DOCKER, PAGINA_404, get

MARCA_404 = 'data-pagina="404"'  # the marker, not the copy: the copy owner may reword the page


@unittest.skipUnless(DOCKER, "docker is required to probe nginx")
class SiteNotFound(NginxProbe, unittest.TestCase):
    def assertPage(self, path, lang):
        status, body, headers = get(self.port, path)
        self.assertEqual(status, 404, path)
        self.assertIn(MARCA_404, body, path)
        self.assertIn(f'<html lang="{lang}"', body, path)
        self.assertIn("text/html", headers["Content-Type"], path)
        self.assertNotIn(PAGINA_404, body, path)  # never the shop's page
        return body

    def test_unknown_root_addresses_answer_404_with_the_portuguese_page(self):
        for path in ("/nao-existe", "/nao-existe/", "/a/b/c", "/a/b/c/", "/foo.css", "/assets/home/falta.js",
                     "/index.php", "/nao-existe?x=1"):
            with self.subTest(path=path):
                self.assertPage(path, "pt-BR")

    def test_unknown_english_addresses_answer_404_with_the_english_page(self):
        for path in ("/en/nope", "/en/nope/", "/en/a/b/c", "/en/nope.css", "/en/links/missing"):
            with self.subTest(path=path):
                self.assertPage(path, "en")

    def test_a_path_that_only_starts_like_en_is_not_english(self):
        for path in ("/english/x", "/enx", "/entrar"):
            with self.subTest(path=path):
                self.assertPage(path, "pt-BR")

    def test_the_error_pages_are_not_addresses_of_their_own(self):
        self.assertPage("/404.html", "pt-BR")
        self.assertPage("/en/404.html", "en")

    def test_a_folder_without_an_index_stays_403(self):
        # A 403 is honest: it also comes from a permission error on a deploy (the umask-077 incident of
        # 23/11/2026). Showing "page not found" there would hide a broken deploy from the owner.
        for path in ("/img/", "/assets/home/fonts/"):
            with self.subTest(path=path):
                status, body, _ = get(self.port, path)
                self.assertEqual(status, 403)
                self.assertNotIn(MARCA_404, body)

    def test_the_shops_404_page_asked_for_directly_is_still_the_shops(self):
        status, body, _ = get(self.port, "/loja/404.html")
        self.assertEqual(status, 404)
        self.assertIn(PAGINA_404, body)
        self.assertNotIn(MARCA_404, body)

    # @covers-existing: the shop's 404 existed before the site-wide one.
    def test_the_shop_keeps_its_own_404_page(self):
        status, body, _ = get(self.port, "/loja/nao-existe")
        self.assertEqual(status, 404)
        self.assertIn(PAGINA_404, body)
        self.assertNotIn(MARCA_404, body)

    # @covers-existing: regression guard over pages that already existed; the marker never appears on them.
    def test_pages_that_exist_are_200_and_are_not_the_404_page(self):
        for path in ("/", "/en/", "/loja/", "/links/", "/en/links/", "/devbootone/", "/robots.txt"):
            with self.subTest(path=path):
                status, body, _ = get(self.port, path)
                self.assertEqual(status, 200)
                self.assertNotIn(MARCA_404, body)

    # @covers-existing: the blog's behaviour is not ours to change.
    def test_the_blog_is_untouched(self):
        status, _, headers = get(self.port, "/blog")
        self.assertEqual((status, headers["Location"]), (308, "/blog/"))
        status, body, _ = get(self.port, "/blog/")  # no blog container in this probe
        self.assertEqual(status, 502)
        self.assertIn("O blog está fora do ar", body)
        self.assertNotIn(MARCA_404, body)

    # @covers-existing: /en keeps nginx's own relative directory redirect.
    def test_the_english_directory_redirect_stays_relative(self):
        status, _, headers = get(self.port, "/en")
        self.assertEqual((status, headers["Location"]), (301, "/en/"))

    def _local_refs(self, body):
        refs = re.findall(r'(?:href|src)="([^"]*)"', body)
        return [r for r in refs if not re.match(r"(https?:|mailto:|tel:|#|data:)", r)]

    def test_every_local_link_in_the_page_is_absolute_so_it_works_at_any_depth(self):
        for path, lang in (("/a/b/c", "pt-BR"), ("/en/a/b/c", "en")):
            body = self.assertPage(path, lang)
            refs = self._local_refs(body)
            self.assertTrue(refs)
            for ref in refs:
                with self.subTest(path=path, ref=ref):
                    self.assertTrue(ref.startswith("/"), f"relative reference {ref!r} breaks at depth")

    def test_the_page_stylesheet_script_and_images_load_from_a_deep_address(self):
        for path in ("/a/b/c", "/en/a/b/c"):
            body = self.assertPage(path, "pt-BR" if not path.startswith("/en/") else "en")
            loaded = re.findall(r'<link[^>]+rel="(?:stylesheet|icon|apple-touch-icon|preload)"[^>]*>', body)
            loaded = [re.search(r'href="([^"]+)"', tag).group(1) for tag in loaded]
            loaded += re.findall(r'<script[^>]+src="([^"]+)"', body)
            loaded += re.findall(r'<img[^>]+src="([^"]+)"', body)
            self.assertTrue(any(h.endswith(".css") for h in loaded), "the page loads no stylesheet")
            for href in loaded:
                with self.subTest(path=path, href=href):
                    status, _, _ = get(self.port, href)
                    self.assertEqual(status, 200)

    def test_the_page_asks_not_to_be_indexed_and_has_no_canonical(self):
        for path in ("/a/b/c", "/en/a/b/c"):
            with self.subTest(path=path):
                body = get(self.port, path)[1]
                self.assertRegex(body, r'<meta name="robots" content="[^"]*noindex')
                self.assertNotIn('rel="canonical"', body)

    def test_the_page_offers_the_way_back(self):
        pt = get(self.port, "/a/b/c")[1]
        en = get(self.port, "/en/a/b/c")[1]
        for ref in ('href="/"', 'href="/loja/"', 'href="/blog/"', 'href="/#contato"'):
            self.assertIn(ref, pt)
        for ref in ('href="/en/"', 'href="/loja/"', 'href="/blog/"', 'href="/en/#contato"'):
            self.assertIn(ref, en)


if __name__ == "__main__":
    unittest.main()
