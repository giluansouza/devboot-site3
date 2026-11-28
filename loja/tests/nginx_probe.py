"""One throwaway nginx:stable-alpine per test class, running the real nginx/default.conf over the
real public/ directory. Shared by the probes that need the site's real routing (test_nginx_previa,
test_nginx_notfound); test_nginx_loja keeps its own copy because its cleanup is itself under test.

Use as `class Probe(NginxProbe, unittest.TestCase)`. Needs Docker; the subclasses skip without it.
"""
import time
import uuid

from tests.test_nginx_loja import CONF, IMAGE, PUBLIC, criar_rede, docker


class NginxProbe:
    conf = CONF

    @classmethod
    def setUpClass(cls):
        cls.tag = "nginxprobe-" + uuid.uuid4().hex[:8]
        name = f"{cls.tag}-web"
        criar_rede(cls.tag)
        # registered at once: class cleanups run even when setUpClass fails below (LIFO, so the
        # container goes before its network)
        cls.addClassCleanup(docker, "network", "rm", cls.tag, check=False)
        cls.addClassCleanup(docker, "rm", "-f", name, check=False)
        docker("run", "-d", "--rm", "--label", f"probe={cls.tag}", "--name", name, "--network", cls.tag,
               "-p", "127.0.0.1::80",
               "-v", f"{PUBLIC}:/usr/share/nginx/html:ro", "-v", f"{cls.conf}:/etc/nginx/conf.d/default.conf:ro", IMAGE)
        time.sleep(1.5)
        running = docker("inspect", "-f", "{{.State.Running}}", name, check=False).stdout.strip()
        if running != "true":
            raise AssertionError("web did not stay up:\n" + docker("logs", name, check=False).stderr)
        cls.port = int(docker("port", name, "80/tcp").stdout.split(":")[-1].strip())
