# Embed-Templates.py
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

"""Embed canonical UTF-8 JavaScript templates as byte data in Builder/PWA-Core.pbi."""

import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORE = ROOT / "Builder" / "PWA-Core.pbi"
TEMPLATES = ROOT / "Source" / "Templates"
START = b"  ; BEGIN GENERATED EMBEDDED WEB ASSETS"
END = b"  ; END GENERATED EMBEDDED WEB ASSETS"
FILES = (
    ("RegisterStart", "RegisterEnd", "phase1-register.js"),
    ("WorkerStart", "WorkerEnd", "phase1-worker.js"),
)


def data_lines(label: str, payload: bytes) -> list[bytes]:
    lines = [f"    {label}:".encode("ascii")]
    for offset in range(0, len(payload), 20):
        octets = payload[offset : offset + 20]
        values = ", ".join(f"${byte:02X}" for byte in octets)
        lines.append(f"    Data.b {values}".encode("ascii"))
    lines.append(f"    {label.replace('Start', 'End')}:".encode("ascii"))
    return lines


def render() -> bytes:
    parts = [START, b"  DataSection"]
    for start_label, _, filename in FILES:
        payload = (TEMPLATES / filename).read_bytes()
        payload.decode("utf-8")
        digest = hashlib.sha256(payload).hexdigest()
        parts.append(f"    ; {filename} SHA-256: {digest}".encode("ascii"))
        parts.extend(data_lines(start_label, payload))
    parts.extend((b"  EndDataSection", END))
    return b"\r\n".join(parts)


def main() -> None:
    original = CORE.read_bytes()
    bom = b"\xef\xbb\xbf" if original.startswith(b"\xef\xbb\xbf") else b""
    text = original[len(bom) :]
    start = text.find(START)
    finish = text.find(END)
    if start < 0 or finish < start or text.find(START, start + 1) >= 0 or text.find(END, finish + 1) >= 0:
        raise ValueError(f"Expected exactly one generated template block in {CORE}")
    finish += len(END)
    replacement = render()
    updated = bom + text[:start] + replacement + text[finish:]
    if updated != original:
        CORE.write_bytes(updated)
        print(f"Embedded canonical JavaScript templates in {CORE}")
    else:
        print("Embedded template data is already up to date.")


if __name__ == "__main__":
    main()
