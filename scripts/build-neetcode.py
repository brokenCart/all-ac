"""Build data/sheets/neetcode-150.json from NeetCode's public problem list.

usage: python3 -I scripts/build-neetcode.py data/sheets/neetcode-150.json

Source: https://github.com/neetcode-gh/leetcode (.problemSiteData.json), the list neetcode.io itself uses.
Steps are NeetCode's patterns in roadmap order; each problem links to LeetCode, NeetCode's video,
and NeetCode's written solution page (checked to exist).
"""
import json
import sys
import time
import urllib.request
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor

SRC = "https://raw.githubusercontent.com/neetcode-gh/leetcode/main/.problemSiteData.json"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0 Safari/537.36"}


def solution_page(slug):
    url = f"https://neetcode.io/solutions/{slug}"
    for attempt in range(3):
        try:
            body = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read(60000).decode("utf-8", "ignore")
            # The site answers 200 for any path; a real solution page has its own title.
            return url if "Solution" in body.split("<title>", 1)[-1].split("</title>", 1)[0] else None
        except Exception:
            time.sleep(2 * (attempt + 1))
    return None


def main(out):
    data = json.load(urllib.request.urlopen(urllib.request.Request(SRC, headers=UA), timeout=60))
    problems = [p for p in data if p.get("neetcode150")]
    slugs = [p["link"].strip("/") for p in problems]
    with ThreadPoolExecutor(3) as ex:
        articles = dict(zip(slugs, ex.map(solution_page, slugs)))

    steps = OrderedDict()
    for p in problems:
        steps.setdefault(p["pattern"], []).append(p)
    out_steps, n = [], 0
    for i, (pattern, ps) in enumerate(steps.items(), 1):
        rows = []
        for p in ps:
            n += 1
            slug = p["link"].strip("/")
            rows.append(
                {
                    "n": n,
                    "name": p["problem"],
                    "difficulty": p["difficulty"],
                    "practice": f"https://leetcode.com/problems/{slug}/",
                    "video": f"https://www.youtube.com/watch?v={p['video']}" if p.get("video") else None,
                    "article": articles.get(slug),
                    "blind75": bool(p.get("blind75")),
                }
            )
        out_steps.append({"n": i, "title": pattern, "sections": [{"title": pattern, "problems": rows}]})
    json.dump({"sheet": "NeetCode 150", "source": SRC, "total": n, "steps": out_steps}, open(out, "w"), indent=1)
    missing = [s for s, a in articles.items() if not a]
    print(f"{n} problems in {len(out_steps)} patterns; solution pages found for {n - len(missing)}")
    if missing:
        print("no solution page:", ", ".join(missing))


if __name__ == "__main__":
    main(sys.argv[1])
