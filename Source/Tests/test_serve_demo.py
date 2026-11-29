import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Tools"))
import serve_demo


class DemoHandlerPathTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.handler = object.__new__(serve_demo.DemoHandler)
        self.runtime = self.root / "runtime"
        self.app = self.root / "app"
        (self.runtime / "Libraries" / "JavaScript" / "dojo").mkdir(parents=True)
        (self.runtime / "Libraries" / "JavaScript" / "dojo" / "dojo.js").write_text("")
        self.app.mkdir()
        (self.app / "Demo").mkdir()
        (self.app / "Demo" / "Demo.html").write_text("")
        self.patches = [
            patch.object(serve_demo.DemoHandler, "runtime_root", self.runtime),
            patch.object(serve_demo.DemoHandler, "app_root", self.app),
        ]
        for item in self.patches:
            item.start()

    def tearDown(self):
        for item in self.patches:
            item.stop()
        self.temporary.cleanup()

    def test_runtime_url_resolves_case_insensitively(self):
        result = Path(self.handler.translate_path(
            "/spiderbasic/libraries/javascript/dojo/dojo.js"
        ))
        expected = self.runtime / "Libraries" / "JavaScript" / "dojo" / "dojo.js"
        self.assertEqual(result, expected.resolve())
        self.assertTrue(result.is_file())

    def test_local_application_path(self):
        result = Path(self.handler.translate_path("/Demo/Demo.html"))
        self.assertEqual(result, (self.app / "Demo" / "Demo.html").resolve())

    def test_parent_traversal_is_rejected(self):
        result = Path(self.handler.translate_path(
            "/spiderbasic/%2e%2e/%2e%2e/outside"
        ))
        self.assertEqual(result, (self.runtime / "__not_found__").resolve())

    def test_different_drive_commonpath_error_is_rejected(self):
        with patch.object(
            serve_demo.os.path,
            "commonpath",
            side_effect=ValueError("paths are on different drives"),
        ):
            result = Path(self.handler.translate_path("/Demo/Demo.html"))
        self.assertEqual(result, (self.app / "__not_found__").resolve())

    def test_runtime_root_can_be_configured_by_environment(self):
        with patch.dict(serve_demo.os.environ, {"SPIDERBASIC_RUNTIME_ROOT": str(self.runtime)}), \
             patch.object(sys, "argv", ["serve_demo.py"]), \
             patch.object(serve_demo, "ThreadingHTTPServer") as server:
            serve_demo.main()
        self.assertEqual(serve_demo.DemoHandler.runtime_root, self.runtime.resolve())
        server.return_value.serve_forever.assert_called_once()
        server.return_value.server_close.assert_called_once()

    def test_runtime_root_argument_overrides_environment(self):
        with patch.dict(serve_demo.os.environ, {"SPIDERBASIC_RUNTIME_ROOT": str(self.root / "missing")}), \
             patch.object(sys, "argv", ["serve_demo.py", "--runtime-root", str(self.runtime)]), \
             patch.object(serve_demo, "ThreadingHTTPServer"):
            serve_demo.main()
        self.assertEqual(serve_demo.DemoHandler.runtime_root, self.runtime.resolve())


if __name__ == "__main__":
    unittest.main()
