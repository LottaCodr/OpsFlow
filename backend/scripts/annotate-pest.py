#!/usr/bin/env python3
"""Parse Pest console output and emit GitHub Actions ::error annotations.

Usage: python3 scripts/annotate-pest.py test-output.txt
"""

import re
import sys


def clean(text: str) -> str:
    return re.sub(r"\x1b\[[0-9;]*m", "", text)


def main() -> int:
    path = sys.argv[1] if len(sys.argv) > 1 else "test-output.txt"
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            raw = handle.read()
    except OSError as exc:
        print(f"::error::Could not read {path}: {exc}")
        return 0

    text = clean(raw)
    lines = text.splitlines()

    # 1) Every failing test marker Pest prints in the run list (⨯ / x / FAIL ... > it).
    marked = [
        line.strip()
        for line in lines
        if re.match(r"^[✗⨯xX]\s+it\b", line.strip())
        or re.match(r"^FAIL\b.*\bit\b", line.strip())
    ]
    for name in marked[:30]:
        print(f"::error title=failing test::{name[:250]}")

    # 2) The tail of the run: assertion details + the Tests: summary sit at the end.
    tail = "\n".join(line for line in lines if line.strip())[-3000:]
    tail = tail.replace("`", "'")
    print(f"::error title=Pest output (tail):: {tail}")

    if not marked:
        print("::error::Tests failed but no failing-test markers were found")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
