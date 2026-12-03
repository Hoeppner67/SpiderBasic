# Release-Documentation.py
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

"""Check release documentation identity and separation."""

import hashlib
import re
import sys
import zipfile


def files(archive, root):
    prefix = root + "/"
    return {entry.filename[len(prefix):]: entry for entry in archive.infolist()
            if entry.filename.startswith(prefix) and not entry.is_dir()}


def main(user_path, source_path):
    with zipfile.ZipFile(user_path) as user, zipfile.ZipFile(source_path) as source:
        user_files = files(user, "SpiderBasic-PWA-1.0.0")
        source_files = files(source, "SpiderBasic-PWA-1.0.0-Source")
        user_names = set(user_files)
        source_names = set(source_files)
        if user_names - {"SHA256SUMS.txt"} - source_names:
            raise AssertionError("Source package is missing user-package files.")
        if source_names - user_names - {"SHA256SUMS.txt"} and any(
                not name.startswith("Source/") for name in source_names - user_names - {"SHA256SUMS.txt"}):
            raise AssertionError("Source package has unexpected non-Source files.")
        for name in user_names - {"SHA256SUMS.txt"}:
            if user.read(user_files[name]) != source.read(source_files[name]):
                raise AssertionError(f"Product file differs between packages: {name}")
        user_docs = {name for name in user_files if name.startswith("Documentation/")}
        source_docs = {name for name in source_files if name.startswith("Documentation/")}
        if not user_docs or user_docs != source_docs:
            raise AssertionError(f"Different documentation file sets: {user_docs ^ source_docs}")
        for name in user_docs:
            if hashlib.sha256(user.read(user_files[name])).digest() != hashlib.sha256(source.read(source_files[name])).digest():
                raise AssertionError(f"Documentation differs between packages: {name}")
            if name.lower().endswith((".md", ".json")):
                raise AssertionError(f"Development source in user documentation: {name}")
        forbidden = re.compile(
            r"(?i)^(?:Development|Dist|Tests|Scripts|Reference|Source)/"
            r"|^(?:PROJECT_STATUS|DEVELOPMENT_STANDARDS|BUILDING)\.md$"
        )
        for name in user_files:
            if forbidden.search(name):
                raise AssertionError(f"Development file in user package: {name}")
        required_source = (
            "Source/README.md",
            "Source/PROJECT_STATUS.md",
            "Source/DEVELOPMENT_STANDARDS.md",
            "Source/BUILDING.md",
            "Source/Reports/Phase06_TestReport.md",
            "Source/Reports/Phase06-Directory-Reorganization.md",
            "Source/Reports/Source-Cleanup.md",
        )
        for name in required_source:
            if name not in source_files:
                raise AssertionError(f"Missing source documentation or development evidence: {name}")
        forbidden_source = (
            "Source/Builder/",
            "Source/Development/",
            "Source/Dist/",
            "Source/Examples/",
            "Source/Reference/",
        )
        for name in source_files:
            if name.startswith(forbidden_source):
                raise AssertionError(f"Redundant project subtree in source package: {name}")
        for name in ("README.md", "README.en.md"):
            readme = user.read(user_files[name]).decode("utf-8-sig")
            if re.search(r"(?i)\bphase\s*\d|abnahme|acceptance|testbericht|entwicklungsstand|\bpartial\b", readme):
                raise AssertionError(f"Development status in {name}")
            if "Toolkit 1.0.0" not in readme:
                raise AssertionError(f"Release version is missing from {name}")
        if "PWA Toolkit 1.0.0" not in user.read(user_files["Documentation/index.html"]).decode("utf-8"):
            raise AssertionError("Generated offline documentation does not identify version 1.0.0.")
        print(f"PASS: product files match, {len(user_docs)} documentation files are identical, and release materials are separated.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: python Release-Documentation.py <user.zip> <source.zip>")
    main(*sys.argv[1:])
