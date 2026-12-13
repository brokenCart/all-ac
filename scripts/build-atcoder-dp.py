"""Build data/sheets/atcoder-dp.json from AtCoder's Educational DP Contest task list.

usage: python3 -I scripts/build-atcoder-dp.py data/sheets/atcoder-dp.json

26 tasks, A–Z, one step. The contest has no difficulty labels (tasks get harder roughly in order),
so the sheet is unlevelled.
"""
import html
import json
import re
import sys
import urllib.request

URL = "https://atcoder.jp/contests/dp/tasks"


def main(out):
    req = urllib.request.Request(URL, headers={"User-Agent": "all-ac-sheet-builder/0.1"})
    page = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
    seen, rows = set(), []
    for slug, label in re.findall(r'href="/contests/dp/tasks/(dp_[a-z])">([^<]+)<', page):
        if slug in seen or len(label.strip()) == 1:  # each task links twice: its letter, then its name
            continue
        seen.add(slug)
        rows.append(
            {
                "n": len(rows) + 1,
                "name": f"{slug[-1].upper()} · {html.unescape(label).strip()}",
                "difficulty": "",
                "practice": f"https://atcoder.jp/contests/dp/tasks/{slug}",
                "article": None,
                "video": None,
            }
        )
    steps = [{"n": 1, "title": "educational dp contest", "sections": [{"title": "tasks a–z", "problems": rows}]}]
    json.dump({"sheet": "AtCoder DP", "total": len(rows), "steps": steps}, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"{len(rows)} tasks:", ", ".join(r["name"] for r in rows))


if __name__ == "__main__":
    main(sys.argv[1])
