import ast
import importlib.util
import re
import unittest
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
HELPERS_PATH = BACKEND_ROOT / "app" / "api" / "active_learning_helpers.py"
SPEC = importlib.util.spec_from_file_location("active_learning_helpers", HELPERS_PATH)
assert SPEC is not None and SPEC.loader is not None
HELPERS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(HELPERS)


class ActiveLearningSourceTests(unittest.TestCase):
    def test_module_has_required_imports_and_safe_id_generation(self):
        path = BACKEND_ROOT / "app" / "api" / "active_learning.py"
        source = path.read_text(encoding="utf-8")
        tree = ast.parse(source)

        imported = {
            alias.name
            for node in ast.walk(tree)
            if isinstance(node, ast.Import)
            for alias in node.names
        }
        self.assertIn("json", imported)
        self.assertIn("uuid", imported)
        self.assertNotIn("_import", source)
        self.assertNotIn("_json", source)
        self.assertNotIn("time.sleep(", source)

        # Ensure annotation ID prefix does not slice raw JSON strings with quotes/colons
        self.assertIsNone(re.search(r"json\.dumps\(.*\)\[:\d+\]", source))

    def test_clamp_min_threshold_rejects_non_positive_values(self):
        self.assertEqual(HELPERS.clamp_min_threshold(0), 1)
        self.assertEqual(HELPERS.clamp_min_threshold(-10), 1)
        self.assertEqual(HELPERS.clamp_min_threshold(15), 15)

    def test_count_corrections_handles_dict_list_and_invalid_inputs(self):
        self.assertEqual(HELPERS.count_corrections({"bounding_boxes": [{"x": 1}, {"x": 2}]}), 2)
        self.assertEqual(HELPERS.count_corrections({"bounding_boxes": "invalid"}), 0)
        self.assertEqual(
            HELPERS.count_corrections([{"label": "short"}, {"label": "spur"}, {"label": "open"}]),
            3,
        )
        self.assertEqual(HELPERS.count_corrections(None), 0)

    def test_sanitize_annotation_user_id_prefers_non_empty_and_falls_back(self):
        self.assertEqual(HELPERS.sanitize_annotation_user_id("  alice  ", {"id": "bob"}), "alice")
        self.assertEqual(HELPERS.sanitize_annotation_user_id("   ", {"id": "bob"}), "bob")
        self.assertEqual(HELPERS.sanitize_annotation_user_id("", None), "unknown")


if __name__ == "__main__":
    unittest.main()
