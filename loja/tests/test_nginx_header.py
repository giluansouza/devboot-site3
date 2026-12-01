"""The shared header assets are served by the real nginx, and the pages that load them find them.

Branch table (input -> condition -> response), probed in the real nginx image against the real
nginx/default.conf and public/:

| request                                  | condition                          | response                                        |
|------------------------------------------|------------------------------------|-------------------------------------------------|
| /assets/header/header.css, header.js     | the shared header files            | 200, right content type, the real file          |
| /a/b/c, /en/a/b/c                        | unknown address, served at depth   | 404 page whose header.css and header.js load    |
| /loja/ and a product page                | the shop links ?v=<hash> versions  | each link answers 200                           |
| /assets/header/falta.css                 | a file that is not there           | 404 (the site's page, not a 200)                |

Needs Docker; without it the tests are skipped, loudly.
"""
import re
import unittest

from tests.nginx_probe import NginxProbe
from tests.test_nginx_loja import DOCKER, get


def header_refs(body):
    return re.findall(r'(?:href|src)="(/assets/header/[^"]+)"', body)


@unittest.skipUnless(DOCKER, "docker is required to probe nginx")
class HeaderAssets(NginxProbe, unittest.TestCase):
    def test_the_header_files_are_served(self):
        for path, tipo, trecho in (("/assets/header/header.css", "text/css", ".bar"),
                                   ("/assets/header/header.js", "javascript", "devboot-tema")):
            with self.subTest(path=path):
                status, body, headers = get(self.port, path)
                self.assertEqual(status, 200)
                self.assertIn(tipo, headers["Content-Type"])
                self.assertIn(trecho, body)

    def test_the_404_pages_load_the_header_files_from_any_depth(self):
        for path in ("/a/b/c", "/en/a/b/c"):
            status, body, _ = get(self.port, path)
            self.assertEqual(status, 404, path)
            refs = header_refs(body)
            self.assertEqual(sorted(r.split("?")[0] for r in refs),
                             ["/assets/header/header.css", "/assets/header/header.js"], path)
            for ref in refs:
                with self.subTest(path=path, ref=ref):
                    self.assertEqual(get(self.port, ref)[0], 200)

    def test_the_shop_pages_load_the_versioned_header_files(self):
        for path in ("/loja/", "/loja/cameras-e-gravadores/"):
            body = get(self.port, path)[1]
            refs = header_refs(body)
            self.assertEqual(len(refs), 2, path)
            for ref in refs:
                with self.subTest(path=path, ref=ref):
                    self.assertIn("?v=", ref)
                    self.assertEqual(get(self.port, ref)[0], 200)

    # @covers-existing: nginx already answers 404 for any missing file; this pins it for the new folder.
    def test_a_header_file_that_is_not_there_is_a_404_not_a_page(self):
        self.assertEqual(get(self.port, "/assets/header/falta.css")[0], 404)


if __name__ == "__main__":
    unittest.main()
