"""Synthetic export examples cover public CSV formatting and conservative map joins."""
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('shipwreck_build', ROOT / 'scripts/build.py')
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.raw = (Path(__file__).parent / 'fixtures/shipwrecks-soda3.csv').read_bytes()

        self.metadata = {"columns": [
            {"name": key, "cachedContents": {"count": "1000", "non_null": str(n)}}
            for key, n in [("Vessel Name", 1000), ("Date of Wreck", 750), ("Event", 1000),
                           ("Location of wreck", 1000), ("Story", 250)]
        ]}

    def test_export_preserves_dates_and_only_maps_unambiguous_matches(self):
        # The production importer rejects suspiciously small exports. Repeat this
        # synthetic four-row fixture to exercise that guard without a large fixture.
        header, body = self.raw.split(b'\n', 1)
        raw = header + b'\n' + body * 250
        match = {'attributes': {'OBJECTID': 7}, 'geometry': {'x': -63.5, 'y': 44.7}}
        by_key = {
            build.join_key(('Example Vessel - 1875', '1875-05-01', 'Example Island, Cape Breton')): [match],
            build.join_key(('Ambiguous Vessel - 1900', '1900-04-10', 'Example Cove')): [match, match],
        }
        rows = build.import_records(raw, by_key, self.metadata)
        self.assertEqual(len(rows), 1000)
        self.assertEqual(len({r['id'] for r in rows}), 1000)
        self.assertEqual(rows[0]['name'], 'Example Vessel')
        self.assertEqual(rows[0]['date'], '1875-05-01')
        self.assertEqual(rows[0]['point'], [-63.5, 44.7])
        self.assertEqual(rows[0]['mapId'], 7)
        self.assertEqual(rows[0]['details']['Story'], 'A quoted detail, preserved.')
        self.assertIsNone(rows[1]['point'])
        self.assertIsNone(rows[1]['mapId'])
        self.assertEqual((rows[2]['year'], rows[2]['date'], rows[2]['point']), (1890, '1890', None))
        self.assertEqual((rows[3]['year'], rows[3]['date']), (None, ''))

    def test_regional_sources_keep_estimates_separate_from_unlocated_records(self):
        rows = build.regional_records()
        by_name = {row["name"]: row for row in rows}
        valencia = by_name["Valencia"]
        self.assertEqual(valencia["date"], "1906-01")
        self.assertAlmostEqual(valencia["point"][0], -125, delta=.03)
        self.assertAlmostEqual(valencia["point"][1], 48.71, delta=.03)
        self.assertIsNone(by_name["Marco Polo"]["point"])
        self.assertIn("abandonment", by_name["HMS Terror"]["event"])
        self.assertTrue(all(row["source"].startswith("https://") for row in rows))

    def test_truncated_export_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'export appears incomplete'):
            build.import_records(self.raw, {}, self.metadata)

    def test_complete_row_missing_above_minimum_is_rejected(self):
        header, body = self.raw.split(b'\n', 1)
        for col in self.metadata["columns"]:
            col["cachedContents"]["count"] = "1001"
        with self.assertRaisesRegex(ValueError, "row count"):
            build.import_records(header + b'\n' + body * 250, {}, self.metadata)

    def test_field_loss_and_ragged_rows_are_rejected(self):
        header, body = self.raw.split(b'\n', 1)
        raw = header + b'\n' + body * 250
        with self.assertRaisesRegex(ValueError, "nonempty field count differs for Story"):
            build.import_records(raw.replace(b'"A quoted detail, preserved."', b'', 1), {}, self.metadata)
        with self.assertRaisesRegex(ValueError, "Incomplete shipwreck record"):
            build.import_records(raw.replace(b',"A quoted detail, preserved."', b'', 1), {}, self.metadata)
        with self.assertRaisesRegex(ValueError, "headers differ"):
            build.import_records(raw.replace(b'Story', b'Event', 1), {}, self.metadata)

    def test_changing_edition_is_rejected_before_map_download(self):
        meta = dict(id='rq3a-h5hk', licenseId='OGL_NOVA_SCOTIA', rowsUpdatedAt=1)
        with patch.object(build, "fetch_json", side_effect=[meta, dict(meta, rowsUpdatedAt=2)]), \
             patch.object(build, "fetch", return_value=self.raw), \
             self.assertRaisesRegex(ValueError, "edition changed"):
            build.build(ROOT / "dist", None)

    def test_error_page_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'schema changed'):
            build.import_records(b'<html>Source unavailable</html>', {}, self.metadata)


if __name__ == '__main__':
    unittest.main()
