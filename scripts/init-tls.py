"""Issue local TLS certificates without storing the signing key in the project."""
import os
from pathlib import Path
import secrets
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / ".local-tls"
SERVERS = ("users", "projects", "subscriptions")


def openssl(*args):
    subprocess.run(["openssl", *args], check=True, stdout=subprocess.DEVNULL)


def issue(work, output):
    ca = output / "ca.crt"
    signing_key = work / "ca.key"
    config = work / "request.cnf"
    config.write_text("""[req]
distinguished_name = names
[names]
[authority]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
""")
    openssl("req", "-new", "-x509", "-nodes", "-newkey", "rsa:2048",
            "-sha256", "-days", "730", "-config", config, "-extensions", "authority",
            "-keyout", signing_key, "-out", ca, "-subj", "/CN=PictuRAS local services")
    for host in (*SERVERS, "localhost"):
        folder = output / host
        folder.mkdir()
        csr = work / "server.csr"
        key = folder / "selfsigned.key"
        cert = folder / "selfsigned.crt"
        ext = work / "server.cnf"
        names = "DNS:localhost,IP:127.0.0.1" if host == "localhost" else "DNS:" + host
        ext.write_text("basicConstraints=critical,CA:FALSE\n"
                       "keyUsage=critical,digitalSignature,keyEncipherment\n"
                       "extendedKeyUsage=serverAuth\nsubjectAltName=" + names + "\n")
        openssl("req", "-new", "-nodes", "-newkey", "rsa:2048", "-config", config,
                "-keyout", key, "-out", csr, "-subj", "/CN=" + host)
        openssl("x509", "-req", "-in", csr, "-days", "365", "-sha256",
                "-set_serial", str(secrets.randbits(128) or 1), "-extfile", ext,
                "-CA", ca, "-CAkey", signing_key, "-out", cert)
        openssl("verify", "-CAfile", ca, cert)


if __name__ == "__main__":
    os.umask(0o077)
    if DEST.exists():
        raise SystemExit("Existing .local-tls preserved. See README for renewal.")
    with tempfile.TemporaryDirectory() as work, tempfile.TemporaryDirectory(dir=ROOT, prefix=".tls-stage-") as stage:
        output = Path(stage) / "certs"
        output.mkdir()
        issue(Path(work), output)
        output.rename(DEST)
    print("Local TLS certificates created for localhost and internal HTTPS services.")
