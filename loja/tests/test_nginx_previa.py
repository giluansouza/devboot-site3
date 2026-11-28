"""The old /previa/ addresses: every row of docs/previa-redirects.md, probed in real nginx.

Runs the real nginx image against the real nginx/default.conf and the real public/ directory, like
test_nginx_loja.py (whose helpers it reuses through nginx_probe). Two old links still carry real
traffic (the Instagram links page) and keep redirecting: Devboot One, and GreenVision. Everything
else under /previa/ used to redirect to the home and now answers 404 with the site's own page, so a
stale link says it is stale instead of pretending to work. Locations are compared as sent: relative
ones stay relative (`absolute_redirect off`, so the public scheme survives Traefik); only GreenVision
is absolute. Needs Docker; without it the tests are skipped, loudly.
"""
import unittest

from tests.nginx_probe import NginxProbe
from tests.test_nginx_loja import DOCKER, get

GREENVISION = "https://greenvision.agr.br/"

# (status, Location) per request path: the table in docs/previa-redirects.md
ONE = (301, "/devbootone/")
GV = (302, GREENVISION)
# The marker the 404 pages carry (the copy is not the marker: the copy owner may reword it)
MARCA_404 = 'data-pagina="404"'


@unittest.skipUnless(DOCKER, "docker is required to probe nginx")
# NOTE for editors: check-red-green reads a `covers-existing` marker above the FIRST case in a file as a
# declaration for the whole file. Keep an undeclared (red) case first here, or the red rows are exempted.
class PreviaRetired(NginxProbe, unittest.TestCase):
    """The rows that stopped redirecting (28/11/2026, owner): a stale /previa/ link now says so."""

    def assertNotFoundPage(self, paths):
        for path in paths:
            with self.subTest(path=path):
                status, body, headers = get(self.port, path)
                self.assertEqual(status, 404)
                self.assertIsNone(headers.get("Location"))
                self.assertIn(MARCA_404, body)

    def test_previa_root_and_anything_unlisted_is_a_404_with_the_site_page(self):
        self.assertNotFoundPage([
            "/previa", "/previa/", "/previa/x", "/previa/index.html", "/previa/assets/home.css",
            "/previa/devboot-onexyz",  # a prefix of the Devboot One name is not Devboot One
            "/previa/greenvisionx",  # nor is a prefix of the GreenVision name
        ])

    def test_english_previa_is_a_404_with_the_english_page(self):
        for path in ("/en/previa", "/en/previa/", "/en/previa/x"):
            with self.subTest(path=path):
                status, body, _ = get(self.port, path)
                self.assertEqual(status, 404)
                self.assertIn(MARCA_404, body)
                self.assertIn('lang="en"', body)


@unittest.skipUnless(DOCKER, "docker is required to probe nginx")
class PreviaRedirects(NginxProbe, unittest.TestCase):
    def assertRedirects(self, rows):
        for path, (status, location) in rows.items():
            with self.subTest(path=path):
                got, _, headers = get(self.port, path)
                self.assertEqual((got, headers["Location"]), (status, location))

    # @covers-existing: this redirect shipped with /previa/ retiring and must survive removing the catch-all.
    def test_previa_devboot_one_goes_to_its_new_address(self):
        self.assertRedirects({
            "/previa/devboot-one": ONE, "/previa/devboot-one/": ONE,
            "/previa/devboot-one/assets/one.css": ONE,
        })

    # @covers-existing: this redirect shipped with /previa/ retiring and must survive removing the catch-all.
    def test_previa_greenvision_goes_to_its_own_site_temporarily(self):
        self.assertRedirects({"/previa/greenvision": GV, "/previa/greenvision/x.mp4": GV})

    # @covers-existing: this redirect shipped with /previa/ retiring and must survive removing the catch-all.
    def test_devbootone_directory_redirect_is_relative_and_the_page_is_served(self):
        status, _, headers = get(self.port, "/devbootone")
        self.assertEqual((status, headers["Location"]), (301, "/devbootone/"))
        status, body, _ = get(self.port, "/devbootone/")
        self.assertEqual(status, 200)
        self.assertIn("<html", body)


if __name__ == "__main__":
    unittest.main()
