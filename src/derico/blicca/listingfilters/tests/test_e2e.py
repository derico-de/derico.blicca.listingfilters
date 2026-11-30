"""Browser test: the filters in the editor and on the published page."""

from pathlib import Path

from plone.blicca.auroraeditor import e2e

from derico.blicca.listingfilters.testing import E2E_TESTING


class TestBrowser(e2e.BrowserScriptTestCase):
    layer = E2E_TESTING
    e2e_dir = Path(__file__).parents[5] / "e2e"

    def test_listing_filters(self):
        self.run_script("listing-filters.e2e.js")

    def test_matrix(self):
        self.run_script("listing-filters-matrix.e2e.js")

    def test_editor(self):
        self.run_script("listing-filters-editor.e2e.js")

    def test_german(self):
        self.run_script("listing-filters-german.e2e.js")
