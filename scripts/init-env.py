"""Generate private credentials for a fresh local PictuRAS installation."""
import os
from pathlib import Path
import secrets

ROOT = Path(__file__).resolve().parents[1]


def create_env(root):
    template = (root / ".env.example").read_text()
    lines = []
    for line in template.splitlines():
        if line and not line.startswith("#"):
            key, sep, default = line.partition("=")
            if not sep or default or not key.isidentifier():
                raise ValueError("Expected an empty credential in .env.example")
            line += secrets.token_hex(16 if key == "S3_ACCESS_KEY" else 32)
        lines.append(line)
    with open(root / ".env", "x", opener=lambda path, flags: os.open(path, flags, 0o600)) as output:
        output.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    try:
        create_env(ROOT)
    except FileExistsError:
        raise SystemExit("Existing .env preserved. Back it up before changing any keys.")
    print("Created private .env. Keep a secure backup with your data.")
