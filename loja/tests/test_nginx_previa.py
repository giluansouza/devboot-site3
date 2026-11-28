"""The old /previa/ addresses keep working: every row of docs/previa-redirects.md, probed.

Runs the real nginx image against the real nginx/default.conf and the real public/ directory, like
test_nginx_loja.py (whose helpers it reuses). Locations are compared as sent: relative ones stay
relative (`absolute_redirect off`, so the public scheme survives Traefik); only GreenVision is
absolute. Needs Docker; without it the tests are skipped, loudly.
"""
import time
import unittest
import uuid

from tests.test_nginx_loja import CONF, DOCKER, IMAGE, PUBLIC, criar_rede, docker, get

GREENVISION = "https://greenvision.agr.br/"

# (status, Location) per request path: the table in docs/previa-redirects.md
HOME = (301, "/")
HOME_EN = (301, "/en/")
ONE = (301, "/devbootone/")
GV = (302, GREENVISION)


# @covers-existing: the redirects shipped with /previa/ retiring; until now only a manual curl proved them.
@unittest.skipUnless(DOCKER, "docker is required to probe nginx")
class PreviaRedirects(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tag = "nginxprevia-" + uuid.uuid4().hex[:8]
        name = f"{cls.tag}-web"
        criar_rede(cls.tag)
        # registered at once: class cleanups run even when setUpClass fails below (LIFO, so the
        # container goes before its network)
        cls.addClassCleanup(docker, "network", "rm", cls.tag, check=False)
        cls.addClassCleanup(docker, "rm", "-f", name, check=False)
        docker("run", "-d", "--rm", "--label", f"probe={cls.tag}", "--name", name, "--network", cls.tag,
               "-p", "127.0.0.1::80",
               "-v", f"{PUBLIC}:/usr/share/nginx/html:ro", "-v", f"{CONF}:/etc/nginx/conf.d/default.conf:ro", IMAGE)
        time.sleep(1.5)
        running = docker("inspect", "-f", "{{.State.Running}}", name, check=False).stdout.strip()
        if running != "true":
            raise AssertionError("web did not stay up:\n" + docker("logs", name, check=False).stderr)
        cls.port = int(docker("port", name, "80/tcp").stdout.split(":")[-1].strip())

    def assertRedirects(self, rows):
        for path, (status, location) in rows.items():
            with self.subTest(path=path):
                got, _, headers = get(self.port, path)
                self.assertEqual((got, headers["Location"]), (status, location))

    def test_previa_root_and_anything_unlisted_go_to_the_home(self):
        self.assertRedirects({
            "/previa": HOME, "/previa/": HOME, "/previa/index.html": HOME,
            "/previa/assets/home.css": HOME,
            "/previa/devboot-onexyz": HOME,  # a prefix of the Devboot One name is not Devboot One
        })

    def test_english_previa_goes_to_the_english_home(self):
        self.assertRedirects({"/en/previa": HOME_EN, "/en/previa/": HOME_EN, "/en/previa/x": HOME_EN})

    def test_previa_devboot_one_goes_to_its_new_address(self):
        self.assertRedirects({
            "/previa/devboot-one": ONE, "/previa/devboot-one/": ONE,
            "/previa/devboot-one/assets/one.css": ONE,
        })

    def test_previa_greenvision_goes_to_its_own_site_temporarily(self):
        self.assertRedirects({"/previa/greenvision": GV, "/previa/greenvision/x.mp4": GV})

    def test_devbootone_directory_redirect_is_relative_and_the_page_is_served(self):
        status, _, headers = get(self.port, "/devbootone")
        self.assertEqual((status, headers["Location"]), (301, "/devbootone/"))
        status, body, _ = get(self.port, "/devbootone/")
        self.assertEqual(status, 200)
        self.assertIn("<html", body)


if __name__ == "__main__":
    unittest.main()
