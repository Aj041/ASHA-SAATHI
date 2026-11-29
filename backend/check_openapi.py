"""Check the published schema against FastAPI, or regenerate both snapshots."""

import argparse
from difflib import unified_diff
import json
from pathlib import Path

from app.main import app


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Regenerate both snapshots")
    args = parser.parse_args()
    backend = Path(__file__).resolve().parent
    snapshots = (
        backend / "openapi.json",
        backend.parent / "frontend" / "src" / "api" / "openapi.snapshot.json",
    )
    current = json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n"
    drift = False
    for path in snapshots:
        relative = path.relative_to(backend.parent).as_posix()
        if args.write:
            path.write_text(current, encoding="utf-8", newline="\n")
        else:
            # read_text normalizes native line endings on Windows checkouts.
            snapshot = path.read_text(encoding="utf-8") if path.is_file() else ""
            if snapshot != current:
                drift = True
                print("".join(unified_diff(
                    snapshot.splitlines(keepends=True),
                    current.splitlines(keepends=True),
                    fromfile=relative,
                    tofile="FastAPI OpenAPI",
                )), end="")
    if drift:
        print("OpenAPI snapshot drift. Run python check_openapi.py --write from backend/.")
        return 1
    print("OpenAPI snapshots regenerated." if args.write else "Both OpenAPI snapshots match FastAPI.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
