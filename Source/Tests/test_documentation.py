import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Documentation"))
import build_docs


class DocumentationSearchIndexTests(unittest.TestCase):
    def test_homepages_load_local_search_index(self):
        for language in ("de", "en"):
            with self.subTest(language=language):
                page = build_docs.page_shell(
                    language, "", "WebUI", "", "home", "home"
                )
                self.assertIn(
                    '<script defer src="../assets/search-index.js"></script>',
                    page,
                )
                self.assertIn('<body data-language-root="">', page)

    def test_search_preserves_empty_home_language_root(self):
        script = (
            build_docs.DOCS / "assets" / "documentation.js"
        ).read_text(encoding="utf-8")
        self.assertIn(
            'document.body.dataset.languageRoot ?? "../"',
            script,
        )

    def test_license_pages_link_languages_and_package_notices(self):
        for language, other in (("de", "en"), ("en", "de")):
            with self.subTest(language=language):
                page = build_docs.render_license(language)
                self.assertIn(f'href="../../{other}/license/index.html"', page)
                for target in ("LICENSE", "LICENSE.de.md", "THIRD_PARTY_NOTICES.md",
                               "Demo/icons/LICENSE-Tabler.txt"):
                    self.assertIn(f'href="../../../{target}"', page)
                self.assertIn('href="../license/index.html"', page)


if __name__ == "__main__":
    unittest.main()
