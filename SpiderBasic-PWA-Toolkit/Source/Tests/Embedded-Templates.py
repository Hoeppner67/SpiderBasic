# Embedded-Templates.py
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

"""Verify that the embedded PureBasic template bytes match their canonical files."""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORE = (ROOT / "Builder" / "PWA-Core.pbi").read_text(encoding="utf-8-sig")
TEMPLATES = ROOT / "Source" / "Templates"


def embedded(start: str, end: str) -> bytes:
    match = re.search(rf"(?ms)^\s*{start}:\s*(.*?)^\s*{end}:", CORE)
    if not match:
        raise AssertionError(f"Missing embedded data section: {start}")
    values = re.findall(r"(?m)^\s*Data\.b\s+((?:\$[0-9A-Fa-f]{2}(?:,\s*)?)+)$", match.group(1))
    if not values:
        raise AssertionError(f"No byte data found for {start}")
    byte_values = [int(value, 16) for row in values for value in re.findall(r"\$([0-9A-Fa-f]{2})", row)]
    return bytes(byte_values)


def main() -> None:
    pairs = (
        ("RegisterStart", "RegisterEnd", "phase1-register.js"),
        ("WorkerStart", "WorkerEnd", "phase1-worker.js"),
    )
    for start, end, filename in pairs:
        expected = (TEMPLATES / filename).read_bytes()
        actual = embedded(start, end)
        if actual != expected:
            raise AssertionError(f"Embedded data differs from canonical template {filename}")
    if "IncludeBinary" in CORE:
        raise AssertionError("Published core still depends on external binary templates")
    print("PASS: both embedded template byte streams match the canonical UTF-8 files")


if __name__ == "__main__":
    main()
