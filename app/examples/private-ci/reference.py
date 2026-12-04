"""Instructor self-check for the stable square-root difference assignment."""
import json
import math
import sys

[x] = json.load(sys.stdin)
print(json.dumps(x / (math.sqrt(1 + x) + 1), allow_nan=False))
