#!/usr/bin/env python3
"""Turn db_list (as_file) exports into the per-document layout snapshot.py reads.

Usage:
  python3 tools/convert_export.py <dir> amazon/tasks=<file> amazon/meta=<file> ...

Each <file> holds one JSON object per line ({"id", "data", "version", ...}).
Each document is written to <dir>/<dashboard>/<collection>/<id>.json as its data.
"""
import json
import sys
from pathlib import Path


def main(argv):
    if len(argv) < 3:
        sys.exit(__doc__)
    out = Path(argv[1])
    for pair in argv[2:]:
        col, _, src = pair.partition("=")
        if col.count("/") != 1 or not src:
            sys.exit(f"bad argument: {pair}")
        dest = out / col
        dest.mkdir(parents=True, exist_ok=True)
        n = 0
        for line in Path(src).read_text().splitlines():
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            if "id" not in row or "data" not in row:
                sys.exit(f"{col}: line without id/data")
            doc_id = str(row["id"])
            if "/" in doc_id or doc_id.startswith("."):
                sys.exit(f"{col}: unsafe id {doc_id!r}")
            (dest / f"{doc_id}.json").write_text(
                json.dumps(row["data"], indent=2, ensure_ascii=False))
            n += 1
        print(f"{col} {n}")


if __name__ == "__main__":
    main(sys.argv)
