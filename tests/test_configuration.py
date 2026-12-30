"""Offline checks for Compose configuration. No running Docker daemon required."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ConfigurationTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "scripts").mkdir()
        for name in (".env.example", "scripts/init-env.py"):
            shutil.copy(ROOT / name, self.root / name)
        self.command = [sys.executable, str(self.root / "scripts/init-env.py")]
        subprocess.run(self.command, check=True, capture_output=True)
        self.file = self.root / ".env"
        self.keys = dict(line.split("=", 1) for line in self.file.read_text().splitlines()
                         if line and not line.startswith("#"))

    def compose(self, overrides):
        env = {**os.environ, **self.keys, **overrides}
        return subprocess.run(["docker", "compose", "--env-file", str(self.file),
                               "-f", "docker-compose.yaml", "config", "--format", "json"],
                              cwd=ROOT, env=env, text=True, capture_output=True)

    def test_private_and_not_overwritten(self):
        before = self.file.read_bytes()
        self.assertEqual(self.file.stat().st_mode & 0o777, 0o600)
        self.assertEqual(len(set(self.keys.values())), 7)
        self.assertNotEqual(subprocess.run(self.command, capture_output=True).returncode, 0)
        self.assertTrue(before == self.file.read_bytes())

    def test_missing_values_are_rejected(self):
        for key in self.keys:
            with self.subTest(key=key):
                result = self.compose({key: ""})
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(key, result.stderr)

    def test_shared_credentials(self):
        result = self.compose({})
        self.assertEqual(result.returncode, 0)
        services = json.loads(result.stdout)["services"]
        def check(service, name, key):
            self.assertTrue(services[service]["environment"][name] == self.keys[key],
                            f"Unexpected {name} in {service}")
        for service in ("users", "api_gateway", "ws_gateway"):
            check(service, "JWT_SECRET_KEY", "JWT_SECRET_KEY")
        for service in services:
            if service.endswith("_tool"):
                check(service, "RABBITMQ_PASSWORD", "RABBITMQ_PASSWORD")
        for service in ("projects", "ws_gateway", "watermark_tool_ms"):
            check(service, "RABBITMQ_PASS", "RABBITMQ_PASSWORD")
        check("rabbitmq", "RABBITMQ_DEFAULT_PASS", "RABBITMQ_PASSWORD")
        check("users", "FIELD_ENCRYPTION_KEY", "FIELD_ENCRYPTION_KEY")
        check("subscriptions", "SECRET_KEY", "SECRET_KEY")
        check("seaweedfs", "WEED_S3_SSE_KEK_PASSPHRASE", "S3_KEK_PASSPHRASE")
        for name, key in [("AWS_ACCESS_KEY_ID", "S3_ACCESS_KEY"),
                          ("AWS_SECRET_ACCESS_KEY", "S3_SECRET_KEY")]:
            check("seaweedfs", name, key)
            check("img_storage", key, key)

    def test_broker_import(self):
        # Exercise the entrypoint with disposable paths and no server or ownership changes.
        script = (ROOT / "rabbitMQ/start.sh").read_text()
        script = script.replace("/etc/rabbitmq", str(ROOT / "rabbitMQ"))
        script = script.replace("/run/picturas", str(self.root))
        script = script.split('if [ "$(id -u)"')[0]
        env = dict(os.environ, RABBITMQ_DEFAULT_PASS=self.keys["RABBITMQ_PASSWORD"])
        subprocess.run(["sh", "-c", script], env=env, check=True)
        output = self.root / "definitions.json"
        self.assertEqual(output.stat().st_mode & 0o777, 0o600)
        data = json.loads(output.read_text())
        self.assertEqual([u["name"] for u in data["users"]], ["user"])
        self.assertTrue(data["users"][0]["password"] == env["RABBITMQ_DEFAULT_PASS"])
        self.assertIn("video_queue", [q["name"] for q in data["queues"]])


if __name__ == "__main__":
    unittest.main()
