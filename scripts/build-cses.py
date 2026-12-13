"""Build data/sheets/cses.json from the CSES Problem Set list (https://cses.fi/problemset/).

usage: python3 -I scripts/build-cses.py data/sheets/cses.json

One step per CSES category, problems in CSES order. CSES has no difficulty labels, so the sheet is
unlevelled.
"""
import html
import json
import re
import sys
import urllib.request

URL = "https://cses.fi/problemset/"


def main(out):
    req = urllib.request.Request(URL, headers={"User-Agent": "all-ac-sheet-builder/0.1"})
    page = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
    steps, n = [], 0
    for title, body in re.findall(r"<h2>([^<]+)</h2>\s*<ul class=\"task-list\">(.*?)</ul>", page, re.S):
        title = html.unescape(title).strip()
        if title == "General":
            continue
        rows = []
        for tid, name in re.findall(r'href="/problemset/task/(\d+)/?">([^<]+)</a>', body):
            n += 1
            rows.append(
                {
                    "n": n,
                    "name": html.unescape(name).strip(),
                    "difficulty": "",
                    "practice": f"https://cses.fi/problemset/task/{tid}",
                    "article": None,
                    "video": None,
                }
            )
        steps.append({"n": len(steps) + 1, "title": title, "sections": [{"title": title, "problems": rows}]})
    json.dump({"sheet": "CSES Problem Set", "total": n, "steps": steps}, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"{n} problems in {len(steps)} categories")
    for s in steps:
        print(f"  {len(s['sections'][0]['problems']):3d}  {s['title']}")


if __name__ == "__main__":
    main(sys.argv[1])
