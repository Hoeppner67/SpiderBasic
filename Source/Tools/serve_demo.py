import argparse
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


class DemoHandler(SimpleHTTPRequestHandler):
    app_root = Path(__file__).resolve().parents[2]
    runtime_root = Path()

    @staticmethod
    def resolve_case_insensitive(root, relative):
        target = root
        for component in Path(relative.replace("/", os.sep)).parts:
            if component == os.pardir:
                target /= component
                continue
            try:
                target = next(
                    child for child in target.iterdir()
                    if child.name.casefold() == component.casefold()
                )
            except (OSError, StopIteration):
                target /= component
        return target

    def translate_path(self, path):
        url_path = unquote(urlsplit(path).path)
        if url_path.lower().startswith("/spiderbasic/"):
            root = self.runtime_root
            relative = url_path[len("/spiderbasic/") :]
            target = self.resolve_case_insensitive(root, relative)
        else:
            root = self.app_root
            relative = url_path.lstrip("/")
            target = root / relative.replace("/", os.sep)

        root = root.resolve()
        target = target.resolve()
        try:
            common = os.path.commonpath((str(root), str(target)))
        except ValueError:
            return str(root / "__not_found__")
        if os.path.normcase(common) != os.path.normcase(str(root)):
            return str(root / "__not_found__")
        return str(target)


def main():
    parser = argparse.ArgumentParser(description="Serve the compiled WebUI demo and local SpiderBasic runtime.")
    parser.add_argument(
        "--runtime-root",
        default=os.environ.get("SPIDERBASIC_RUNTIME_ROOT", r"C:\Program Files (x86)\SpiderBasic"),
        help="SpiderBasic installation directory (or SPIDERBASIC_RUNTIME_ROOT)",
    )
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    runtime_root = Path(args.runtime_root).resolve()
    if not (runtime_root / "Libraries" / "JavaScript").is_dir():
        parser.error(f"SpiderBasic JavaScript libraries not found under {runtime_root}")
    DemoHandler.runtime_root = runtime_root

    server = ThreadingHTTPServer(("127.0.0.1", args.port), DemoHandler)
    print(f"Serving demo at http://127.0.0.1:{args.port}/Demo/Demo.html (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
