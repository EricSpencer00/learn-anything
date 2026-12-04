import hashlib
import importlib.util
import json
import math
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("grade_private", ROOT / "scripts/grade_private.py")
grader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(grader)
profile = next(iter(json.loads((ROOT / "examples/private-ci/profiles.json").read_text()).values()))


class GraderTest(unittest.TestCase):
    def test_trusted_example_and_cancellation(self):
        naive = []
        for case in profile["cases"]:
            result = subprocess.run([sys.executable, str(ROOT / "examples/private-ci/reference.py")],
                                    input=json.dumps(case["input"]), text=True, capture_output=True, check=True)
            matches = lambda actual: grader.close_enough(actual, case["expected"], case["rtol"], case["atol"])
            self.assertTrue(matches(json.loads(result.stdout)))
            naive.append(matches(math.sqrt(1 + case["input"][0]) - 1))
        self.assertFalse(all(naive))

    def test_numeric_shapes_and_tolerances(self):
        ok = lambda actual: grader.close_enough(actual, {"a":[1.0, True]}, 1e-6, 0)
        self.assertTrue(ok({"a":[1.0000001, True]}))
        for bad in ({"a":[True, True]}, {"a":[1, 1]}, {"a":[float("nan"), True]}, {"a":[]}, {"a":[1,True],"b":2}):
            self.assertFalse(ok(bad))

    def test_private_repo_and_blob_integrity(self):
        sha = "a" * 40
        repo = profile["repositories"][0]
        job = {"sha":sha,"repo":repo}
        meta = {"private":True,"full_name":repo}
        path = profile["entrypoint"]
        from base64 import b64encode
        source = b"print(1)"
        blob = {"path":path,"type":"file","size":len(source),"content":b64encode(source).decode(),
                "encoding":"base64","sha":hashlib.sha1(b"blob 8\0" + source).hexdigest()}
        with patch.object(grader, "github", side_effect=[meta, {"sha":sha}, blob]) as api:
            self.assertEqual(grader.read_source(job,profile,"test-token"), (source,None))
            self.assertIn("?ref="+sha,api.call_args_list[-1].args[0])
        with patch.object(grader, "github", return_value={**meta,"private":False}):
            with self.assertRaisesRegex(RuntimeError,"private"):
                grader.read_source(job,profile,"test-token")
        with patch.object(grader, "github", side_effect=[meta,{"sha":sha},{**blob,"sha":"bad"}]):
            with self.assertRaisesRegex(RuntimeError,"digest"):
                grader.read_source(job,profile,"test-token")
        with patch.object(grader, "github") as api:
            with self.assertRaisesRegex(RuntimeError,"registration"):
                grader.read_source({**job,"repo":"different/example"},profile,"test-token")
            api.assert_not_called()


if __name__ == "__main__":
    unittest.main()
