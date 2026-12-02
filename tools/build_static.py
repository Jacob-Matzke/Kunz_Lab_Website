"""
Build a read-only static copy of the site into dist/ (used for the GitHub Pages preview).

    python tools/build_static.py

Uses backend/data/content.json (falls back to seed_content.json), masks emails,
and leaves out internal links. The admin editor is not included: it needs the server.
"""
import base64
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
DATA = ROOT / "backend" / "data"


def mask(addr):
    if not addr or str(addr).startswith("enc:"):
        return addr
    return "enc:" + base64.b64encode(addr[::-1].encode()).decode()


def main():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ROOT / "frontend", DIST, ignore=shutil.ignore_patterns("admin"))
    shutil.copytree(ROOT / "backend" / "uploads", DIST / "uploads", ignore=shutil.ignore_patterns(".gitkeep"))
    src = DATA / "content.json"
    if not src.exists():
        src = DATA / "seed_content.json"
    content = json.loads(src.read_text(encoding="utf-8"))
    content.pop("internalLinks", None)
    for m in content.get("members", []):
        m["email"] = mask(m.get("email"))
    content.get("contact", {})["email"] = mask(content.get("contact", {}).get("email"))
    (DIST / "content.json").write_text(json.dumps(content, ensure_ascii=False), encoding="utf-8")
    (DIST / ".nojekyll").write_text("")
    print(f"Built static site in {DIST} from {src.name}")


if __name__ == "__main__":
    main()
