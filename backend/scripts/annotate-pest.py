#!/usr/bin/env python3
"""Parse Pest console output and emit GitHub Actions ::error annotations.

Usage: python3 scripts/annotate-pest.py test-output.txt
"""

import re
import sys


def main() -> int:
    path = sys.argv[1] if len(sys.argv) > 1 else "test-output.txt"
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            lines = handle.read().splitlines()
    except OSError as exc:
        print(f"::error::Could not read {path}: {exc}")
        return 0

    found = 0
    i = 0
    while i < len(lines):
        match = re.match(r"\s*FAIL\s+(.*)$", lines[i])
        if match:
            found += 1
            title = match.group(1).strip() or "unknown test"
            details = []
            j = i + 1
            while j < len(lines) and len(details) < 6:
                stripped = lines[j].strip()
                if not stripped:
                    if details:
                        break
                    j += 1
                    continue
                if not lines[j].startswith(" ") and details:
                    break
                details.append(stripped)
                j += 1
            message = " | ".join(details)[:800] or title
            safe_title = title.replace("\n", " ")[:200]
            print(f"::error title={safe_title}::{message}")
            i = j
        else:
            i += 1

    if found == 0:
        print("::error::Tests failed but no FAIL lines were found in the output")
    else:
        print(f"::error::{found} test(s) failed — see annotations above")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
