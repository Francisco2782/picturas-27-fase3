"""Test the local TLS issuer with temporary files and in-memory handshakes."""
from pathlib import Path
import shutil
import ssl
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


def handshake(folder, hostname, ca):
    server = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server.load_cert_chain(folder / "selfsigned.crt", folder / "selfsigned.key")
    client = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    if ca:
        client.load_verify_locations(cafile=ca)
    incoming, outgoing = ssl.MemoryBIO(), ssl.MemoryBIO()
    to_server, from_server = ssl.MemoryBIO(), ssl.MemoryBIO()
    local = client.wrap_bio(incoming, outgoing, server_hostname=hostname)
    remote = server.wrap_bio(to_server, from_server, server_side=True)
    for _ in range(10):
        try:
            local.do_handshake()
            return
        except ssl.SSLWantReadError:
            to_server.write(outgoing.read())
        try:
            remote.do_handshake()
        except ssl.SSLWantReadError:
            pass
        incoming.write(from_server.read())
    raise AssertionError("TLS handshake stalled")


class LocalTLS(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        root = Path(tmp.name)
        (root / "scripts").mkdir()
        script = root / "scripts/init-tls.py"
        shutil.copy(ROOT / "scripts/init-tls.py", script)
        cls.cmd = [sys.executable, str(script)]
        subprocess.run(cls.cmd, check=True, capture_output=True)
        cls.folder = root / ".local-tls"
        cls.ca = cls.folder / "ca.crt"

    def test_service_identity(self):
        for host in ("users", "projects", "subscriptions", "localhost"):
            with self.subTest(host=host):
                handshake(self.folder / host, host, self.ca)
        handshake(self.folder / "localhost", "127.0.0.1", self.ca)

    def test_wrong_name(self):
        with self.assertRaises(ssl.SSLCertVerificationError):
            handshake(self.folder / "users", "projects", self.ca)

    def test_untrusted_issuer(self):
        with self.assertRaises(ssl.SSLCertVerificationError):
            handshake(self.folder / "users", "users", None)

    def test_private_files_and_no_overwrite(self):
        keys = list(self.folder.rglob("*.key"))
        self.assertEqual(len(keys), 4)
        self.assertEqual(len({p.read_bytes() for p in keys}), 4)
        for key in keys:
            self.assertEqual(key.stat().st_mode & 0o777, 0o600)
        original = self.ca.read_bytes()
        self.assertNotEqual(subprocess.run(self.cmd, capture_output=True).returncode, 0)
        self.assertEqual(self.ca.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
