import argparse
import os
from pathlib import Path
import subprocess
import sys
import tempfile


PROJECT_ROOT = Path(__file__).resolve().parents[2]
SOURCE_ROOT = PROJECT_ROOT / "Source"
DEFAULT_COMPILER = r"C:\Program Files (x86)\SpiderBasic\Compilers\sbcompiler.exe"
SOURCES = (
    Path("Demo") / "Demo.sb",
    Path("Source") / "Tests" / "Elements.sb",
    Path("Source") / "Tests" / "Slots.sb",
    Path("Source") / "Tests" / "Navigation.sb",
    Path("Source") / "Tests" / "NativeControls.sb",
    Path("Source") / "Tests" / "MobileConstants.sb",
)


def run(label, command):
    print(f"\n== {label} ==", flush=True)
    try:
        result = subprocess.run(command, cwd=PROJECT_ROOT, check=False)
    except OSError as error:
        print(f"FAILED: {error}", file=sys.stderr, flush=True)
        return False
    if result.returncode:
        print(f"FAILED: exit code {result.returncode}", file=sys.stderr, flush=True)
        return False
    return True


def main():
    parser = argparse.ArgumentParser(description="Run WebUI's non-browser tests.")
    parser.add_argument(
        "--compiler",
        default=os.environ.get("SPIDERBASIC_COMPILER", DEFAULT_COMPILER),
        help="path to the SpiderBasic compiler",
    )
    args = parser.parse_args()
    results = [
        run("Python tests", [sys.executable, "-m", "unittest", "discover", "-s", str(SOURCE_ROOT / "Tests"), "-p", "test_*.py", "-v"])
    ]
    for source in SOURCES:
        for debugger in (False, True):
            command = [args.compiler, str(PROJECT_ROOT / source), "/CHECK"]
            if debugger:
                command.append("/DEBUGGER")
            results.append(run(f"{source} /CHECK{' /DEBUGGER' if debugger else ''}", command))
    results.append(run(
        "Demo.sb /CHECK /DEBUGGER with WEBUI_TESTING",
        [args.compiler, str(PROJECT_ROOT / "Demo" / "Demo.sb"), "/CHECK", "/DEBUGGER", "/CONSTANT", "WEBUI_TESTING=1"],
    ))

    with tempfile.TemporaryDirectory(prefix="webui-tests-") as directory:
        html = Path(directory) / "Demo.html"
        javascript = html.with_name("spiderbasic.js")
        built = run("Compile demo in temporary directory", [args.compiler, str(PROJECT_ROOT / "Demo" / "Demo.sb"), "/OUTPUT", str(html)])
        results.append(built)
        if built:
            results.append(run("Generated JavaScript syntax", ["node", "--check", str(javascript)]))
            results.append(run("Isolated element checks", ["node", str(SOURCE_ROOT / "Tests" / "element-unit.js"), str(javascript)]))
        else:
            print("SKIPPED: generated JavaScript checks (demo build failed)", file=sys.stderr, flush=True)

    if all(results):
        print("\nPASS: all non-browser checks passed.")
        return 0
    print("\nFAIL: one or more non-browser checks failed.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
