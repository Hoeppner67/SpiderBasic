import ast
import html
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "Documentation"
SOURCE_DOCS = Path(__file__).resolve().parent
CONTENT = json.loads((SOURCE_DOCS / "content.json").read_text(encoding="utf-8"))
DETAILS = json.loads((SOURCE_DOCS / "api_details.json").read_text(encoding="utf-8"))
COMMAND_DETAILS = json.loads((SOURCE_DOCS / "command_details.json").read_text(encoding="utf-8"))
EXAMPLES = json.loads((SOURCE_DOCS / "component_examples.json").read_text(encoding="utf-8"))
CHAPTERS = json.loads((SOURCE_DOCS / "command_chapters.json").read_text(encoding="utf-8"))
SOURCE = (ROOT / "WebUI.sbi").read_text(encoding="utf-8-sig")


def attribute_defaults():
    defaults = {}
    for group in DETAILS["attributeDefaults"]:
        for name in group["names"]:
            key = (group["component"], name)
            if key in defaults:
                raise ValueError(f"Duplicate attribute default: {key}")
            defaults[key] = group
    expected = {(item["component"], item["name"]) for item in DETAILS["functionalAttributes"]}
    if set(defaults) != expected:
        raise ValueError(f"Attribute default mismatch: missing {expected - set(defaults)}, unknown {set(defaults) - expected}")
    return defaults


ATTRIBUTE_DEFAULTS = attribute_defaults()


def escape(value):
    return html.escape(str(value), quote=True)


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def split_parameters(value):
    if not value.strip():
        return []
    result = []
    start = 0
    depth = 0
    quoted = False
    for index, character in enumerate(value):
        if character == '"':
            quoted = not quoted
        elif not quoted and character == "(":
            depth += 1
        elif not quoted and character == ")":
            depth -= 1
        elif not quoted and depth == 0 and character == ",":
            result.append(value[start:index].strip())
            start = index + 1
    result.append(value[start:].strip())
    return result


def parse_parameter(value):
    match = re.fullmatch(r"([A-Za-z_]\w*)(?:\.([A-Za-z]))?(\$)?(?:\s*=\s*(.*))?", value)
    if not match:
        return {"source": value, "name": value, "type": "unspecified", "default": ""}
    name, suffix, string_suffix, default = match.groups()
    return {
        "source": value,
        "name": name,
        "type": suffix.lower() if suffix else ("s" if string_suffix else "unspecified"),
        "default": default or "",
    }


def safe_integer(expression, constants):
    expression = re.sub(
        r"#([A-Za-z0-9_]+)",
        lambda match: "C_" + match.group(1),
        expression.strip(),
    )
    try:
        tree = ast.parse(expression, mode="eval")
    except SyntaxError:
        return None

    def evaluate(node):
        if isinstance(node, ast.Expression):
            return evaluate(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, int):
            return node.value
        if isinstance(node, ast.Name) and node.id.startswith("C_"):
            return constants.get(node.id[2:])
        if isinstance(node, ast.UnaryOp):
            value = evaluate(node.operand)
            if value is None:
                return None
            if isinstance(node.op, ast.UAdd):
                return value
            if isinstance(node.op, ast.USub):
                return -value
            if isinstance(node.op, ast.Invert):
                return ~value
        if isinstance(node, ast.BinOp):
            left = evaluate(node.left)
            right = evaluate(node.right)
            if left is None or right is None:
                return None
            operations = {
                ast.Add: lambda: left + right,
                ast.Sub: lambda: left - right,
                ast.Mult: lambda: left * right,
                ast.FloorDiv: lambda: left // right,
                ast.Div: lambda: left // right,
                ast.LShift: lambda: left << right,
                ast.RShift: lambda: left >> right,
                ast.BitOr: lambda: left | right,
                ast.BitAnd: lambda: left & right,
                ast.BitXor: lambda: left ^ right,
            }
            operation = operations.get(type(node.op))
            return operation() if operation else None
        return None

    try:
        return evaluate(tree)
    except (ArithmeticError, ValueError):
        return None


def parse_constant_values(module_lines):
    values = {}
    raw_values = {}
    enum_value = None
    in_enumeration = False

    for line in module_lines:
        stripped = line.strip()
        enum_match = re.fullmatch(r"Enumeration(?:\s+(.+))?", stripped)
        if enum_match:
            in_enumeration = True
            start = enum_match.group(1) or "0"
            enum_value = safe_integer(start, values)
            continue
        if stripped == "EndEnumeration":
            in_enumeration = False
            enum_value = None
            continue

        match = re.match(r"^(#\w+)(?:\s*=\s*(.*))?$", stripped)
        if not match:
            continue
        name, expression = match.groups()
        key = name[1:]
        if expression is not None:
            raw = expression.strip()
            raw_values[key] = raw
            numeric = safe_integer(raw, values)
            if numeric is not None:
                values[key] = numeric
                if in_enumeration:
                    enum_value = numeric + 1
            elif in_enumeration:
                enum_value = None
        elif in_enumeration:
            if enum_value is not None:
                raw_values[key] = str(enum_value)
                values[key] = enum_value
                enum_value += 1
            else:
                raw_values[key] = "next enumeration value"
        else:
            raw_values[key] = "declared without an explicit value"

    return raw_values, values


def parse_api():
    lines = SOURCE.splitlines()
    module_start = next(index for index, line in enumerate(lines) if line.strip() == "DeclareModule WebUI")
    module_end = next(
        index for index in range(module_start + 1, len(lines))
        if lines[index].strip() == "EndDeclareModule"
    )
    module_lines = lines[module_start + 1:module_end]

    reference = {}
    group = ""
    for line in lines[:module_start]:
        heading = re.match(r"; --- (.+) ---", line)
        if heading:
            group = heading.group(1)
        entry = re.match(r"; WebUI::([^\s]+)\s+-\s+(.*)", line)
        if not entry:
            continue
        symbol, description = entry.groups()
        if symbol.startswith("#"):
            reference[symbol] = {"kind": "constant", "group": group, "description": description}
        else:
            name = symbol.split("(", 1)[0]
            visibility = "internal" if "not for direct calls" in group.lower() else "public"
            reference[name] = {
                "kind": "procedure",
                "group": group,
                "description": description,
                "visibility": visibility,
            }

    procedures = []
    for line in module_lines:
        match = re.match(r"\s*(Declare(?:\.([A-Za-z]))?)\s+([A-Za-z_]\w*)\((.*)\)\s*$", line)
        if not match:
            continue
        declaration, return_suffix, name, parameter_source = match.groups()
        ref = reference.get(name, {})
        procedures.append({
            "name": name,
            "kind": "procedure",
            "visibility": ref.get("visibility", "public"),
            "testOnly": "test builds only" in ref.get("group", "").lower(),
            "group": ref.get("group", "Public procedures"),
            "description": ref.get("description", "Public procedure declared by the module."),
            "descriptionDe": translate_description(
                ref.get("description", "Public procedure declared by the module."), name, "procedure"
            ),
            "declaration": line.strip(),
            "returnType": (return_suffix or "void").lower(),
            "parameters": [parse_parameter(part) for part in split_parameters(parameter_source)],
        })

    raw_values, numeric_values = parse_constant_values(module_lines)
    constants = []
    internals = []
    for symbol, ref in reference.items():
        if ref["kind"] == "constant":
            key = symbol[1:]
            raw_value = raw_values.get(key, "not found in the module declaration")
            constants.append({
                "name": symbol,
                "kind": "constant",
                "testOnly": "test builds only" in ref["group"].lower(),
                "group": ref["group"],
                "description": ref["description"],
                "descriptionDe": translate_description(ref["description"], symbol, "constant"),
                "value": raw_value,
                "numericValue": numeric_values.get(key),
            })
        elif ref.get("visibility") == "internal" and symbol not in {
            procedure["name"] for procedure in procedures
        }:
            internals.append({
                "name": symbol,
                "kind": "internal",
                "group": ref["group"],
                "description": ref["description"],
                "descriptionDe": translate_description(ref["description"], symbol, "internal"),
            })

    for procedure in procedures:
        procedure["signature"] = "WebUI::" + procedure["name"] + "(" + ", ".join(
            parameter["source"] for parameter in procedure["parameters"]
        ) + ")"
    procedures.sort(key=lambda item: item["name"].lower())
    constants.sort(key=lambda item: item["name"].lower())
    internals.sort(key=lambda item: item["name"].lower())
    return procedures, constants, internals


PHRASES_DE = {
    "native mobileui": "nativer MobileUI",
    "responsive weekly timetable": "responsiver Wochenstundenplan",
    "responsive month calendar": "responsiver Monatskalender",
    "responsive table": "responsive Tabelle",
    "responsive chart": "responsives Diagramm",
    "chart data series": "Diagramm-Datenreihe",
    "timetable time slot": "Stundenplan-Zeitfenster",
    "table column": "Tabellenspalte",
    "color palette": "Farbpalette",
    "standalone icon": "eigenständiges Symbol",
    "date picker": "Datumsauswahl",
    "time picker": "Zeitauswahl",
    "file picker": "Dateiauswahl",
    "combo box": "Kombinationsfeld",
    "spin box": "Drehfeld",
    "progress bar": "Fortschrittsanzeige",
    "button": "Schaltfläche",
    "checkbox": "Kontrollkästchen",
    "input": "Eingabefeld",
    "switch": "Schalter",
    "option": "Option",
    "editor": "Editor",
    "calendar": "Kalender",
    "chart": "Diagramm",
    "timetable": "Stundenplan",
    "series": "Datenreihe",
    "item": "Element",
    "items": "Elemente",
    "page": "Seite",
    "page definition": "Seitendefinition",
    "menu": "Menü",
    "navigation bar": "Navigationsleiste",
    "container": "Container",
    "field": "Feld",
    "grid": "Grid",
    "theme": "Theme",
    "element": "Element",
    "text": "Text",
    "icon": "Symbol",
    "image": "Bild",
    "gadget": "Gadget",
    "dialog": "Dialog",
    "requester": "Meldungsdialog",
    "notification": "Benachrichtigung",
    "property": "Eigenschaft",
    "css property": "CSS-Eigenschaft",
    "attribute": "Attribut",
    "text attribute": "Textattribut",
    "decimal attribute": "Dezimalattribut",
    "decimal item attribute": "Dezimal-Elementattribut",
    "item attribute": "Elementattribut",
    "state": "Zustand",
    "tooltip": "Kurzinfo",
    "tooltip text": "Kurzinfo",
    "element color": "Elementfarbe",
    "color": "Farbe",
    "color role": "Farbrolle",
    "color value": "Farbwert",
    "menu item": "Menüeintrag",
    "list item": "Listeneintrag",
    "tab bar": "Tab-Leiste",
    "tab content section": "Tab-Inhalt",
    "accordion": "Akkordeon",
    "content section": "Inhaltsbereich",
    "appearance mode": "Darstellungsmodus",
    "appearance": "Darstellung",
    "shadow": "Schatten",
    "table row": "Tabellenzeile",
    "table rows": "Tabellenzeilen",
    "table grid lines": "Tabellengitternetz",
    "row heights": "Zeilenhöhen",
    "time ranges": "Zeitspannen",
    "breaks": "Pausen",
    "current time slot": "aktuelles Zeitfenster",
    "month view": "Monatsansicht",
    "day view": "Tagesansicht",
    "week view": "Wochenansicht",
    "agenda view": "Agenda-Ansicht",
    "week numbers": "Kalenderwochen",
    "empty agenda days": "leere Agenda-Tage",
    "current day": "aktueller Tag",
    "chart segment percentages": "Prozentwerte der Diagrammsegmente",
    "chart segment": "Diagrammsegment",
    "chart values": "Diagrammwerte",
    "chart data": "Diagrammdaten",
    "chart data points": "Diagrammdatenpunkte",
    "chart grid lines": "Diagrammgitternetz",
    "chart series legend": "Legende der Diagrammreihen",
    "reference line": "Referenzlinie",
    "reference lines": "Referenzlinien",
    "statistics summary": "Statistikübersicht",
    "valid chart values": "gültige Diagrammwerte",
    "population or sample variance": "Populations- oder Stichprobenvarianz",
    "population or sample standard deviation": "Populations- oder Stichprobenstandardabweichung",
    "first and last values": "ersten und letzten Werte",
    "first value": "erster Wert",
    "chart values visible": "sichtbare Diagrammwerte",
    "chart horizontal axis": "horizontale Diagrammachse",
    "category horizontal axis": "horizontale Kategorienachse",
    "time horizontal axis": "horizontale Zeitachse",
    "button variant": "Schaltflächenvariante",
    "text variant": "Textvariante",
    "theme color": "Theme-Farbe",
    "theme mode": "Theme-Modus",
    "background color": "Hintergrundfarbe",
    "text color": "Textfarbe",
    "title color": "Titelfarbe",
    "border color": "Rahmenfarbe",
    "hover color": "Hover-Farbe",
    "active or selected color": "aktive oder ausgewählte Farbe",
    "inactive color": "inaktive Farbe",
    "focus color": "Fokusfarbe",
    "icon color": "Symbolfarbe",
    "placeholder text color": "Platzhaltertextfarbe",
    "thumb color": "Grifffarbe",
    "shadow color": "Schattenfarbe",
    "primary theme color": "primäre Theme-Farbe",
    "accent color": "Akzentfarbe",
    "surface color": "Oberflächenfarbe",
    "value automatically": "Wert automatisch",
    "no value or selection": "Kein Wert oder keine Auswahl",
    "apply to all properties or element types": "Auf alle Eigenschaften oder Elementtypen anwenden",
    "indicate an error": "Fehler kennzeichnen",
    "preserve original icon colors": "Originalfarben des Symbols beibehalten",
    "default theme": "Standard-Theme",
    "light appearance": "helle Darstellung",
    "dark appearance": "dunkle Darstellung",
    "follow system appearance": "Systemdarstellung folgen",
    "information message type": "Informationsmeldung",
    "success message type": "Erfolgsmeldung",
    "warning message type": "Warnmeldung",
    "error message type": "Fehlermeldung",
    "question message type": "Fragemeldung",
    "show an ok button": "Eine OK-Schaltfläche anzeigen",
    "show ok and cancel buttons": "OK- und Abbrechen-Schaltflächen anzeigen",
    "show yes and no buttons": "Ja- und Nein-Schaltflächen anzeigen",
    "show yes, no and cancel buttons": "Ja-, Nein- und Abbrechen-Schaltflächen anzeigen",
    "enable a shadow": "Schatten aktivieren",
    "make an input read-only": "Eingabefeld schreibgeschützt schalten",
    "resize an editor to its content": "Editorhöhe an den Inhalt anpassen",
    "allow multiple file or calendar selections": "Mehrfachauswahl von Dateien oder Kalenderdaten erlauben",
    "open an accordion initially": "Akkordeon anfangs geöffnet anzeigen",
    "define an assignable action menu": "Zuweisbares Aktionsmenü definieren",
    "enable table sorting": "Tabellensortierung aktivieren",
    "alternate table row colors": "Tabellenzeilen abwechselnd einfärben",
    "show table grid lines": "Tabellengitternetz anzeigen",
    "keep table headers visible while scrolling": "Tabellenköpfe beim Scrollen sichtbar halten",
    "treat table rows as records": "Tabellenzeilen als Datensätze behandeln",
    "treat table columns as records": "Tabellenspalten als Datensätze behandeln",
    "show full mobile cards": "Vollständige mobile Karten anzeigen",
    "show expandable mobile cards": "Erweiterbare mobile Karten anzeigen",
    "keep a scrollable mobile table": "Mobile Tabelle scrollbar halten",
    "scale row heights to slot duration": "Zeilenhöhen an Zeitfensterdauer anpassen",
    "select one calendar day": "Einen Kalendertag auswählen",
    "select a calendar date range": "Einen Kalenderzeitraum auswählen",
    "highlight the current day": "Den aktuellen Tag hervorheben",
    "display a line chart": "Liniendiagramm anzeigen",
    "display an area chart": "Flächendiagramm anzeigen",
    "display a column chart": "Säulendiagramm anzeigen",
    "display a bar chart": "Balkendiagramm anzeigen",
    "display a pie chart": "Kreisdiagramm anzeigen",
    "display a donut chart": "Ringdiagramm anzeigen",
    "stack values by category or time": "Werte nach Kategorie oder Zeit stapeln",
    "use a category horizontal axis": "Kategorien auf der horizontalen Achse verwenden",
    "use a time horizontal axis": "Zeit auf der horizontalen Achse verwenden",
    "use popup presentation for supported components": "Popup-Darstellung für unterstützte Komponenten verwenden",
    "use modal dialog presentation": "Modale Dialogdarstellung verwenden",
    "use embedded dialog presentation": "Eingebettete Dialogdarstellung verwenden",
    "enable dialog dismissal": "Schließen des Dialogs ermöglichen",
    "allow automatic palette color": "Automatische Palettenfarbe erlauben",
    "show palette reset": "Paletten-Zurücksetzen anzeigen",
    "show palette mode selector": "Paletten-Modusauswahl anzeigen",
    "native mobileui": "nativer MobileUI",
}

VERBS_DE = (
    ("Create and show ", "Erstellt und zeigt "),
    ("Navigate to ", "Navigiert zu "),
    ("Remove all ", "Entfernt alle "),
    ("Show ", "Zeigt "),
    ("Hide ", "Blendet aus: "),
    ("Create ", "Erstellt "),
    ("Add ", "Fügt hinzu: "),
    ("Remove ", "Entfernt "),
    ("Clear ", "Leert "),
    ("Count ", "Zählt "),
    ("Get ", "Liest ab: "),
    ("Set ", "Setzt "),
    ("Open ", "Öffnet "),
    ("Close ", "Schließt "),
    ("Start ", "Startet "),
    ("Free ", "Gibt frei: "),
    ("Check ", "Prüft "),
    ("Reset ", "Setzt zurück: "),
    ("Insert ", "Fügt ein: "),
    ("Register ", "Registriert "),
    ("Assign ", "Weist zu: "),
    ("Enable ", "Aktiviert "),
    ("Allow ", "Erlaubt "),
    ("Use ", "Verwendet "),
    ("Keep ", "Behält "),
    ("Treat ", "Behandelt "),
    ("Select ", "Wählt aus: "),
    ("Display ", "Zeigt "),
    ("Make ", "Macht "),
    ("Preserve ", "Bewahrt "),
    ("Determine ", "Bestimmt "),
    ("Indicate ", "Kennzeichnet "),
    ("Apply ", "Wendet an: "),
    ("Inspect ", "Prüft "),
)


def translate_description(description, name, kind):
    if kind == "internal":
        return "Interner Implementierungshelfer. Nicht direkt aufrufen."
    if kind == "procedure" and name in COMMAND_DETAILS["summariesDe"]:
        return COMMAND_DETAILS["summariesDe"][name]
    if kind == "procedure" and description == "Public procedure declared by the module.":
        return "Öffentliche, im Modul deklarierte Prozedur."
    lowered = description.lower().rstrip(".")
    if kind == "constant":
        if lowered.startswith("native mobileui"):
            return "Nativer MobileUI-Alias; der konkrete Wert steht in der Deklaration."
        if lowered.endswith(" element"):
            return "Elementtyp für Theme-Anpassungen."
        if lowered.endswith(" color") or " color" in lowered:
            return "Farbrolle bzw. Farboption für die Komponente."
        if lowered.endswith("constant") and lowered.startswith("native "):
            return "Alias auf eine native SpiderBasic-Konstante."
    for phrase, translated in sorted(PHRASES_DE.items(), key=lambda item: len(item[0]), reverse=True):
        lowered = lowered.replace(phrase, translated)
    if kind == "constant":
        return lowered[:1].upper() + lowered[1:] + "."
    for verb, translated_verb in VERBS_DE:
        if lowered.startswith(verb.lower()):
            remainder = lowered[len(verb):].strip()
            remainder = re.sub(r"^(a|an|the)\s+", "", remainder, flags=re.IGNORECASE)
            return (translated_verb + remainder).rstrip(".") + "."
    return "WebUI-" + ("Befehl" if kind == "procedure" else "Eintrag") + " " + name + "."


def type_name(code, language):
    names = {
        "en": {"i": "Integer", "s": "String", "d": "Double", "b": "Byte", "w": "Word", "l": "Long", "q": "Quad", "f": "Float", "void": "None"},
        "de": {"i": "Integer", "s": "Zeichenfolge", "d": "Double", "b": "Byte", "w": "Word", "l": "Long", "q": "Quad", "f": "Float", "void": "Keiner"},
    }
    return names[language].get(code, code)


def page_shell(language, relative_root, title, content, active, page_path, local_navigation=""):
    copy = CONTENT["pages"][language]
    nav = copy["nav"]
    cross = "../../en/" if language == "de" else "../../de/"
    if page_path == "home":
        cross = "../en/" if language == "de" else "../de/"
        other_page = cross + "index.html"
        css_path = "../assets/style.css"
        js_path = "../assets/documentation.js"
        search_path = "../assets/search-index.js"
    elif page_path == "commands":
        other_page = cross + "commands/index.html"
        css_path = "../../assets/style.css"
        js_path = "../../assets/documentation.js"
        search_path = "../../assets/search-index.js"
    elif page_path.startswith("command:"):
        other_page = cross + "commands/" + page_path.split(":", 1)[1] + ".html"
        css_path = "../../assets/style.css"
        js_path = "../../assets/documentation.js"
        search_path = "../../assets/search-index.js"
    elif page_path == "chapters":
        other_page = cross + "chapters/index.html"
        css_path = "../../assets/style.css"
        js_path = "../../assets/documentation.js"
        search_path = "../../assets/search-index.js"
    elif page_path == "license":
        other_page = cross + "license/index.html"
        css_path = "../../assets/style.css"
        js_path = "../../assets/documentation.js"
        search_path = "../../assets/search-index.js"
    elif page_path.startswith("chapter:"):
        other_page = cross + "chapters/" + page_path.split(":", 1)[1] + ".html"
        css_path = "../../assets/style.css"
        js_path = "../../assets/documentation.js"
        search_path = "../../assets/search-index.js"
    else:
        other_page = cross + "examples/index.html"
        css_path = "../../assets/style.css"
        js_path = "../../assets/documentation.js"
        search_path = "../../assets/search-index.js"
    nav_html = (
        f'<a class="{"active" if active == "home" else ""}" href="{relative_root}index.html">{escape(nav["home"])}</a>'
        f'<a class="{"active" if active == "commands" else ""}" href="{relative_root}commands/index.html">{escape(nav["commands"])}</a>'
        f'<a class="{"active" if active == "chapters" else ""}" href="{relative_root}chapters/index.html">{escape(nav["chapters"])}</a>'
        f'<a class="{"active" if active == "examples" else ""}" href="{relative_root}examples/index.html">{escape(nav["examples"])}</a>'
        f'<a class="{"active" if active == "license" else ""}" href="{relative_root}license/index.html">{escape(nav["license"])}</a>'
    )
    search_script = f'<script defer src="{search_path}"></script>' if search_path else ""
    return f"""<!doctype html>
<html lang="{language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="{escape(copy["tagline"])}">
  <title>{escape(title)} — WebUI 1.0.0</title>
  <link rel="stylesheet" href="{css_path}">
  {search_script}
  <script defer src="{js_path}"></script>
</head>
<body data-language-root="{relative_root}">
  <a class="skip-link" href="#main">{"Skip to content" if language == "en" else "Zum Inhalt springen"}</a>
  <header class="topbar">
    <a class="brand" href="{relative_root}index.html"><span class="brand-mark">W</span><span>WebUI <small>1.0.0</small></span></a>
    <nav class="topnav" aria-label="{"Main navigation" if language == "en" else "Hauptnavigation"}">{nav_html}</nav>
    <div class="top-actions">
      <a class="language-link" href="{other_page}" lang="{"en" if language == "de" else "de"}">{escape(nav["language"])}</a>
      <button class="icon-button" type="button" data-theme-toggle aria-label="{escape(nav["theme"])}" title="{escape(nav["theme"])}">◐</button>
      <button class="icon-button menu-toggle" type="button" data-menu-toggle aria-label="{"Open navigation" if language == "en" else "Navigation öffnen"}">☰</button>
    </div>
  </header>
  <div class="site-layout">
    <aside class="sidebar">
      <p class="sidebar-label">{escape(nav["contents"])}</p>
      {nav_html}
      <hr>
      {local_navigation}
      <a href="{relative_root}chapters/index.html">{escape(nav["chapters"])}</a>
      <a href="{relative_root}commands/index.html#all-commands">{escape(copy["allCommands"])}</a>
      <a href="{relative_root}commands/index.html#all-constants">{escape(copy["allConstants"])}</a>
      <div class="sidebar-search">
        <label for="api-search">{escape(nav["search"])}</label>
        <input id="api-search" type="search" placeholder="{escape(nav["searchPlaceholder"])}" autocomplete="off" aria-controls="api-search-results">
        <ul id="api-search-results" class="search-results" role="list" hidden></ul>
        <p class="search-empty" data-search-empty hidden>{escape(copy["searchEmpty"])}</p>
      </div>
      <p class="sidebar-version">SpiderBasic 4.00<br>WebUI 0.3.29 API baseline</p>
    </aside>
    <main id="main" class="main-content">
      {content}
      <footer class="footer"><p>{escape(copy["footnote"])}</p><p>WebUI 1.0.0 · SpiderBasic 4.00</p></footer>
    </main>
  </div>
</body>
</html>
"""


def local_command_navigation(language, group, procedures, current=""):
    entries = [
        item for item in procedures
        if not item["testOnly"] and item["group"] == group
    ]
    title = group_title(group, language)
    link_parts = []
    for item in sorted(entries, key=lambda item: item["name"].lower()):
        selected = item["name"] == current
        active = " active" if selected else ""
        current_page = ' aria-current="page"' if selected else ""
        link_parts.append(
            f'<a class="sidebar-command{active}" href="../commands/{slug(item["name"])}.html"{current_page}>'
            f'{escape(item["name"])}()</a>'
        )
    links = "".join(link_parts)
    return (
        f'<p class="sidebar-label">{escape(title)}</p>'
        f'<a href="../chapters/{slug(group)}.html">{escape(CONTENT["pages"][language]["chapterOverview"])}</a>'
        f'<div class="sidebar-command-list">{links}</div><hr>'
    )


def render_code(code, language, title=""):
    label = f'<div class="code-heading"><span>{escape(title)}</span>' if title else '<div class="code-heading"><span></span>'
    label += f'<button type="button" class="copy-button" data-copy>{escape(CONTENT["pages"][language]["copy"])}</button></div>'
    return f'<div class="code-wrap">{label}<pre><code class="language-purebasic">{escape(code)}</code></pre></div>'


def render_executable_example(code, after_start="", constants=()):
    indented = "\n".join("  " + line if line else "" for line in code.splitlines())
    enum_constants = "".join(f"  {constant}\n" for constant in constants)
    post_start = f"\n{after_start}" if after_start else ""
    return (
        'XIncludeFile "WebUI.sbi"\n\n'
        'Enumeration\n'
        '  #ExamplePage\n'
        f'{enum_constants}'
        'EndEnumeration\n\n'
        'If WebUI::OpenPage(#ExamplePage, "WebUI Component Example")\n'
        f'{indented}\n'
        '  WebUI::ClosePage()\n'
        f'  WebUI::Start(#ExamplePage){post_start}\n'
        'EndIf'
    )


def render_home(language):
    page = CONTENT["pages"][language]
    toc = "".join(
        f'<a href="#{escape(chapter["id"])}">{escape(chapter["title"])}</a>'
        for chapter in page["chapters"]
    )
    chapters = []
    for chapter in page["chapters"]:
        body = "".join(f"<p>{escape(paragraph)}</p>" for paragraph in chapter.get("body", []))
        if "code" in chapter:
            body += render_code(chapter["code"], language, chapter.get("codeTitle", ""))
        if "attributes" in chapter:
            body += render_attribute_tables(language)
        if chapter["id"] == "flags-and-events":
            body += render_flag_usage(language)
        chapters.append(
            f'<section class="content-section" id="{escape(chapter["id"])}">'
            f'<h2>{escape(chapter["title"])}</h2>{body}</section>'
        )
    intro = "".join(f"<p>{escape(paragraph)}</p>" for paragraph in page["intro"])
    preview = f"""<section class="preview-section">
      <div><p class="eyebrow">{escape(page["previewLabel"])}</p><h2>{escape(page["previewTitle"])}</h2><p>{escape(page["previewText"])}</p></div>
      <div class="preview-card"><div class="preview-card-head"><span class="preview-dot"></span><strong>WebUI</strong><span class="preview-menu">•••</span></div>
        <p class="preview-caption">{"Display name" if language == "en" else "Anzeigename"}</p><div class="preview-input">{"Ada Lovelace" if language == "en" else "Ada Lovelace"}</div>
        <div class="preview-switch-row"><span>{"Notifications" if language == "en" else "Benachrichtigungen"}</span><span class="preview-switch"><i></i></span></div>
        <button class="preview-button" type="button">{"Save changes" if language == "en" else "Änderungen speichern"}</button>
      </div>
    </section>"""
    content = f"""<section class="hero">
      <p class="eyebrow">{"DEVELOPER DOCUMENTATION" if language == "en" else "ENTWICKLERDOKUMENTATION"}</p>
      <h1>{escape(page["title"])}</h1><p class="hero-lead">{escape(page["tagline"])}</p>
      <div class="hero-actions"><a class="button primary" href="commands/index.html">{escape(page["commandsTitle"])}</a><a class="button secondary" href="examples/index.html">{escape(page["examplesTitle"])}</a></div>
    </section>
    <section class="content-section intro-copy"><h2>{"About this reference" if language == "en" else "Über diese Referenz"}</h2>{intro}</section>
    {preview}
    <nav class="chapter-toc" aria-label="{escape(page["nav"]["contents"])}"><h2>{escape(page["nav"]["contents"])}</h2>{toc}</nav>
    {"".join(chapters)}"""
    return page_shell(language, "", page["title"], content, "home", "home")


def render_attribute_tables(language):
    page = CONTENT["pages"][language]
    labels = {
        "en": {"scope": "Scope", "read": "Read", "write": "Write", "values": "Accepted values"},
        "de": {"scope": "Bereich", "read": "Lesen", "write": "Schreiben", "values": "Zulässige Werte"},
    }[language]
    grouped = {}
    for attribute in DETAILS["functionalAttributes"]:
        grouped.setdefault(attribute["component"], []).append(attribute)
    output = []
    for component, attributes in grouped.items():
        rows = []
        component_label = (
            DETAILS.get("componentTranslations", {}).get(language, {}).get(component, component)
            if language == "de" else component
        )
        for attribute in attributes:
            scope = "Gadget" if attribute["scope"] == "gadget" else ("Element" if language == "de" else "Item")
            type_label = attribute["type"].capitalize()
            read = "Yes" if attribute["read"] else "—"
            write = "Yes" if attribute["write"] else "—"
            values = attribute["values"]
            command_prefix = "GetAttribute" if attribute["scope"] == "gadget" else "GetItemAttribute"
            setter_prefix = "SetAttribute" if attribute["scope"] == "gadget" else "SetItemAttribute"
            type_suffix = {"double": "Double", "text": "Text"}.get(attribute["type"], "")
            if language == "de":
                values = DETAILS.get("valueTranslations", {}).get(values, values)
                read = "Ja" if attribute["read"] else "—"
                write = "Ja" if attribute["write"] else "—"
                if attribute["scope"] == "gadget":
                    scope = "Gadget"
                type_label = {"integer": "Integer", "double": "Double", "text": "Text"}.get(attribute["type"], attribute["type"])
            if attribute["read"]:
                command = command_prefix + type_suffix
                read = f'<a href="commands/{escape(slug(command))}.html">{escape(command)}</a>'
            if attribute["write"]:
                command = setter_prefix + type_suffix
                write = f'<a href="commands/{escape(slug(command))}.html">{escape(command)}</a>'
            rows.append(
                f'<tr><td><code>{escape(attribute["name"])}</code></td><td>{escape(scope)} · {escape(component_label)}</td>'
                f'<td>{escape(type_label)}</td><td>{read}</td><td>{write}</td>'
                f'<td>{escape(ATTRIBUTE_DEFAULTS[(component, attribute["name"])][language])}</td>'
                f'<td>{escape(attribute[language])}<br><span class="muted">{escape(values)}</span></td></tr>'
            )
        table = (
            f'<table><thead><tr><th>{escape("Attribute" if language == "en" else "Attribut")}</th>'
            f'<th>{escape(labels["scope"])}</th><th>{escape(page["type"])}</th>'
            f'<th>{escape(labels["read"])}</th><th>{escape(labels["write"])}</th>'
            f'<th>{"Default" if language == "en" else "Standard"}</th>'
            f'<th>{escape(page["meaning"])} · {escape(labels["values"])}</th></tr></thead>'
            f'<tbody>{"".join(rows)}</tbody></table>'
        )
        output.append(f'<h3>{escape(component_label)}</h3>{table}')
    return "".join(output)


def render_flag_usage(language):
    rows = []
    for item in DETAILS["flagUsage"]:
        flags = ", ".join(
            f'<a href="commands/index.html#const-{escape(slug(flag.lstrip("#")))}"><code>{escape(flag)}</code></a>'
            for flag in item["flags"]
        )
        component = (
            DETAILS.get("componentTranslations", {}).get(language, {}).get(item["component"], item["component"])
            if language == "de" else item["component"]
        )
        rows.append(
            f'<tr><th>{escape(component)}</th><td>{flags}</td><td>{escape(item[language])}</td></tr>'
        )
    heading = "Supported flag groups" if language == "en" else "Unterstützte Flag-Gruppen"
    return (
        f'<h3>{escape(heading)}</h3><table><thead><tr>'
        f'<th>{escape("Component" if language == "en" else "Komponente")}</th>'
        f'<th>Flags</th><th>{escape("Notes" if language == "en" else "Hinweise")}</th>'
        f'</tr></thead><tbody>{"".join(rows)}</tbody></table>'
    )


def group_title(group, language):
    return CONTENT["groups"].get(language, {}).get(group, group)


ATTRIBUTE_COMMANDS = {
    "SetAttribute": ("gadget", "integer", "write"),
    "GetAttribute": ("gadget", "integer", "read"),
    "SetAttributeText": ("gadget", "text", "write"),
    "GetAttributeText": ("gadget", "text", "read"),
    "SetAttributeDouble": ("gadget", "double", "write"),
    "GetAttributeDouble": ("gadget", "double", "read"),
    "SetItemAttribute": ("item", "integer", "write"),
    "GetItemAttribute": ("item", "integer", "read"),
    "SetItemAttributeDouble": ("item", "double", "write"),
    "GetItemAttributeDouble": ("item", "double", "read"),
}


def attribute_command_notes(name, language):
    scope, value_type, access = ATTRIBUTE_COMMANDS[name]
    relevant = [
        item for item in DETAILS["functionalAttributes"]
        if item["scope"] == scope and item["type"] == value_type and item[access]
    ]
    components = ", ".join(dict.fromkeys(item["component"] for item in relevant))
    if language == "de":
        gadget_note = f"ID einer vorhandenen Komponente aus der folgenden Tabelle: {components}."
        attribute_note = "Attributname aus der folgenden Tabelle; Groß-/Kleinschreibung und äußere Leerzeichen werden ignoriert."
        item_note = "Nullbasierter logischer Index eines vorhandenen Eintrags; 0 ist gültig."
        value_note = "Wert entsprechend Typ, Wertebereich und Voraussetzungen des Attributs in der folgenden Tabelle."
        text_note = "Neuer Text entsprechend dem Attribut in der folgenden Tabelle; eine leere Zeichenfolge ist zulässig."
    else:
        gadget_note = f"ID of an existing component in the table below: {components}."
        attribute_note = "Attribute name from the table below; case and surrounding whitespace are ignored."
        item_note = "Zero-based logical index of an existing item; 0 is valid."
        value_note = "Value matching the attribute's type, range and prerequisites in the table below."
        text_note = "New text for the attribute in the table below; an empty string is valid."
    return {"Gadget": gadget_note, "Attribute": attribute_note, "Item": item_note, "Value": value_note, "Text": text_note}


def render_parameter_table(entry, language):
    labels = CONTENT["pages"][language]
    parameters = entry["parameters"]
    if not parameters:
        return f'<p class="muted">{"No parameters." if language == "en" else "Keine Parameter."}</p>'
    rows = []
    specific = COMMAND_DETAILS["commands"].get(entry["name"], {}).get("parameters", {})
    attribute_notes = attribute_command_notes(entry["name"], language) if entry["name"] in ATTRIBUTE_COMMANDS else {}
    for parameter in parameters:
        type_text = type_name(parameter["type"], language)
        name = parameter["name"]
        if name in specific:
            note = specific[name][language]
        elif name in attribute_notes:
            note = attribute_notes[name]
        elif name in ("Text", "Title") and entry["name"] in COMMAND_DETAILS["textParameters"]:
            note = COMMAND_DETAILS["textParameters"][entry["name"]][language]
        elif name == "Gadget" and entry["name"] in COMMAND_DETAILS["elementCreators"] + COMMAND_DETAILS["statusCreators"]:
            if entry["name"] in ("Chart", "Timetable"):
                note = ("New unused positive gadget ID, or #PB_Any for automatic allocation. ID 0 does not finish initialization in the current implementation."
                        if language == "en" else
                        "Neue unbenutzte positive Gadget-ID oder #PB_Any für automatische Vergabe. ID 0 schließt die Initialisierung in der aktuellen Implementierung nicht ab.")
            else:
                note = ("New unused nonnegative gadget ID, including 0, or #PB_Any for automatic allocation."
                        if language == "en" else
                        "Neue unbenutzte nichtnegative Gadget-ID einschließlich 0 oder #PB_Any für automatische Vergabe.")
        elif name == "Flags" and entry["name"] in COMMAND_DETAILS["flags"]:
            note = "Die unten aufgeführten Flags." if language == "de" else "The flags listed below."
        else:
            note = CONTENT["parameterNotes"][language].get(
                name,
                "Parameter gemäß Bedeutung und Regeln der Prozedur." if language == "de"
                else "Parameter as defined by the procedure."
            )
        rows.append(
            f'<tr><td><code>{escape(parameter["source"].split("=")[0].strip())}</code></td>'
            f'<td>{escape(type_text)}</td><td><code>{escape(parameter["default"])}</code></td>'
            f'<td>{escape(note)}</td></tr>'
        )
    return (
        f'<table><thead><tr><th>{escape(labels["parameter"])}</th><th>{escape(labels["type"])}</th>'
        f'<th>{escape(labels["default"])}</th><th>{escape(labels["meaning"])}</th></tr></thead>'
        f'<tbody>{"".join(rows)}</tbody></table>'
    )


def render_command_attributes(name, language):
    scope, value_type, access = ATTRIBUTE_COMMANDS[name]
    rows = []
    for attribute in DETAILS["functionalAttributes"]:
        if attribute["scope"] != scope or attribute["type"] != value_type or not attribute[access]:
            continue
        component = DETAILS.get("componentTranslations", {}).get(language, {}).get(attribute["component"], attribute["component"])
        values = attribute["values"]
        if language == "de":
            values = DETAILS.get("valueTranslations", {}).get(values, values)
        read = "✓" if attribute["read"] else "—"
        write = "✓" if attribute["write"] else "—"
        attribute_anchor = (
            f'attribute-{"item" if scope == "item" else "gadget"}-'
            f'{slug(attribute["component"])}-{slug(attribute["name"])}'
        )
        rows.append(
            f'<tr id="{escape(attribute_anchor)}"><td>{escape(component)}</td><td><code>{escape(attribute["name"])}</code></td>'
            f'<td>{escape(type_name({"integer": "i", "text": "s", "double": "d"}[value_type], language))}</td>'
            f'<td>{read}</td><td>{write}</td>'
            f'<td>{escape(ATTRIBUTE_DEFAULTS[(attribute["component"], attribute["name"])][language])}</td>'
            f'<td>{escape(attribute[language])} '
            f'<span class="muted">{escape(values)}</span></td></tr>'
        )
    heading = "Supported item attributes" if scope == "item" else "Supported attributes"
    if language == "de":
        heading = "Unterstützte Eintragsattribute" if scope == "item" else "Unterstützte Attribute"
    return (
        f'<h3>{escape(heading)}</h3><p><a href="../index.html#functional-attributes">'
        f'{"Complete attribute overview" if language == "en" else "Vollständige Attributübersicht"}</a></p>'
        f'<table><thead><tr><th>{"Component" if language == "en" else "Komponente"}</th>'
        f'<th>{"Attribute" if language == "en" else "Attribut"}</th>'
        f'<th>{"Type" if language == "en" else "Typ"}</th>'
        f'<th>{"Read" if language == "en" else "Lesen"}</th><th>{"Write" if language == "en" else "Schreiben"}</th>'
        f'<th>{"Default" if language == "en" else "Standard"}</th>'
        f'<th>{"Meaning and values" if language == "en" else "Bedeutung und Werte"}</th></tr></thead>'
        f'<tbody>{"".join(rows)}</tbody></table>'
    )


def render_command_flags(name, language, constants):
    data = COMMAND_DETAILS["flags"][name]
    rows = []
    for flag in data["names"]:
        constant = constants[flag]
        if language == "en":
            description = COMMAND_DETAILS["nativeFlagDescriptions"].get(flag, constant["description"])
        else:
            description = COMMAND_DETAILS["flagDescriptions"].get(flag, constant["descriptionDe"])
        if name == "AddItem":
            context = ("Calendar event" if language == "en" else "Kalendereintrag") if flag == "#AllDay" else ("Native list item" if language == "en" else "Nativer Listeneintrag")
            description = context + ": " + description
        origin = "Native" if "#PB_" in constant["value"] else "WebUI"
        rows.append(
            f'<tr><td><a href="index.html#const-{escape(slug(flag.lstrip("#")))}"><code>{escape(flag)}</code></a></td>'
            f'<td>{escape(origin)}</td><td>{escape(description)}</td></tr>'
        )
    heading = "Supported flags" if language == "en" else "Unterstützte Flags"
    table = ""
    if rows:
        table = (
            f'<table><thead><tr><th>Flag</th><th>{"Origin" if language == "en" else "Herkunft"}</th>'
            f'<th>{"Effect" if language == "en" else "Wirkung"}</th></tr></thead><tbody>{"".join(rows)}</tbody></table>'
        )
    return f'<h3>{escape(heading)}</h3><p>{escape(data[language])}</p>{table}'


def attribute_return_note(name, language):
    _, value_type, access = ATTRIBUTE_COMMANDS[name]
    if access == "write":
        return ("1 on success; 0 for an invalid target, unsupported attribute or invalid value. Invalid values do not change the stored value."
                if language == "en" else
                "1 bei Erfolg; 0 bei ungültigem Ziel, nicht unterstütztem Attribut oder ungültigem Wert. Ungültige Werte ändern den gespeicherten Wert nicht.")
    if value_type == "double":
        return ("The finite value, including 0 or a negative value; NaN for unset, unsupported or invalid results. Check with IsNaN()."
                if language == "en" else
                "Der endliche Wert einschließlich 0 oder negativer Werte; NaN bei nicht gesetztem, nicht unterstütztem oder ungültigem Ergebnis. Mit IsNaN() prüfen.")
    if value_type == "text":
        return ("The text; an empty string can be a valid value or indicate an invalid target or attribute."
                if language == "en" else
                "Der Text; eine leere Zeichenfolge kann ein gültiger Wert sein oder ein ungültiges Ziel bzw. Attribut anzeigen.")
    return ("The attribute value; 0 can be valid. #Error (-2) indicates an invalid target or unsupported attribute; #None (-1) is a valid sentinel where listed."
            if language == "en" else
            "Der Attributwert; 0 kann gültig sein. #Error (-2) zeigt ein ungültiges Ziel oder nicht unterstütztes Attribut an; #None (-1) ist dort, wo aufgeführt, ein gültiger Sonderwert.")


def render_state_compatibility(name, language):
    operation = "read" if name == "GetState" else "write"
    rows = []
    for item in COMMAND_DETAILS["stateCompatibility"]:
        if item[operation] is not None:
            default = COMMAND_DETAILS["stateDefaults"][item["component"]][language]
            rows.append(f'<tr><td>{escape(item["component"])}</td><td>{escape(item[operation][language])}</td><td>{escape(default)}</td></tr>')
    heading = "Supported components" if language == "en" else "Unterstützte Komponenten"
    event_note = ("SetState() does not explicitly post an event. Native controls delegate to MobileUI; their event behavior depends on the native control. User interactions can produce mobile events."
                  if language == "en" else
                  "SetState() sendet selbst kein Ereignis. Native Steuerelemente delegieren an MobileUI; deren Ereignisverhalten hängt vom nativen Steuerelement ab. Benutzerinteraktionen können Mobile-Ereignisse auslösen.")
    return (f'<h3>{heading}</h3><p>{escape(event_note)}</p><table><thead><tr>'
            f'<th>{"Component" if language == "en" else "Komponente"}</th>'
            f'<th>{"State" if language == "en" else "Zustand"}</th>'
            f'<th>{"Initial state" if language == "en" else "Anfangszustand"}</th></tr></thead>'
            f'<tbody>{"".join(rows)}</tbody></table>')


def render_item_text_compatibility(language):
    rows = "".join(
        f'<tr><td>{escape(item["component"])}</td><td>{escape(item[language])}</td></tr>'
        for item in COMMAND_DETAILS["itemTextCompatibility"]
    )
    return (f'<h3>{"Supported components" if language == "en" else "Unterstützte Komponenten"}</h3>'
            f'<table><thead><tr><th>{"Component" if language == "en" else "Komponente"}</th>'
            f'<th>{"Indices" if language == "en" else "Indizes"}</th></tr></thead><tbody>{rows}</tbody></table>')


def render_color_compatibility(language):
    rows = []
    for item in COMMAND_DETAILS["colorCompatibility"]:
        roles = ", ".join(
            f'<a href="index.html#const-{escape(slug(role.lstrip("#")))}"><code>{escape(role)}</code></a>'
            for role in item["roles"]
        )
        rows.append(f'<tr><td>{escape(item["component"])}</td><td>{roles}</td></tr>')
    return (f'<h3>{"Supported components" if language == "en" else "Unterstützte Komponenten"}</h3>'
            f'<table><thead><tr><th>{"Component" if language == "en" else "Komponente"}</th>'
            f'<th>{"Color roles" if language == "en" else "Farbrollen"}</th></tr></thead><tbody>{"".join(rows)}</tbody></table>')


def render_item_compatibility(language):
    rows = []
    for item in COMMAND_DETAILS["itemCompatibility"]:
        access = "".join(f'<td>{"✓" if item[name] else "—"}</td>' for name in ("add", "remove", "clear", "count"))
        rows.append(f'<tr><td>{escape(item["component"])}</td>{access}<td>{escape(item[language])}</td></tr>')
    return (f'<h3>{"Supported components" if language == "en" else "Unterstützte Komponenten"}</h3>'
            f'<table><thead><tr><th>{"Component" if language == "en" else "Komponente"}</th>'
            f'<th>AddItem</th><th>RemoveItem</th><th>ClearItems</th><th>CountItems</th>'
            f'<th>{"Notes" if language == "en" else "Hinweise"}</th></tr></thead><tbody>{"".join(rows)}</tbody></table>')


def render_theme_color_values(language):
    rows = []
    for group, label in [
        ("Theme and Element Color Roles", "ColorType"),
        ("Element Types for Theme Customization", "ElementType"),
    ]:
        constants = [item["name"] for item in CONSTANT_LOOKUP.values() if item["group"] == group]
        if label == "ElementType":
            constants.insert(0, "#All")
        links = ", ".join(
            f'<a href="index.html#const-{escape(slug(name.lstrip("#")))}"><code>{escape(name)}</code></a>'
            for name in constants
        )
        rows.append(f'<tr><td><code>{label}</code></td><td>{links}</td></tr>')
    return (f'<h3>{"Valid values" if language == "en" else "Gültige Werte"}</h3>'
            f'<table><thead><tr><th>Parameter</th><th>{"Constants" if language == "en" else "Konstanten"}</th>'
            f'</tr></thead><tbody>{"".join(rows)}</tbody></table>')


def entry_search_text(entry, language, kind):
    name = entry["name"]
    search_text = " ".join([
        name, entry.get("group", ""), entry.get("description", ""), entry.get("descriptionDe", ""),
        entry.get("declaration", ""), entry.get("value", ""),
        " ".join(parameter["source"] for parameter in entry.get("parameters", [])),
    ])
    if kind == "procedure" and name in COMMAND_DETAILS["flags"]:
        search_text += " " + " ".join(COMMAND_DETAILS["flags"][name]["names"])
    if kind == "procedure":
        details = COMMAND_DETAILS["commands"].get(name, {})
        for translations in details.get("parameters", {}).values():
            search_text += " " + translations[language]
        if "return" in details:
            search_text += " " + details["return"][language]
        if name in COMMAND_DETAILS["textParameters"]:
            search_text += " " + COMMAND_DETAILS["textParameters"][name][language]
    if kind == "procedure" and name in ATTRIBUTE_COMMANDS:
        scope, value_type, access = ATTRIBUTE_COMMANDS[name]
        search_text += " " + " ".join(
            item["name"] + " " + item["component"]
            for item in DETAILS["functionalAttributes"]
            if item["scope"] == scope and item["type"] == value_type and item[access]
        )
    if kind == "procedure" and name in ("GetState", "SetState"):
        search_text += " " + " ".join(item["component"] for item in COMMAND_DETAILS["stateCompatibility"])
    if kind == "procedure" and name in ("GetItemText", "SetItemText"):
        search_text += " " + " ".join(item["component"] for item in COMMAND_DETAILS["itemTextCompatibility"])
    if kind == "procedure" and name in ("AddItem", "RemoveItem", "ClearItems", "CountItems"):
        search_text += " " + " ".join(item["component"] for item in COMMAND_DETAILS["itemCompatibility"])
    if kind == "procedure" and name in ("SetColor", "ResetColor"):
        search_text += " " + " ".join(
            item["component"] + " " + " ".join(item["roles"])
            for item in COMMAND_DETAILS["colorCompatibility"]
        )
    if kind == "procedure" and name in ("GetThemeColor", "SetThemeColor"):
        search_text += " " + " ".join(
            item["name"] for item in CONSTANT_LOOKUP.values()
            if item["group"] in ("Theme and Element Color Roles", "Element Types for Theme Customization")
        )
    return search_text.lower()


def render_api_entry(entry, language, kind, standalone=False):
    if kind == "procedure" and standalone:
        raise ValueError("Public command pages must use render_command_page()")
    page = CONTENT["pages"][language]
    name = entry["name"]
    anchor = ("cmd-" if kind == "procedure" else "const-") + slug(name.lstrip("#"))
    description = entry["description"] if language == "en" else entry["descriptionDe"]
    search_text = entry_search_text(entry, language, kind)
    summary_symbol = "WebUI::" + name + ("()" if kind == "procedure" else "")
    summary_symbol = escape(summary_symbol).replace("::", "::<wbr>").replace("_", "_<wbr>")
    title = f'<summary><code>{summary_symbol}</code><span>{escape(description)}</span></summary>'
    parts = [title, '<div class="entry-body">']
    if kind == "procedure":
        signature = "WebUI::" + name + "(" + ", ".join(parameter["source"] for parameter in entry["parameters"]) + ")"
        parts.append(f'<h3>{escape(page["signature"])}</h3>{render_code(signature, language)}')
        parts.append(f'<h3>{escape(page["parameters"])}</h3>{render_parameter_table(entry, language)}')
        if name in ATTRIBUTE_COMMANDS:
            parts.append(render_command_attributes(name, language))
        if name in ("GetState", "SetState"):
            parts.append(render_state_compatibility(name, language))
        if name in ("GetItemText", "SetItemText"):
            parts.append(render_item_text_compatibility(language))
        if name in ("AddItem", "RemoveItem", "ClearItems", "CountItems"):
            parts.append(render_item_compatibility(language))
        if name in ("SetColor", "ResetColor"):
            parts.append(render_color_compatibility(language))
        if name in ("GetThemeColor", "SetThemeColor"):
            parts.append(render_theme_color_values(language))
        if name in COMMAND_DETAILS["flags"]:
            parts.append(render_command_flags(name, language, CONSTANT_LOOKUP))
        result_type = type_name(entry["returnType"], language)
        result_note = CONTENT["returnLabels"][language].get(entry["returnType"], "")
        if name in ATTRIBUTE_COMMANDS:
            result_note = attribute_return_note(name, language)
        if name in COMMAND_DETAILS["elementCreators"]:
            result_note = ("The gadget ID, including for an explicit ID; 0 on failure. A successful explicit ID 0 cannot be distinguished from failure by the return value alone."
                           if language == "en" else
                           "Die Gadget-ID, auch bei expliziter ID; bei Fehler 0. Eine erfolgreiche explizite ID 0 ist anhand des Rückgabewerts allein nicht von einem Fehler zu unterscheiden.")
        if name in COMMAND_DETAILS["statusCreators"]:
            result_note = ("The allocated gadget ID for #PB_Any; 1 for an explicit ID; 0 on failure."
                           if language == "en" else
                           "Die vergebene Gadget-ID bei #PB_Any; 1 bei expliziter ID; 0 bei Fehler.")
        if "return" in COMMAND_DETAILS["commands"].get(name, {}):
            result_note = COMMAND_DETAILS["commands"][name]["return"][language]
        parts.append(
            f'<h3>{escape(page["return"])}</h3><p><code>{escape(result_type)}</code> — {escape(result_note)}</p>'
        )
        if entry.get("testOnly"):
            parts.append(
                f'<p class="notice warning">{"Available only in test builds." if language == "en" else "Nur in Test-Builds verfügbar."}</p>'
            )
    elif kind == "constant":
        parts.append(
            f'<h3>{escape(page["value"])}</h3><p><code>{escape(name + " = " + entry["value"])}</code></p>'
        )
        if entry.get("numericValue") is not None:
            parts.append(
                f'<p class="muted">{"Resolved integer value" if language == "en" else "Aufgelöster Integerwert"}: '
                f'<code>{entry["numericValue"]}</code></p>'
            )
        if entry.get("testOnly"):
            parts.append(
                f'<p class="notice warning">{"Available only in test builds." if language == "en" else "Nur in Test-Builds verfügbar."}</p>'
            )
    else:
        parts.append(
            f'<p class="notice warning">{"Internal implementation helper; not for direct calls." if language == "en" else "Interner Implementierungshelfer; nicht direkt aufrufen."}</p>'
        )
    parts.append(
        f'<p><strong>{escape(page["group"])}:</strong> {escape(group_title(entry.get("group", ""), language))}</p>'
    )
    parts.append("</div>")
    return (
        f'<details class="api-entry" id="{escape(anchor)}" data-kind="{kind}" '
        f'data-search="{escape(search_text.lower())}">{"".join(parts)}</details>'
    )


def render_command_page(entry, language, procedures, constants):
    page = CONTENT["pages"][language]
    name = entry["name"]
    group = entry["group"]
    group_slug = slug(group)
    description = entry["description"] if language == "en" else entry["descriptionDe"]
    sections = []

    def add_section(section_id, title, body):
        sections.append(
            (section_id, title,
             f'<section class="command-section" id="{section_id}"><h2>{escape(title)}</h2>{body}</section>')
        )

    signature = "WebUI::" + name + "(" + ", ".join(parameter["source"] for parameter in entry["parameters"]) + ")"
    add_section("signature", page["signature"], render_code(signature, language))

    if entry["parameters"]:
        add_section("parameters", page["parameters"], render_parameter_table(entry, language))

    compatibility = []
    if name in ("GetState", "SetState"):
        compatibility.append(render_state_compatibility(name, language))
    if name in ("GetItemText", "SetItemText"):
        compatibility.append(render_item_text_compatibility(language))
    if name in ("AddItem", "RemoveItem", "ClearItems", "CountItems"):
        compatibility.append(render_item_compatibility(language))
    if name in ("SetColor", "ResetColor"):
        compatibility.append(render_color_compatibility(language))
    if name in ("GetThemeColor", "SetThemeColor"):
        compatibility.append(render_theme_color_values(language))
    if compatibility:
        add_section(
            "compatibility",
            "Supported components and values" if language == "en" else "Unterstützte Komponenten und Werte",
            "".join(compatibility),
        )

    if name in COMMAND_DETAILS["flags"]:
        add_section(
            "flags",
            "Flags" if language == "en" else "Flags",
            render_command_flags(name, language, constants),
        )
    if name in ATTRIBUTE_COMMANDS:
        add_section(
            "attributes",
            "Supported attributes" if language == "en" else "Unterstützte Attribute",
            render_command_attributes(name, language),
        )

    result_type = type_name(entry["returnType"], language)
    result_note = CONTENT["returnLabels"][language].get(entry["returnType"], "")
    if name in ATTRIBUTE_COMMANDS:
        result_note = attribute_return_note(name, language)
    if name in COMMAND_DETAILS["elementCreators"]:
        result_note = (
            "The gadget ID, including for an explicit ID; 0 on failure. A successful explicit ID 0 cannot be distinguished from failure by the return value alone."
            if language == "en" else
            "Die Gadget-ID, auch bei expliziter ID; bei Fehler 0. Eine erfolgreiche explizite ID 0 ist anhand des Rückgabewerts allein nicht von einem Fehler zu unterscheiden."
        )
    if name in COMMAND_DETAILS["statusCreators"]:
        result_note = (
            "The allocated gadget ID for #PB_Any; 1 for an explicit ID; 0 on failure."
            if language == "en" else
            "Die vergebene Gadget-ID bei #PB_Any; 1 bei expliziter ID; 0 bei Fehler."
        )
    if "return" in COMMAND_DETAILS["commands"].get(name, {}):
        result_note = COMMAND_DETAILS["commands"][name]["return"][language]
    add_section("return", page["return"], f'<p><code>{escape(result_type)}</code> — {escape(result_note)}</p>')

    if name in EXAMPLES:
        context = EXAMPLES[name]["context"][language]
        prefixes = {
            "en": "Inside an open page, ",
            "de": "Innerhalb einer geöffneten Seite ",
        }
        prefix = prefixes[language]
        if context.startswith(prefix):
            context = context[len(prefix):]
            context = context[:1].upper() + context[1:]
        setup = (
            "Save this complete source beside WebUI.sbi and run it from the SpiderBasic IDE."
            if language == "en" else
            "Speichere diesen vollständigen Quelltext neben WebUI.sbi und führe ihn in der SpiderBasic-IDE aus."
        )
        example = (
            f'<p>{escape(context)}</p><p class="muted">{escape(setup)}</p>'
            f'{render_code(render_executable_example(EXAMPLES[name]["code"], EXAMPLES[name].get("afterStart", ""), EXAMPLES[name].get("constants", [])), language)}'
        )
        add_section("example", "Example" if language == "en" else "Beispiel", example)

    related = (
        f'<ul><li><a href="../chapters/{group_slug}.html">{escape(group_title(group, language))}</a></li>'
        f'<li><a href="../index.html#{escape(CHAPTERS[group]["guide"])}">'
        f'{"Related guide" if language == "en" else "Weiterführender Handbuchabschnitt"}</a></li>'
        f'<li><a href="index.html#all-commands">{escape(page["allCommands"])}</a></li></ul>'
    )
    add_section("related", "Related information" if language == "en" else "Weiterführende Informationen", related)

    toc = "".join(
        f'<li><a href="#{section_id}">{escape(title)}</a></li>'
        for section_id, title, _ in sections
    )
    group_commands = sorted(
        (item for item in procedures if not item["testOnly"] and item["group"] == group),
        key=lambda item: item["name"].lower(),
    )
    position = next(index for index, item in enumerate(group_commands) if item["name"] == name)
    previous = group_commands[position - 1] if position else None
    following = group_commands[position + 1] if position + 1 < len(group_commands) else None
    previous_label = "Previous command" if language == "en" else "Vorheriger Befehl"
    next_label = "Next command" if language == "en" else "Nächster Befehl"
    page_navigation = ""
    if previous or following:
        page_navigation = (
            '<nav class="page-navigation" aria-label="'
            + ("Command navigation" if language == "en" else "Befehlsnavigation") + '">'
            + (f'<a rel="prev" href="{slug(previous["name"])}.html">← {previous_label}: {escape(previous["name"])}()</a>'
               if previous else "<span></span>")
            + (f'<a rel="next" href="{slug(following["name"])}.html">{next_label}: {escape(following["name"])}() →</a>'
               if following else "<span></span>")
            + "</nav>"
        )
    breadcrumb = (
        f'<nav class="breadcrumbs" aria-label="{"Breadcrumb" if language == "en" else "Brotkrumennavigation"}">'
        f'<a href="../index.html">{escape(page["nav"]["home"])}</a><span aria-hidden="true">/</span>'
        f'<a href="../chapters/index.html">{escape(page["nav"]["chapters"])}</a><span aria-hidden="true">/</span>'
        f'<a href="../chapters/{group_slug}.html">{escape(group_title(group, language))}</a></nav>'
    )
    body = (
        f'{breadcrumb}<header class="page-heading"><p class="eyebrow">{escape(group_title(group, language))}</p>'
        f'<h1>WebUI::{escape(name)}()</h1><p>{escape(description)}</p></header>'
        f'<nav class="command-toc" aria-label="{"On this page" if language == "en" else "Auf dieser Seite"}">'
        f'<strong>{"On this page" if language == "en" else "Auf dieser Seite"}</strong><ol>{toc}</ol></nav>'
        + "".join(section for _, _, section in sections)
        + page_navigation
    )
    return page_shell(
        language, "../", "WebUI::" + name + "()", body, "chapters", "command:" + slug(name),
        local_command_navigation(language, group, procedures, name),
    )


def render_chapters_index(language, procedures):
    page = CONTENT["pages"][language]
    cards = []
    for group, details in CHAPTERS.items():
        count = sum(1 for item in procedures if not item["testOnly"] and item["group"] == group)
        cards.append(
            f'<article class="chapter-card"><h2><a href="{slug(group)}.html">{escape(group_title(group, language))}</a></h2>'
            f'<p>{escape(details[language])}</p><p class="muted">{count} '
            f'{"commands" if language == "en" else "Befehle"}</p></article>'
        )
    title = page["nav"]["chapters"]
    content = (
        f'<nav class="breadcrumbs" aria-label="{"Breadcrumb" if language == "en" else "Brotkrumennavigation"}">'
        f'<a href="../index.html">{escape(page["nav"]["home"])}</a><span aria-hidden="true">/</span>'
        f'<span aria-current="page">{escape(title)}</span></nav>'
        f'<header class="page-heading"><p class="eyebrow">{"TOPIC GUIDE" if language == "en" else "THEMENÜBERSICHT"}</p>'
        f'<h1>{escape(title)}</h1><p>{escape(page["chaptersIntro"])}</p></header>'
        f'<div class="chapter-grid">{"".join(cards)}</div>'
    )
    return page_shell(language, "../", title, content, "chapters", "chapters")


def render_chapter_page(language, group, procedures):
    page = CONTENT["pages"][language]
    details = CHAPTERS[group]
    entries = sorted(
        (item for item in procedures if not item["testOnly"] and item["group"] == group),
        key=lambda item: item["name"].lower(),
    )
    row_parts = []
    for item in entries:
        example_link = (
            f'<a href="../commands/{slug(item["name"])}.html#example">{escape(page["exampleLink"])}</a>'
            if item["name"] in EXAMPLES else "—"
        )
        description = item["description"] if language == "en" else item["descriptionDe"]
        row_parts.append(
            f'<tr><td><a href="../commands/{slug(item["name"])}.html"><code>WebUI::{escape(item["name"])}()</code></a></td>'
            f'<td>{escape(description)}</td><td>{example_link}</td></tr>'
        )
    rows = "".join(row_parts)
    table = (
        f'<div class="table-wrap"><table><thead><tr><th>{"Command" if language == "en" else "Befehl"}</th>'
        f'<th>{"Summary" if language == "en" else "Kurzbeschreibung"}</th>'
        f'<th>{"Example" if language == "en" else "Beispiel"}</th></tr></thead><tbody>{rows}</tbody></table></div>'
    )
    related = (
        f'<p><a href="../index.html#{escape(details["guide"])}">'
        f'{"Read the related guide" if language == "en" else "Zum passenden Handbuchabschnitt"}</a> · '
        f'<a href="../commands/index.html#group-{slug(group)}">'
        f'{"See the API catalog" if language == "en" else "Im API-Verzeichnis ansehen"}</a></p>'
    )
    title = group_title(group, language)
    content = (
        f'<nav class="breadcrumbs" aria-label="{"Breadcrumb" if language == "en" else "Brotkrumennavigation"}">'
        f'<a href="../index.html">{escape(page["nav"]["home"])}</a><span aria-hidden="true">/</span>'
        f'<a href="index.html">{escape(page["nav"]["chapters"])}</a><span aria-hidden="true">/</span>'
        f'<span aria-current="page">{escape(title)}</span></nav>'
        f'<header class="page-heading"><p class="eyebrow">{"COMMAND CHAPTER" if language == "en" else "BEFEHLSKAPITEL"}</p>'
        f'<h1>{escape(title)}</h1><p>{escape(details[language])}</p></header>'
        f'<section class="content-section" id="commands"><h2>{escape(page["chapterCommands"])}</h2>{table}</section>'
        f'<section class="content-section" id="further-information"><h2>{escape(page["furtherInfo"])}</h2>{related}</section>'
    )
    return page_shell(
        language, "../", title, content, "chapters", "chapter:" + slug(group),
        local_command_navigation(language, group, procedures),
    )


def render_alpha_index(entries, prefix, title, language):
    page = CONTENT["pages"][language]
    letters = {}
    for entry in entries:
        letter = entry["name"].lstrip("#")[0].upper()
        if not letter.isalpha():
            letter = "0-9"
        letters.setdefault(letter, []).append(entry)
    alphabet = sorted(letters)
    links = " ".join(
        f'<a href="#alpha-{prefix}-{escape(slug(letter))}">{escape(letter)}</a>' for letter in alphabet
    )
    sections = []
    for letter in alphabet:
        items = sorted(letters[letter], key=lambda item: item["name"].lower())
        links_for_letter = "".join(
            f'<a href="{(slug(entry["name"]) + ".html") if prefix == "cmd" and not entry["testOnly"] else ("#" + ("cmd-" if prefix == "cmd" else "const-") + slug(entry["name"].lstrip("#")))}">'
            f'{escape(entry["name"]).replace("_", "_<wbr>")}</a>' for entry in items
        )
        sections.append(
            f'<section class="alpha-section" id="alpha-{prefix}-{slug(letter)}"><h3>{escape(letter)}</h3>'
            f'<div class="alpha-links">{links_for_letter}</div></section>'
        )
    return (
        f'<section class="alpha-index" id="{"all-commands" if prefix == "cmd" else "all-constants"}">'
        f'<h2>{escape(title)}</h2><nav class="alphabet">{links}</nav>{"".join(sections)}</section>'
    )


def render_commands(language, procedures, constants, internals):
    page = CONTENT["pages"][language]
    groups = []
    for heading, items, item_kind in (
        (page["commandHeading"], [item for item in procedures if not item["testOnly"]], "procedure"),
        (page["constantHeading"], [item for item in constants if not item["testOnly"]], "constant"),
        (page["testHeading"], [item for item in procedures + constants if item["testOnly"]], "mixed"),
        (page["internalHeading"], internals, "internal"),
    ):
        grouped = {}
        for entry in items:
            grouped.setdefault(entry["group"], []).append(entry)
        sections = []
        for source_group, entries in grouped.items():
            title = group_title(source_group, language)
            rendered = "".join(
                (f'<div class="api-entry command-overview" id="cmd-{escape(slug(entry["name"]))}" '
                 f'data-search="{escape(entry_search_text(entry, language, "procedure"))}">'
                 f'<a href="{escape(slug(entry["name"]))}.html"><code>WebUI::{escape(entry["name"])}()</code></a>'
                 f'<span>{escape(entry["description"] if language == "en" else entry["descriptionDe"])}</span></div>')
                if item_kind == "procedure" else render_api_entry(entry, language, entry["kind"])
                for entry in sorted(entries, key=lambda item: item["name"].lower())
            )
            group_id = "group-" + slug(source_group)
            introduction = ""
            if item_kind == "procedure":
                chapter = CHAPTERS[source_group]
                introduction = (
                    f'<p class="muted">{escape(chapter[language])} '
                    f'<a href="../index.html#{escape(chapter["guide"])}">'
                    f'{"Related guide" if language == "en" else "Weiterführender Handbuchabschnitt"}</a></p>'
                )
            group_heading = (
                f'<a href="../chapters/{slug(source_group)}.html">{escape(title)}</a>'
                if item_kind == "procedure" else escape(title)
            )
            sections.append(
                f'<section class="api-group" id="{escape(group_id)}">'
                f'<h3>{group_heading}</h3>{introduction}{rendered}</section>'
            )
        groups.append(f'<section class="api-section"><h2>{escape(heading)}</h2>{"".join(sections)}</section>')

    content = f"""<header class="page-heading"><p class="eyebrow">{"PUBLIC API" if language == "en" else "ÖFFENTLICHE API"}</p>
      <h1>{escape(page["commandsTitle"])}</h1><p>{escape(page["commandsIntro"])}</p></header>
      {render_alpha_index(procedures, "cmd", page["allCommands"], language)}
      {render_alpha_index(constants, "const", page["allConstants"], language)}
      <div class="api-catalog">{"".join(groups)}</div>"""
    return page_shell(language, "../", page["commandsTitle"], content, "commands", "commands")


def build_search_index(language, procedures, constants):
    results = []
    for entry in procedures:
        if entry["testOnly"]:
            continue
        name = entry["name"]
        details = COMMAND_DETAILS["commands"].get(name, {})
        terms = entry_search_text(entry, language, "procedure")
        results.append({
            "title": "WebUI::" + name + "()",
            "description": entry["description"] if language == "en" else entry["descriptionDe"],
            "category": group_title(entry["group"], language),
            "terms": terms,
            "href": "commands/" + slug(name) + ".html",
        })
        if name in COMMAND_DETAILS["flags"]:
            for flag in COMMAND_DETAILS["flags"][name]["names"]:
                constant = CONSTANT_LOOKUP[flag]
                note = (
                    COMMAND_DETAILS["nativeFlagDescriptions"].get(flag, constant["description"])
                    if language == "en" else
                    COMMAND_DETAILS["flagDescriptions"].get(flag, constant["descriptionDe"])
                )
                results.append({
                    "title": flag,
                    "description": note,
                    "category": (("Flag for " if language == "en" else "Flag für ") + name + "()"),
                    "terms": " ".join((flag, name, note, constant["value"])).lower(),
                    "href": "commands/" + slug(name) + ".html#flags",
                })

    for constant in constants:
        if constant["testOnly"]:
            continue
        results.append({
            "title": constant["name"],
            "description": constant["description"] if language == "en" else constant["descriptionDe"],
            "category": group_title(constant["group"], language),
            "terms": " ".join((
                constant["name"], constant["description"], constant["descriptionDe"],
                constant["value"], constant["group"],
            )).lower(),
            "href": "commands/index.html#const-" + slug(constant["name"].lstrip("#")),
        })

    attribute_command_names = {
        ("item", "integer", "read"): "GetItemAttribute",
        ("item", "integer", "write"): "SetItemAttribute",
        ("item", "double", "read"): "GetItemAttributeDouble",
        ("item", "double", "write"): "SetItemAttributeDouble",
        ("gadget", "integer", "read"): "GetAttribute",
        ("gadget", "integer", "write"): "SetAttribute",
        ("gadget", "double", "read"): "GetAttributeDouble",
        ("gadget", "double", "write"): "SetAttributeDouble",
        ("gadget", "text", "read"): "GetAttributeText",
        ("gadget", "text", "write"): "SetAttributeText",
    }
    for attribute in DETAILS["functionalAttributes"]:
        language_component = DETAILS.get("componentTranslations", {}).get(language, {}).get(
            attribute["component"], attribute["component"]
        )
        value_text = attribute["values"]
        if language == "de":
            value_text = DETAILS.get("valueTranslations", {}).get(value_text, value_text)
        default = ATTRIBUTE_DEFAULTS[(attribute["component"], attribute["name"])][language]
        for access in ("read", "write"):
            if not attribute[access]:
                continue
            command = attribute_command_names[(attribute["scope"], attribute["type"], access)]
            anchor = (
                f'attribute-{"item" if attribute["scope"] == "item" else "gadget"}-'
                f'{slug(attribute["component"])}-{slug(attribute["name"])}'
            )
            results.append({
                "title": attribute["name"],
                "description": attribute[language],
                "category": f'{language_component} · {command}()',
                "terms": " ".join((
                    attribute["name"], attribute["component"], language_component, attribute[language],
                    value_text, default, attribute["scope"], attribute["type"], command,
                )).lower(),
                "href": "commands/" + slug(command) + ".html#" + anchor,
            })

    for group, details in CHAPTERS.items():
        results.append({
            "title": group_title(group, language),
            "description": details[language],
            "category": "Chapter" if language == "en" else "Kapitel",
            "terms": " ".join((group, group_title(group, language), details[language])).lower(),
            "href": "chapters/" + slug(group) + ".html",
        })
    return results


def extract_standalone_example():
    lines = SOURCE.splitlines()
    module_end = next(
        index for index, line in enumerate(lines)
        if line.strip() == "EndModule"
    )
    start = next(
        index for index in range(module_end + 1, len(lines))
        if lines[index].strip() == "CompilerIf #PB_Compiler_IsMainFile"
    )
    end = next(
        index for index in range(start + 1, len(lines))
        if lines[index].strip() == "CompilerEndIf"
    )
    return "\n".join(lines[start:end + 1])


def render_examples(language, standalone):
    page = CONTENT["pages"][language]
    intro = "".join(f"<p>{escape(paragraph)}</p>" for paragraph in page["intro"])
    examples = []
    for chapter in page["chapters"]:
        if chapter.get("code"):
            examples.append(
                f'<section class="content-section" id="{escape(chapter["id"])}"><h2>{escape(chapter["codeTitle"])}</h2>'
                f'<p><a href="../index.html#{escape(chapter["id"])}">{"Read the related guide" if language == "en" else "Zum passenden Handbuchabschnitt"}</a></p>'
                f'{render_code(chapter["code"], language)}</section>'
            )
    content = f"""<header class="page-heading"><p class="eyebrow">{"WORKED EXAMPLES" if language == "en" else "BEISPIELE"}</p>
      <h1>{escape(page["examplesTitle"])}</h1><p>{escape(page["examplesIntro"])}</p></header>
      <section class="content-section" id="compile"><h2>{escape(page["compileTitle"])}</h2>
        <p>{"Run the compiler from the module directory. The /CHECK invocation validates the source without generating output." if language == "en" else "Führen Sie den Compiler im Modulverzeichnis aus. /CHECK prüft den Quelltext, ohne Ausgabedateien zu erzeugen."}</p>
        {render_code(page["compileCode"], language)}</section>
      {"".join(examples)}
      <section class="content-section" id="embedded-example"><h2>{escape(page["standaloneTitle"])}</h2><p>{escape(page["standaloneText"])}</p>
        {render_code(standalone, language, "WebUI.sbi — extracted at build time")}</section>"""
    return page_shell(language, "../", page["examplesTitle"], content, "examples", "examples")


def render_license(language):
    page = CONTENT["pages"][language]["licensePage"]
    paragraphs = "".join(f"<p>{escape(text)}</p>" for text in page["paragraphs"])
    links = (
        f'<li><a href="../../../LICENSE">{escape(page["full"])}</a></li>'
        f'<li><a href="../../../LICENSE.de.md">{escape(page["translation"])}</a></li>'
        f'<li><a href="../../../THIRD_PARTY_NOTICES.md">{escape(page["notices"])}</a></li>'
        f'<li><a href="../../../Demo/icons/LICENSE-Tabler.txt">{escape(page["tabler"])}</a></li>'
        f'<li>{escape(page["contact"])}: <a href="mailto:Thorsten.Hoeppner@mailbox.org">Thorsten.Hoeppner@mailbox.org</a></li>'
    )
    content = f'<header class="page-heading"><h1>{escape(page["title"])}</h1></header><section class="content-section">{paragraphs}<ul>{links}</ul></section>'
    return page_shell(language, "../", page["title"], content, "license", "license")


def render_root_index():
    return """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>WebUI 1.0.0 — Documentation</title><link rel="stylesheet" href="assets/style.css"><script defer src="assets/documentation.js"></script></head>
<body class="language-picker"><button class="icon-button language-theme" type="button" data-theme-toggle aria-label="Toggle light / dark">◐</button>
<main class="language-card"><div class="brand-mark">W</div>
<p class="eyebrow">SPIDERBASIC 4.00 · WEBUI 1.0.0</p><h1>WebUI Documentation</h1>
<p>Offline HTML developer guide and API reference. Choose a language to continue.</p>
<div class="language-options"><a class="button primary" href="en/index.html">English reference <span>→</span></a>
<a class="button secondary" href="de/index.html">Deutsche Referenz <span>→</span></a></div>
<p class="muted">Open this file directly in a browser. No server, internet access or development tools are required.</p>
</main></body></html>"""


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8", newline="\n")


def validate_command_details(procedures, constants):
    procedure_lookup = {item["name"]: item for item in procedures}
    constant_names = {item["name"] for item in constants}
    if set(COMMAND_DETAILS["summariesDe"]) != set(procedure_lookup):
        raise ValueError("German command summaries do not match public procedures")
    for name, example in EXAMPLES.items():
        local_constants = example.get("constants", [])
        example_source = "\n".join((example["code"], example.get("afterStart", "")))
        if (name not in procedure_lookup or procedure_lookup[name]["testOnly"] or
                set(example["context"]) != {"de", "en"} or not example["code"] or
                not isinstance(local_constants, list) or
                any(not re.fullmatch(r"#[A-Za-z_]\w*", constant) or constant == "#ExamplePage"
                    for constant in local_constants) or
                len(local_constants) != len(set(local_constants)) or
                re.search(r"\bWebUI::[A-Za-z_]\w*\(\s*\d+(?=\s*[,)]|$)", example_source)):
            raise ValueError(f"Invalid component example: {name}")
    for name, details in COMMAND_DETAILS["commands"].items():
        if name not in procedure_lookup or set(details) - {"parameters", "return"}:
            raise ValueError(f"Unknown command or command metadata: {name}")
        parameters = {item["name"] for item in procedure_lookup[name]["parameters"]}
        for parameter, translations in details.get("parameters", {}).items():
            if parameter not in parameters or set(translations) != {"de", "en"}:
                raise ValueError(f"Invalid parameter metadata: {name}.{parameter}")
        if "return" in details and set(details["return"]) != {"de", "en"}:
            raise ValueError(f"Invalid return metadata: {name}")
    for name, translations in COMMAND_DETAILS["textParameters"].items():
        if (name not in procedure_lookup or set(translations) != {"de", "en"} or
                not any(p["name"] in ("Text", "Title") for p in procedure_lookup[name]["parameters"])):
            raise ValueError(f"Invalid text parameter metadata: {name}")
    if set(COMMAND_DETAILS["stateDefaults"]) != {item["component"] for item in COMMAND_DETAILS["stateCompatibility"]}:
        raise ValueError("State defaults do not match state compatibility metadata")
    flagged = {
        item["name"] for item in procedures
        if any(parameter["name"] == "Flags" for parameter in item["parameters"])
    }
    if set(COMMAND_DETAILS["flags"]) != flagged:
        raise ValueError("Flag metadata does not match public Flags parameters")
    for name, details in COMMAND_DETAILS["flags"].items():
        if set(details) != {"names", "de", "en"} or not set(details["names"]) <= constant_names:
            raise ValueError(f"Invalid flag metadata: {name}")
        if not set(details["names"]) <= set(COMMAND_DETAILS["flagDescriptions"]):
            raise ValueError(f"Missing flag descriptions: {name}")
    for item in COMMAND_DETAILS["colorCompatibility"]:
        if not set(item["roles"]) <= constant_names:
            raise ValueError(f"Unknown color role: {item['component']}")
    for name in COMMAND_DETAILS["elementCreators"] + COMMAND_DETAILS["statusCreators"]:
        if name not in procedure_lookup or not any(p["name"] == "Gadget" for p in procedure_lookup[name]["parameters"]):
            raise ValueError(f"Invalid creator metadata: {name}")


def validate_chapters(procedures):
    procedure_groups = {item["group"] for item in procedures if not item["testOnly"]}
    if set(CHAPTERS) != procedure_groups:
        raise ValueError(
            f"Command chapter mismatch: missing {procedure_groups - set(CHAPTERS)}, "
            f"unknown {set(CHAPTERS) - procedure_groups}"
        )
    for group, details in CHAPTERS.items():
        if set(details) != {"en", "de", "guide"} or not details["en"] or not details["de"] or not details["guide"]:
            raise ValueError(f"Invalid chapter metadata: {group}")


def main():
    procedures, constants, internals = parse_api()
    validate_command_details(procedures, constants)
    validate_chapters(procedures)
    global CONSTANT_LOOKUP
    CONSTANT_LOOKUP = {constant["name"]: constant for constant in constants}
    module_version = re.search(r"WebUI\s+v?(\d+\.\d+\.\d+(?:\.\d+)?)", SOURCE[:1500], re.IGNORECASE)
    manifest = {
        "documentationVersion": "1.0.0",
        "moduleVersion": module_version.group(1) if module_version else "1.0.0",
        "apiBaselineVersion": "0.3.29",
        "spiderBasicVersion": "4.00",
        "sourceFiles": ["WebUI.sbi", "Demo/Demo.sb", "README.md", "CHANGELOG.md", "Source/AGENTS.md"],
        "procedures": procedures,
        "constants": constants,
        "internalHelpers": internals,
        "functionalAttributes": DETAILS["functionalAttributes"],
        "flagUsage": DETAILS["flagUsage"],
        "commandChapters": CHAPTERS,
    }
    write(SOURCE_DOCS / "api.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    write(DOCS / "index.html", render_root_index())
    standalone = extract_standalone_example()
    search_index = {
        language: build_search_index(language, procedures, constants)
        for language in ("de", "en")
    }
    write(
        DOCS / "assets" / "search-index.js",
        "window.WebUISearchIndex = " + json.dumps(search_index, ensure_ascii=False, separators=(",", ":")) + ";\n",
    )
    for language in ("de", "en"):
        write(DOCS / language / "index.html", render_home(language))
        write(DOCS / language / "license" / "index.html", render_license(language))
        write(DOCS / language / "commands" / "index.html", render_commands(language, procedures, constants, internals))
        write(
            DOCS / language / "chapters" / "index.html",
            render_chapters_index(language, procedures),
        )
        for group in CHAPTERS:
            write(
                DOCS / language / "chapters" / (slug(group) + ".html"),
                render_chapter_page(language, group, procedures),
            )
        for procedure in procedures:
            if not procedure["testOnly"]:
                name = slug(procedure["name"])
                write(
                    DOCS / language / "commands" / (name + ".html"),
                    render_command_page(procedure, language, procedures, CONSTANT_LOOKUP),
                )
        write(DOCS / language / "examples" / "index.html", render_examples(language, standalone))
    print(
        f"Generated WebUI 1.0.0 documentation: {len(procedures)} procedures, "
        f"{len(constants)} constants, {len(internals)} internal helpers."
    )


if __name__ == "__main__":
    main()
