"""Build an A2OJ ladders sheet: the eleven Codeforces rating ladders, or their eleven "Extra" ladders.

usage: python3 -I scripts/build-a2oj.py <ladder-pages-dir> main  data/sheets/a2oj-ladders.json
       python3 -I scripts/build-a2oj.py <ladder-pages-dir> extra data/sheets/a2oj-extra.json

main is ladders 11..21 (100 problems each), extra is ladders 22..32 (200 each). A2OJ (a2oj.com) is
offline. Its static pages survive in a clone at
https://earthshakira.github.io/a2oj-clientside/server/Ladder<id>.html; download the ladders from
there into one folder first. Each ladder is meant for users whose Codeforces rating is in its range;
problems keep the ladder's order. Names, ratings and tags come from Codeforces
(https://codeforces.com/api/problemset.problems, one request), since A2OJ's copies are from 2017.
"""
import html
import json
import os
import re
import sys
import urllib.request

API = "https://codeforces.com/api/problemset.problems"

# Step titles: the Codeforces rating of the users each ladder is for.
RANGES = [
    "rating < 1300",
    "rating 1300–1399",
    "rating 1400–1499",
    "rating 1500–1599",
    "rating 1600–1699",
    "rating 1700–1799",
    "rating 1800–1899",
    "rating 1900–1999",
    "rating 2000–2099",
    "rating 2100–2199",
    "rating 2200+",
]
# Which ladders, how many problems each, and the sheet name.
SETS = {
    "main": (dict(zip(range(11, 22), RANGES)), 100, "A2OJ Ladders"),
    "extra": (dict(zip(range(22, 33), RANGES)), 200, "A2OJ Extra"),
}

ROW = re.compile(
    r'<td>(\d+)</td>\s*<td><a href="https?://codeforces\.com/problemset/problem/(\d+)/([A-Z]\d?)"[^>]*>([^<]*)</a></td>'
    r"\s*<td>([^<]*)</td>\s*<td>(\d+)</td>"
)


def main(src, which, out):
    ladders, size, sheet_name = SETS[which]
    req = urllib.request.Request(API, headers={"User-Agent": "all-ac-sheet-builder/0.1"})
    api = json.load(urllib.request.urlopen(req, timeout=60))
    if api.get("status") != "OK":
        raise SystemExit(f"Codeforces API error: {api.get('comment')}")
    by_id = {f"{p['contestId']}{p['index']}": p for p in api["result"]["problems"] if "contestId" in p}

    steps, n, missing, unrated, seen, repeats = [], 0, [], [], {}, []
    for step, (ladder, title) in enumerate(ladders.items(), 1):
        page = open(os.path.join(src, f"Ladder{ladder}.html"), encoding="utf-8").read()
        rows_in = ROW.findall(page)
        if [int(r[0]) for r in rows_in] != list(range(1, size + 1)):
            raise SystemExit(f"Ladder{ladder}.html: expected rows 1..{size}, found {len(rows_in)}")
        rows = []
        for _, contest, index, a2oj_name, judge, level in rows_in:
            if judge.strip() != "Codeforces":
                raise SystemExit(f"Ladder{ladder}.html: unexpected judge {judge!r}")
            n += 1
            pid = f"{contest}{index}"
            p = by_id.get(pid)
            if not p:
                missing.append(pid)
            elif p.get("rating") is None:
                unrated.append(pid)
            if pid in seen:
                repeats.append(f"{pid} (ladders {seen[pid]} and {ladder})")
            seen.setdefault(pid, ladder)
            rows.append(
                {
                    "n": n,
                    "name": p["name"] if p else html.unescape(a2oj_name).strip(),
                    "difficulty": "",
                    "rating": p.get("rating") if p else None,
                    "a2ojLevel": int(level),
                    "tags": p.get("tags", []) if p else [],
                    "practice": f"https://codeforces.com/problemset/problem/{contest}/{index}",
                    "article": None,
                    "video": None,
                }
            )
        steps.append({"n": step, "title": title, "sections": [{"title": title, "problems": rows}]})

    json.dump({"sheet": sheet_name, "total": n, "steps": steps}, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"{n} problems in {len(steps)} ladders")
    print("not found on codeforces:", missing or "none")
    print(f"no codeforces rating: {len(unrated)}", unrated[:20])
    print(f"in more than one ladder: {len(repeats)}", repeats[:20])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
