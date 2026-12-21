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

    # 2) Chunk the whole non-empty output so nothing is lost to truncation.
    body = "\n".join(line for line in lines if line.strip()).replace("`", "'")
    size = 1500
    chunks = [body[i:i + size] for i in range(0, len(body), size)] or ["(empty output)"]
    for index, chunk in enumerate(chunks[:8], start=1):
        print(f"::error title=Pest output {index}/{len(chunks)}::{chunk}")

    if not marked:
        print("::error::Tests failed but no failing-test markers were found")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
