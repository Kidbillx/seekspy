"""Offline regression tests: validation and exact workflow inputs; no billable TTS calls."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from tools.voice_workflow import selected_ids, generate, ROOT


class VoiceWorkflowTest(unittest.TestCase):
    def test_known_id_has_ten_paths(self):
        ids, paths = selected_ids("vianoce-cukrovinka")
        self.assertEqual(ids, ["vianoce-cukrovinka"])
        self.assertEqual(len(set(paths)), 10)
        self.assertTrue(all(p.parts[0] == "audio" for p in paths))

    def test_all_catalog_ids_have_unique_safe_paths(self):
        ids = [item["id"] for f in (ROOT / "content/themes").glob("*/theme.json") for item in json.loads(f.read_text())["predmety"]]
        selected, paths = selected_ids(" ".join(ids))
        self.assertEqual(len(selected), len(ids))
        self.assertEqual(len(set(paths)), len(ids) * 10)

    def test_multiple_ids_and_duplicates(self):
        ids, paths = selected_ids(" vianoce-cukrovinka\t vianoce-stromcek\n vianoce-cukrovinka ")
        self.assertEqual(ids, ["vianoce-cukrovinka", "vianoce-stromcek"])
        self.assertEqual(len(set(paths)), 20)

    def test_invalid_input_never_calls_generator(self):
        for value in ("", "  ", "unknown-id", "vianoce-cukrovinka unknown-id", "--force", "../audio", "foo;bar", 'foo"bar', "$(not-a-command)", "`not-a-command`", "*", "foo|bar"):
            with self.subTest(value=value), patch("tools.voice_workflow.subprocess.run") as call:
                with self.assertRaises(ValueError):
                    generate(value, dry_run=True)
                call.assert_not_called()

    def test_dry_run_uses_argument_array(self):
        with patch("tools.voice_workflow.subprocess.run") as call:
            self.assertEqual(generate("vianoce-cukrovinka vianoce-stromcek", dry_run=True), 20)
            self.assertEqual(call.call_count, 2)
            for voice, invoked in zip(("dievca", "chlapec"), call.call_args_list):
                self.assertEqual(invoked.args[0][2:], ["--force", "--hlas", voice, "--id", "vianoce-cukrovinka", "--id", "vianoce-stromcek", "--dry-run"])
                self.assertEqual(invoked.kwargs, {"check": True, "cwd": ROOT})

    def test_stage_contains_only_requested_recordings(self):
        with tempfile.TemporaryDirectory() as folder, patch("tools.voice_workflow.subprocess.run"):
            stage = Path(folder)
            ids, paths = selected_ids("vianoce-cukrovinka")
            self.assertEqual(generate(ids[0], stage=stage), 10)
            actual = sorted(p.relative_to(stage) for p in stage.rglob("*") if p.is_file())
            self.assertEqual(actual, sorted(paths))
            self.assertTrue(all((stage / p).read_bytes() == (ROOT / p).read_bytes() for p in paths))


if __name__ == "__main__":
    unittest.main()
