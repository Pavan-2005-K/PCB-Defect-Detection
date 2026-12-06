import ast
from pathlib import Path
import re
import unittest


class ActiveLearningSourceTests(unittest.TestCase):
    def test_module_has_required_imports_and_safe_id_generation(self):
        path = Path(__file__).resolve().parents[1] / "app" / "api" / "active_learning.py"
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


if __name__ == "__main__":
    unittest.main()
