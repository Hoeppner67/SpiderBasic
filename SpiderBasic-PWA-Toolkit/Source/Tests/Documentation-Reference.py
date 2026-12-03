# Documentation-Reference.py
# Copyright (c) 2026 Thorsten Hoeppner
# SpiderBasic Module License (SBML) 1.0
# SPDX-License-Identifier: LicenseRef-SBML-1.0
# Commercial and non-commercial use permitted; standalone resale prohibited.
# See LICENSE for full terms. Contact: Thorsten.Hoeppner@mailbox.org

"""Check the PWA reference, links, language pairs and reproducibility."""

import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "Source"
DOCS = ROOT / "Documentation"
DATA = SOURCE / "Documentation-Sources"


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.links = []
        self.language_link = None
        self.previous = None
        self.next = None
        self.visible = []
        self.hidden_depth = 0

    def handle_starttag(self, tag, attributes):
        if tag in ("script", "style", "pre", "code"):
            self.hidden_depth += 1
        values = dict(attributes)
        if "id" in values:
            if values["id"] in self.ids:
                raise ValueError(f"Duplicate HTML id: {values['id']}")
            self.ids.add(values["id"])
        target = values.get("href") if tag in ("a", "link") else values.get("src") if tag == "script" else None
        if target:
            self.links.append(target)
        if tag == "a":
            if "language-link" in values.get("class", "").split():
                self.language_link = target
            if values.get("rel") == "prev":
                self.previous = target
            if values.get("rel") == "next":
                self.next = target

    def handle_endtag(self, tag):
        if tag in ("script", "style", "pre", "code"):
            self.hidden_depth -= 1

    def handle_data(self, data):
        if not self.hidden_depth:
            self.visible.append(data)


INTERNAL_WORDING = re.compile(
    r"(?i:\bphase[\s_-]*\d+\b|abnahme|testbericht|entwicklungsstand|"
    r"entwicklungsstandard|dokumentationsgenerator|documentation generator|"
    r"development status|acceptance matrix|github copilot|documentation\(1\))"
    r"|\b(?:PASS|FAIL|PARTIAL|BLOCKED)\b"
)


def parse(path):
    page = Page()
    page.feed(path.read_text(encoding="utf-8"))
    page.close()
    return page


def main():
    api = json.loads((DATA / "pwa-api.json").read_text(encoding="utf-8"))
    constants = json.loads((DATA / "pwa-constants.json").read_text(encoding="utf-8"))
    guides = json.loads((DATA / "guides.json").read_text(encoding="utf-8"))
    spec = importlib.util.spec_from_file_location("documentation_builder", SOURCE / "Scripts" / "Build-PWA-Reference.py")
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    internal = builder.internal_declarations()
    pages = {path: parse(path) for language in ("de", "en")
             for path in (DOCS / language).rglob("*.html")}
    root = DOCS / "index.html"
    pages[root] = parse(root)
    expected_names = {builder.command_file(name) for name in api}
    expected_names.update(builder.internal_file(module, name) for module, commands in internal.items() for name in commands)
    for language in ("de", "en"):
        command_dir = DOCS / language / "commands"
        actual = {path.name for path in command_dir.glob("*.html") if path.name != "index.html"}
        if actual != expected_names:
            raise AssertionError(f"{language}: missing {expected_names - actual}; orphaned {actual - expected_names}")
        for name, item in api.items():
            content = (command_dir / builder.command_file(name)).read_text(encoding="utf-8")
            if builder.esc(builder.pwa_signature(name, item)) not in content:
                raise AssertionError(f"{language}: command signature missing for {name}")
            for parameter in item.get("parameters", []):
                if builder.esc(parameter[language]) not in content:
                    raise AssertionError(f"{language}: parameter documentation missing for {name}")
        expected_guides = {guide["id"] + ".html" for guide in guides} | {"index.html"}
        actual_guides = {path.name for path in (DOCS / language / "guides").glob("*.html")}
        if actual_guides != expected_guides:
            raise AssertionError(f"{language}: missing {expected_guides - actual_guides}; orphaned {actual_guides - expected_guides}")
        for guide in guides:
            content = (DOCS / language / "guides" / (guide["id"] + ".html")).read_text(encoding="utf-8")
            for value in [guide["title"][language], *(section[language] for section in guide["sections"])]:
                if builder.esc(value) not in content:
                    raise AssertionError(f"{language}: guide content missing for {guide['id']}")
        expected_examples = {builder.slug(name) + ".html" for name in builder.EXAMPLES} | {"index.html", "purebasic-module-probe.html"}
        actual_examples = {path.name for path in (DOCS / language / "examples").glob("*.html")}
        if actual_examples != expected_examples:
            raise AssertionError(f"{language}: missing {expected_examples - actual_examples}; orphaned {actual_examples - expected_examples}")
        for name in builder.EXAMPLES:
            source = (ROOT / "Demo" / (name + ".sb")).read_text(encoding="utf-8-sig")
            page = (DOCS / language / "examples" / (builder.slug(name) + ".html")).read_text(encoding="utf-8")
            if builder.esc(source) not in page:
                raise AssertionError(f"{language}: example differs from source: {name}")
        source = (ROOT / "Demo" / "ModuleProbe.pb").read_text(encoding="utf-8-sig")
        page = (DOCS / language / "examples" / "purebasic-module-probe.html").read_text(encoding="utf-8")
        if builder.esc(source) not in page:
            raise AssertionError(f"{language}: PureBasic example differs from source")
        ordered = sorted(api, key=str.casefold)
        for index, name in enumerate(ordered):
            page = pages[command_dir / f"pwa-{name.lower()}.html"]
            previous = f"pwa-{ordered[index - 1].lower()}.html" if index else None
            following = f"pwa-{ordered[index + 1].lower()}.html" if index + 1 < len(ordered) else None
            if (page.previous, page.next) != (previous, following):
                raise AssertionError(f"{language}: invalid command navigation for {name}")
        for module, commands in internal.items():
            ordered_internal = sorted(commands, key=str.casefold)
            for index, name in enumerate(ordered_internal):
                page = pages[command_dir / builder.internal_file(module, name)]
                previous = builder.internal_file(module, ordered_internal[index - 1]) if index else None
                following = builder.internal_file(module, ordered_internal[index + 1]) if index + 1 < len(ordered_internal) else None
                if (page.previous, page.next) != (previous, following):
                    raise AssertionError(f"{language}: invalid command navigation for {module}::{name}")
        for path, page in pages.items():
            if language not in path.relative_to(DOCS).parts[:1]:
                continue
            other = "en" if language == "de" else "de"
            corresponding = DOCS / other / path.relative_to(DOCS / language)
            if page.language_link is None:
                raise AssertionError(f"Missing language switch: {path}")
            resolved = (path.parent / unquote(urlsplit(page.language_link).path)).resolve()
            if resolved != corresponding.resolve() or not resolved.is_file():
                raise AssertionError(f"Invalid language switch: {path} -> {page.language_link}")

    links = 0
    for path, page in pages.items():
        if INTERNAL_WORDING.search(" ".join(page.visible)):
            raise AssertionError(f"Development wording in user documentation: {path}")
        markup = path.read_text(encoding="utf-8")
        if "Generated by Scripts/Build-PWA-Reference.py" in markup:
            raise AssertionError(f"Generator metadata in user documentation: {path}")
        for link in page.links:
            parsed = urlsplit(link)
            if parsed.scheme or parsed.netloc:
                raise AssertionError(f"External link in offline reference: {path} -> {link}")
            if re.search(r"(?i)(?:^|/)(?:Development|Phase\d+)(?:/|$)", parsed.path):
                raise AssertionError(f"Development link in user documentation: {path} -> {link}")
            target = (path.parent / unquote(parsed.path)).resolve() if parsed.path else path.resolve()
            if not target.is_file():
                raise AssertionError(f"Broken link: {path} -> {link}")
            if parsed.fragment:
                target_page = pages.get(target) or parse(target)
                if unquote(parsed.fragment) not in target_page.ids:
                    raise AssertionError(f"Broken anchor: {path} -> {link}")
            links += 1

    raw = (DOCS / "assets" / "search-index.js").read_text(encoding="utf-8")
    match = re.search(r"window\.ModuleSearchIndex = (.*);", raw)
    if not match:
        raise AssertionError("Search index is missing")
    index = json.loads(match.group(1))
    for language in ("de", "en"):
        for entry in index[language]:
            if INTERNAL_WORDING.search(" ".join(entry.values())):
                raise AssertionError(f"{language}: development wording in search entry {entry['title']}")
        hrefs = {entry["href"] for entry in index[language]}
        for name in api:
            if f"commands/pwa-{name.lower()}.html" not in hrefs:
                raise AssertionError(f"{language}: missing search entry for {name}")
        for module, commands in internal.items():
            for name in commands:
                if f"commands/{builder.internal_file(module, name)}" not in hrefs:
                    raise AssertionError(f"{language}: missing search entry for {module}::{name}")
        for name in constants:
            identifier = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
            if f"commands/index.html#const-pwa-{identifier}" not in hrefs:
                raise AssertionError(f"{language}: missing search entry for {name}")
        for guide in guides:
            if f"guides/{guide['id']}.html" not in hrefs:
                raise AssertionError(f"{language}: missing search entry for guide {guide['id']}")
        for name in builder.EXAMPLES:
            if f"examples/{builder.slug(name)}.html" not in hrefs:
                raise AssertionError(f"{language}: missing search entry for example {name}")
        if "examples/purebasic-module-probe.html" not in hrefs:
            raise AssertionError(f"{language}: missing search entry for the PureBasic example")

    reference_style = DATA / "Reference-Assets" / "style.css"
    if (DOCS / "assets" / "style.css").read_bytes() != reference_style.read_bytes():
        raise AssertionError("WebUI reference stylesheet was modified")

    generated = list(pages) + [DOCS / "assets" / "search-index.js"]
    before = {path: hashlib.sha256(path.read_bytes()).digest() for path in generated}
    subprocess.run([sys.executable, str(SOURCE / "Scripts" / "Build-PWA-Reference.py")], check=True)
    for path, digest in before.items():
        if hashlib.sha256(path.read_bytes()).digest() != digest:
            raise AssertionError(f"Non-reproducible output: {path}")
    print(f"PASS: {len(api)} PWA and {sum(map(len, internal.values()))} internal command pages per language, "
          f"{len(internal)} internal modules, {len(constants)} constants/events, {len(guides)} guides per language, "
          f"{len(pages)} HTML pages, {links} local links, navigation, search coverage and reproducibility.")


if __name__ == "__main__":
    main()
