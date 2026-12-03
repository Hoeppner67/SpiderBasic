import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
SITE = ROOT / "Documentation"
PBI = ROOT / "SecureSQLite.pbi"
REQUIRED_SECTIONS = {
    "syntax", "description", "parameters", "return", "notes",
    "errors", "examples", "related", "platforms"
}


class DocumentParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.ids = set()
        self.code = []
        self.language = None
        self.copy_buttons = 0
        self.in_code = False

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "html":
            self.language = attributes.get("lang")
        for attribute in ("href", "src"):
            if attribute in attributes:
                self.links.append(attributes[attribute])
        if attributes.get("id"):
            self.ids.add(attributes["id"])
        if tag == "button" and "data-copy" in attributes:
            self.copy_buttons += 1
        if tag == "code":
            self.in_code = True

    def handle_endtag(self, tag):
        if tag == "code":
            self.in_code = False

    def handle_data(self, data):
        if self.in_code:
            self.code.append(data)


def fail(message):
    print(f"FAIL: {message}", file=sys.stderr)
    raise SystemExit(1)


def check_debug_side_effects(path):
    operations = (
        "Initialize", "BindASync", "UnBindAsync", "Create", "Open", "Inspect",
        "State", "Query", "Update", "Commit", "ResolveCommit", "BindString",
        "BindLong", "BindDouble", "BindNull", "BindBlob", "Lock", "Release",
        "ChangePassword", "ExportBackup", "ValidateBackup", "ImportBackup",
        "TakeBuffer", "GetBlob", "FinishJob",
    )
    call = re.compile(r"\bSQLite::(?:" + "|".join(operations) + r")\s*\(", re.IGNORECASE)
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        # Ignore quoted text, comments and subsequent colon-separated statements.
        code = re.sub(r'"(?:[^"]|"")*"', '""', line).split(";", 1)[0]
        for statement in re.split(r"(?<!:):(?!:)", code):
            debug = re.search(r"\bDebug\b", statement, re.IGNORECASE)
            if debug and call.search(statement[debug.end():]):
                fail(f"Required operation inside Debug in {path}:{number}.")


def parse(path):
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError as error:
        fail(f"{path.relative_to(ROOT)} is not valid UTF-8: {error}")
    parser = DocumentParser()
    parser.feed(text)
    parser.close()
    return text, parser


def local_target(source, reference):
    parts = urlsplit(reference)
    if parts.scheme or parts.netloc:
        fail(f"External URL is not allowed in offline docs: {source.relative_to(SITE)} -> {reference}")
    target = (source.parent / unquote(parts.path)).resolve() if parts.path else source.resolve()
    if target != ROOT.resolve() and ROOT.resolve() not in target.parents:
        fail(f"Local reference escapes package root: {source.relative_to(SITE)} -> {reference}")
    if not target.is_file():
        fail(f"Missing local target: {source.relative_to(SITE)} -> {reference}")
    if parts.fragment and target.suffix.lower() == ".html":
        _, target_parser = parse(target)
        if unquote(parts.fragment) not in target_parser.ids:
            fail(f"Missing anchor: {source.relative_to(SITE)} -> {reference}")
    return target


manifest = json.loads((SITE / "api-manifest.json").read_text(encoding="utf-8"))
version = (ROOT / "VERSION").read_text(encoding="utf-8-sig").strip()
declarations = {}
public_constants = {}
source_bytes = PBI.read_bytes()
if not source_bytes.startswith(b"\xef\xbb\xbf"):
    fail("SpiderBasic source does not retain its required UTF-8 BOM.")
pbi_text = source_bytes.decode("utf-8-sig")
prefix, module_text = pbi_text.split("DeclareModule SQLite", 1)
block, implementation = module_text.split("EndDeclareModule", 1)
# The integrated demo after EndModule is not part of the module implementation.
implementation = implementation.split("\nEndModule", 1)[0]
for line in block.splitlines():
    match = re.fullmatch(r"\s*Declare(?:\.[isdb])?\s+(\w+)\(.*\)\s*", line)
    if match:
        declarations[match.group(1)] = line.strip()
    constant = re.fullmatch(r"\s*(#\w+)\s*=\s*(\d+)\s*", line)
    if constant:
        public_constants[constant.group(1)] = int(constant.group(2))

if set(declarations) != set(manifest["procedures"]):
    fail("Generated procedure manifest does not match DeclareModule.")
references = {
    match.group(1): match.group(2).strip()
    for match in re.finditer(r"^;\s*SQLite::(\w+)\((.*)\)\s+-\s+", prefix, re.MULTILINE)
}
if set(references) != set(declarations):
    fail("The compact source command reference does not match DeclareModule.")
for name, declaration in declarations.items():
    parameters = re.search(r"\((.*)\)", declaration).group(1).strip()
    if references[name] != parameters:
        fail(f"Command reference signature differs from DeclareModule for {name}.")
procedure_lines = implementation.splitlines()
procedure_comments = 0
for index, line in enumerate(procedure_lines):
    procedure = re.match(r"\s*Procedure(?:\.[isdb])?\s+(\w+)\(", line)
    if procedure:
        following = next((value.strip() for value in procedure_lines[index + 1:] if value.strip()), "")
        if not following.startswith(";"):
            fail(f"Missing first-line purpose comment for {line.strip()}.")
        if procedure.group(1) in declarations:
            procedure_comments += 1
if procedure_comments != len(declarations):
    fail(f"Expected {len(declarations)} commented module procedures, found {procedure_comments}.")
constant_lines = block.splitlines()
for index, line in enumerate(constant_lines):
    if re.match(r"\s*#\w+\s*=", line):
        if index == 0 or not constant_lines[index - 1].strip().startswith(";"):
            fail(f"Missing English description for public constant {line.strip()}.")
if len(manifest["procedures"]) != 48 or len(manifest["constants"]) != len(public_constants):
    fail("Unexpected public API page counts.")
manifest_constants = {item["name"]: item["value"] for item in manifest["constants"]}
if manifest_constants != public_constants:
    fail("Generated constant manifest does not match DeclareModule.")
if any(not isinstance(item.get("commands"), list) for item in manifest["constants"]):
    fail("Public constant manifest is missing command mappings.")

compatibility_source = Path(__file__).resolve().parents[1] / "Documentation" / "examples" / "secure-sqlite-compatibility.sb"
compatibility_bytes = compatibility_source.read_bytes()
if not compatibility_bytes.startswith(b"\xef\xbb\xbf"):
    fail("Compatibility SpiderBasic example does not retain its required UTF-8 BOM.")
compatibility_example = compatibility_bytes.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").strip()
rows_source = ROOT / "Documentation" / "examples" / "secure-sqlite-rows.sb"
rows_bytes = rows_source.read_bytes()
if not rows_bytes.startswith(b"\xef\xbb\xbf"):
    fail("Runnable Rows SpiderBasic example does not retain its required UTF-8 BOM.")
rows_example = rows_bytes.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").strip()

for example in sorted((SITE / "examples").glob("*.sb")):
    check_debug_side_effects(example)
for demo in sorted((ROOT / "Demo").rglob("*.sb")):
    check_debug_side_effects(demo)
for template in sorted((ROOT / "Source" / "Documentation" / "examples").glob("*.sb")):
    check_debug_side_effects(template)

html_files = sorted(SITE.rglob("*.html"))
if len(html_files) != 205:
    fail(f"Expected 205 generated HTML pages, found {len(html_files)}.")
readme = ROOT / "README.md"
if not readme.is_file() or "Documentation/index.html" not in readme.read_text(encoding="utf-8"):
    fail("README does not contain a direct relative link to Documentation/index.html.")
for asset in (SITE / "assets").glob("*"):
    if asset.is_file() and re.search(r"https?://", asset.read_text(encoding="utf-8")):
        fail(f"Offline documentation asset refers to a remote URL: {asset.relative_to(ROOT)}.")

for source in html_files:
    text, document = parse(source)
    expected_language = source.relative_to(SITE).parts[0]
    if expected_language in ("de", "en") and document.language != expected_language:
        fail(f"Incorrect html lang in {source.relative_to(SITE)}.")
    for link in document.links:
        if link.startswith(("mailto:", "data:")):
            fail(f"Unexpected non-local link in {source.relative_to(SITE)}: {link}")
        local_target(source, link)
    if source.parts[-3] in ("de", "en") and source.parts[-2] == "commands":
        name = source.stem
        if name != "index":
            item = next((entry for entry in declarations if re.sub(r"[^a-z0-9]+", "-", entry.lower()).strip("-") == name), None)
            if not item:
                fail(f"Command page has no matching public declaration: {source.relative_to(SITE)}")
            if "DeclareModule declaration" in text or "DeclareModule-Deklaration" in text:
                fail(f"Redundant DeclareModule section remains in {source.relative_to(SITE)}.")
            if not REQUIRED_SECTIONS.issubset(document.ids):
                fail(f"Required command sections missing from {source.relative_to(SITE)}.")
            if document.copy_buttons < 2:
                fail(f"Syntax/example copy controls missing from {source.relative_to(SITE)}.")
            code_blocks = re.findall(
                r'<pre><code class="language-purebasic">(.*?)</code></pre>', text, re.DOTALL
            )
            if len(code_blocks) != 2:
                fail(f"Expected one syntax and one focused example block in {source.relative_to(SITE)}.")
            example_code = html.unescape(code_blocks[-1])
            if "Debug " not in example_code:
                fail(f"Example does not show debugger output in {source.relative_to(SITE)}.")
            if f"SQLite::{item}" not in example_code:
                fail(f"Example does not use SQLite::{item} in {source.relative_to(SITE)}.")
            download = SITE / "examples" / f"secure-sqlite-{re.sub(r'[^a-z0-9]+', '-', item.lower()).strip('-')}.sb"
            download_source = download.read_text(encoding="utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").strip()
            if example_code.strip() != download_source:
                fail(f"Command page and downloadable source differ in {source.relative_to(SITE)}.")
            if len(example_code.splitlines()) > 20:
                fail(f"Example is longer than 20 lines in {source.relative_to(SITE)}.")
            if re.search(r"(?mi)^\s*Session\.i\s*=\s*0|SQLite::(?:JobStatus|JobError|JobErrorName|JobSession|JobInfo|Rows|Columns|ColumnName|ColumnType|GetString|GetLong|GetDouble|GetBlob)\(0\)|AllocateMemory\(0\)", example_code):
                fail(f"Example contains an invalid placeholder handle or buffer in {source.relative_to(SITE)}.")
            session_examples = {
                "State", "BindString", "BindLong", "BindDouble", "BindNull", "BindBlob",
                "Update", "Query", "Rows", "Columns", "ColumnName", "ColumnType",
                "GetString", "GetLong", "GetDouble", "GetBlob", "Commit", "Lock",
                "Release", "ChangePassword", "ExportBackup", "ResolveCommit",
            }
            if item in session_examples and (
                "SQLite::Create(" not in example_code or
                "SQLite::JobSession(SQLite::AsyncJob())" not in example_code
            ):
                fail(f"Session example does not create and obtain a real session in {source.relative_to(SITE)}.")
            query_examples = {
                "BindString", "BindLong", "BindDouble", "BindNull", "BindBlob",
                "Query", "Rows", "Columns", "ColumnName", "ColumnType",
                "GetString", "GetLong", "GetDouble", "GetBlob",
            }
            if item in query_examples and "SQLite::Query(Session," not in example_code:
                fail(f"Query-result example does not start a query in {source.relative_to(SITE)}.")
            if item == "UnBindAsync":
                if (
                    "SQLite::BindASync(@DatabaseEvent())" not in example_code or
                    "SQLite::BindASync(@CleanupEvent(), SQLite::#Async_Inspected)" not in example_code or
                    "Unbind failed; application callback ran." not in example_code or
                    example_code.index("SQLite::UnBindAsync(") > example_code.index("SQLite::Inspect(Database)")
                ):
                    fail(f"UnBindAsync example does not verify callback removal before the next event in {source.relative_to(SITE)}.")
            ui_pattern = (
                r"\b(EditorGadget|TextGadget|StringGadget|ButtonGadget|SetGadgetText)\b"
                if item == "Rows" else
                r"\b(OpenWindow|EditorGadget|TextGadget|StringGadget|ButtonGadget|SetGadgetText)\b"
            )
            timer_host_only = re.search(r"(?mi)^\s*OpenWindow\(0,\s*0,\s*0,\s*1,\s*1,", example_code) and "BindEvent(#PB_Event_Timer" in example_code
            if re.search(ui_pattern, example_code) and not timer_host_only:
                fail(f"Command example contains unnecessary UI code in {source.relative_to(SITE)}.")
            if re.search(r"(?mi)^\s*While\b", example_code):
                fail(f"Command example contains a blocking loop in {source.relative_to(SITE)}.")
            if item == "Rows":
                required_rows_source = (
                    'XIncludeFile "SecureSQLite.pbi"',
                    "SQLite::Initialize()",
                    "SQLite::Create(",
                    "SQLite::JobSession(SQLite::AsyncJob())",
                    'SQLite::Query(Session, "SELECT 1 AS example_row")',
                    "SQLite::Rows(SQLite::AsyncJob())",
                    "SQLite::#Async_QueryCompleted",
                    "SQLite::BindASync(@DatabaseEvent())",
                )
                if example_code.strip() != rows_example:
                    fail(f"Rows page does not show the complete IDE-runnable source in {source.relative_to(SITE)}.")
                if not all(value in example_code for value in required_rows_source):
                    fail(f"Runnable Rows example is missing setup or completion handling in {source.relative_to(SITE)}.")
            if item in ("IsSupported", "MissingFeatures"):
                features = (
                    "Secure Context", "Web Crypto API", "crypto.getRandomValues()",
                    "crypto.subtle", "Web Locks API", "IndexedDB", "WebAssembly",
                    "URL", "TextEncoder", "TextDecoder"
                )
                compatibility_checks = {
                    "shared source": example_code.strip() == compatibility_example,
                    "relative include": 'XIncludeFile "SecureSQLite.pbi"' in example_code,
                    "IsSupported call": "SQLite::IsSupported()" in example_code,
                    "MissingFeatures call": "SQLite::MissingFeatures()" in example_code,
                    "unsupported branch": "#False" in example_code,
                    "documented feature names": all(feature in text for feature in features),
                }
                failed_compatibility_checks = [
                    check for check, passed in compatibility_checks.items() if not passed
                ]
                if failed_compatibility_checks:
                    fail(
                        f"Compatibility example is incomplete in {source.relative_to(SITE)}: "
                        + ", ".join(failed_compatibility_checks)
                    )
            if item == "InitializeStatus":
                required = ("SQLite::#Init_NotStarted", "SQLite::#Init_Initializing",
                            "SQLite::#Init_Ready", "SQLite::#Init_Failed")
                if "id=\"constants\"" not in text or not all(value in text for value in required):
                    fail(f"Initialization constants section is incomplete in {source.relative_to(SITE)}.")
            if item == "JobStatus":
                required = ("SQLite::#Job_Unknown", "SQLite::#Job_Running",
                            "SQLite::#Job_Succeeded", "SQLite::#Job_Failed")
                if "id=\"constants\"" not in text or not all(value in text for value in required):
                    fail(f"Job constants section is incomplete in {source.relative_to(SITE)}.")
            if item == "ColumnType":
                required = ("SQLite::#Type_Text", "SQLite::#Type_Blob",
                            "SQLite::#Type_Null")
                if "id=\"constants\"" not in text or not all(value in text for value in required):
                    fail(f"Query type constants section is incomplete in {source.relative_to(SITE)}.")
        elif len([value for value in manifest["procedures"] if (source.parent / (re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") + ".html")).is_file()]) != 48:
            fail(f"Command index does not contain all 48 command pages in {expected_language}.")

for language in ("de", "en"):
    home = (SITE / language / "index.html").read_text(encoding="utf-8")
    if f"SecureSQLite {version}" not in home:
        fail(f"Documentation version does not match VERSION for {language}.")
    for item in manifest["procedures"]:
        slug = re.sub(r"[^a-z0-9]+", "-", item.lower()).strip("-")
        if not (SITE / language / "commands" / f"{slug}.html").is_file():
            fail(f"Missing {language} command page for {item}.")
    for item in manifest["constants"]:
        slug = re.sub(r"[^a-z0-9]+", "-", item["name"].lstrip("#").lower()).strip("-")
        if not (SITE / language / "constants" / f"{slug}.html").is_file():
            fail(f"Missing {language} constant page for {item['name']}.")
        constant_page = (SITE / language / "constants" / f"{slug}.html").read_text(encoding="utf-8")
        if f"SQLite::{html.escape(item['name'])}" not in constant_page:
            fail(f"Qualified constant name missing from {language} page for {item['name']}.")
    initialize = (SITE / language / "commands" / "initialize.html").read_text(encoding="utf-8")
    if (
        "SQLite::Initialize()" not in initialize or
        "SQLite::InitializeStatus()" not in initialize or
        "Job = SQLite::Initialize()" in initialize
    ):
        fail(f"StartInitialize example confuses initialization acceptance with a job ID in {language}.")
    for item in manifest["procedures"]:
        if item in manifest["procedures"] and item not in ("Initialize", "IsSupported", "MissingFeatures", "IsReady", "InitializeStatus", "Error", "ErrorName", "ErrorCode", "BindString", "BindLong", "BindDouble", "BindNull", "BindBlob", "Rows", "Columns", "ColumnName", "ColumnType", "GetString", "GetLong", "GetDouble", "GetBlob", "TakeBuffer", "JobStatus", "JobError", "JobErrorName", "JobSession", "JobInfo", "FinishJob", "BindASync", "UnBindAsync", "AsyncType", "AsyncJob", "AsyncResult", "IsBusy"):
            page = (SITE / language / "commands" / f"{re.sub(r'[^a-z0-9]+', '-', item.lower()).strip('-')}.html").read_text(encoding="utf-8")
            if "SQLite::BindASync(" not in page or "SQLite::AsyncJob(" not in page:
                fail(f"Asynchronous example omits BindASync or AsyncJob for {item} in {language}.")
            page_code = "\n".join(
                html.unescape(block)
                for block in re.findall(
                    r'<pre><code class="language-purebasic">(.*?)</code></pre>', page, re.DOTALL
                )
            )
            if re.search(r"(?mi)^\s*While\b", page_code):
                fail(f"Asynchronous example contains a blocking loop for {item} in {language}.")

for item in manifest["procedures"]:
    slug = re.sub(r"[^a-z0-9]+", "-", item.lower()).strip("-")
    de_page = (SITE / "de" / "commands" / f"{slug}.html").read_text(encoding="utf-8")
    en_page = (SITE / "en" / "commands" / f"{slug}.html").read_text(encoding="utf-8")
    de_examples = re.findall(r'<section class="command-section" id="examples">(.*?)</section>', de_page, re.DOTALL)
    en_examples = re.findall(r'<section class="command-section" id="examples">(.*?)</section>', en_page, re.DOTALL)
    if not de_examples or not en_examples:
        fail(f"Missing bilingual example section for {item}.")
    de_code = re.findall(r'<pre><code class="language-purebasic">(.*?)</code></pre>', de_examples[0], re.DOTALL)
    en_code = re.findall(r'<pre><code class="language-purebasic">(.*?)</code></pre>', en_examples[0], re.DOTALL)
    if not de_code or de_code != en_code:
        fail(f"German and English example source differs for {item}.")

for item in manifest["procedures"]:
    slug = re.sub(r"[^a-z0-9]+", "-", item.lower()).strip("-")
    expected_constants = sorted(
        constant["name"] for constant in manifest["constants"] if item in constant["commands"]
    )
    for language in ("de", "en"):
        page = (SITE / language / "commands" / f"{slug}.html").read_text(encoding="utf-8")
        section = re.search(
            r'<section class="command-section" id="constants">(.*?)</section>', page, re.DOTALL
        )
        actual_constants = (
            re.findall(r"SQLite::(#[A-Za-z0-9_]+)", section.group(1))
            if section else []
        )
        if sorted(actual_constants) != expected_constants:
            fail(f"Incorrect or missing command-to-constant mapping for {item} in {language}.")

de_home = (SITE / "de" / "index.html").read_text(encoding="utf-8")
if not all(character in de_home for character in ("ä", "ö", "ü", "ß")):
    fail("German home page does not contain expected UTF-8 umlauts.")
if "https://" in "\n".join(path.read_text(encoding="utf-8") for path in SITE.rglob("*.html")):
    fail("Generated HTML contains a remote URL.")

print(
    f"PASS: {len(html_files)} UTF-8 HTML pages; "
    f"{len(manifest['procedures'])} commands, {len(manifest['constants'])} constants, "
    f"{manifest['errorIdentifierCount']} error identifiers, {manifest['guideCount']} guides; "
    "all local links, anchors, signatures, sections, language attributes, and offline assets verified."
)
