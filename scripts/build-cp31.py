"""Build data/sheets/cp-31.json from data/sheets/cp-31.source.txt using the Codeforces API.

usage: python3 -I scripts/build-cp31.py data/sheets/cp-31.source.txt data/sheets/cp-31.json

Steps are the sheet's ratings (800..1900), 31 problems each, in the sheet's order. Names, Codeforces
ratings and tags come from https://codeforces.com/api/problemset.problems (one request).
"""
import json
import re
import sys
import urllib.request

API = "https://codeforces.com/api/problemset.problems"


def main(src, out):
    lines = [l for l in open(src).read().splitlines() if l.strip() and not l.startswith("#")]
    sheet = [(int(r), ids.split()) for r, ids in (l.split(":", 1) for l in lines)]

    req = urllib.request.Request(API, headers={"User-Agent": "all-ac-sheet-builder/0.1"})
    api = json.load(urllib.request.urlopen(req, timeout=60))
    if api.get("status") != "OK":
        raise SystemExit(f"Codeforces API error: {api.get('comment')}")
    by_id = {f"{p['contestId']}{p['index']}": p for p in api["result"]["problems"] if "contestId" in p}

    steps, n, missing, off_rating = [], 0, [], []
    for i, (rating, ids) in enumerate(sheet, 1):
        rows = []
        for pid in ids:
            n += 1
            contest, index = re.match(r"(\d+)([A-Z]\d?)$", pid).groups()
            p = by_id.get(pid)
            if not p:
                missing.append(pid)
            elif p.get("rating") != rating:
                off_rating.append(f"{pid} sheet {rating} / codeforces {p.get('rating')}")
            rows.append(
                {
                    "n": n,
                    "name": p["name"] if p else pid,
                    "difficulty": "",
                    "rating": rating,
                    "cfRating": p.get("rating") if p else None,
                    "tags": p.get("tags", []) if p else [],
                    "practice": f"https://codeforces.com/problemset/problem/{contest}/{index}",
                    "article": None,
                    "video": None,
                }
            )
        steps.append({"n": i, "title": f"rating {rating}", "sections": [{"title": f"rating {rating}", "problems": rows}]})

    json.dump({"sheet": "CP-31", "total": n, "steps": steps}, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"{n} problems in {len(steps)} ratings")
    print("not found on codeforces:", missing or "none")
    print(f"sheet rating differs from codeforces rating: {len(off_rating)}")
    for x in off_rating[:20]:
        print("  ", x)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
