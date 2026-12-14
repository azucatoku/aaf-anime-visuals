"""Offline checks for the shareable instructions and reference dataset."""
import csv
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

base = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(base / "tools"))
from build_guide import guide

assert (base / "AI.md").read_text(encoding="utf-8") == guide()
for f in base.rglob("*.md"):
    for target in re.findall(r"\]\(([^)]+)\)", f.read_text(encoding="utf-8")):
        if not target.startswith(("http:", "https:", "#")):
            assert (f.parent / target).exists(), (f, target)

def rows(file):
    with (base / "examples/2026Q3" / file).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

works = rows("works.csv")
images = rows("images.csv")
assert len({x["aaf_id"] for x in works}) == len(works) == 86
assert len({x["SHA-256"] for x in images}) == len(images) == 196
assert sum(int(x["수록 파일 수"]) > 1 for x in works) == 59
assert len({x["aaf_id"] for x in images}) == 83
for w in works:
    group = [x for x in images if x["aaf_id"] == w["aaf_id"]]
    assert len(group) == int(w["수록 파일 수"])
    assert all(x["원제"] == w["원제"] for x in group)
for x in images:
    assert int(x["세로px"]) > int(x["가로px"]) > 0
    for k in ("발표·출처 페이지", "이미지 직접 링크"):
        u = urlsplit(x[k])
        assert u.scheme in ("http", "https") and u.hostname and not u.username
print("OK: single-file guide, local links, 86 works, 196 portrait image records")
