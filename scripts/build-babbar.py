"""Build data/sheets/love-babbar-450.json from Love Babbar's DSA Cracker spreadsheet (stdlib only).

usage: python3 -I scripts/build-babbar.py <FINAL450.xlsx> data/sheets/love-babbar-450.json

The spreadsheet gives the problems, topics and order. Many of its links are years old, so links come
from GeeksforGeeks' own page for the same sheet, which keeps a current article and practice link per
problem and also spells the names right. Rows are paired by topic and name. Per problem:

  practice  LeetCode when the problem is there under the same rules (LEETCODE below, or the
            spreadsheet's own link), so it is shared with other sheets; else GeeksforGeeks'
            practice link, else the spreadsheet's own problem link
  article   GeeksforGeeks' article, else the spreadsheet's link when that is a write-up

The sheet has no difficulty levels; problems it marks "[IMP]" are tagged "important". Practice and
article links are checked; dead ones are replaced by the next best, and printed.
"""
import difflib
import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from concurrent.futures import ThreadPoolExecutor

GFG_PAGE = "https://www.geeksforgeeks.org/dsa/dsa-sheet-by-love-babbar/"
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0 Safari/537.36"}
M = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

# Pages that host the problem itself, as opposed to a write-up.
PROBLEM_PAGE = re.compile(
    r"leetcode\.com/problems/|geeksforgeeks\.org/problems/|spoj\.com/problems/"
    r"|hackerrank\.com/challenges/|hackerearth\.com/(?:.*/)?(?:practice-problems|problem)/"
)

# Problem pages that are gone, and where the same problem is now.
MOVED = {
    "https://www.hackerearth.com/practice/algorithms/searching/binary-search/practice-problems/algorithm/bishu-and-soldiers/": "https://www.hackerearth.com/problem/algorithm/bishu-and-soldiers-227/",
    "https://www.geeksforgeeks.org/problems/stack-using-two-queues/1": "https://leetcode.com/problems/implement-stack-using-queues/",
}

# Rows whose practice link, on GeeksforGeeks' page or in the spreadsheet, opens a different problem:
# the right page by row number, or None when there isn't one. Found by comparing each linked page's
# title with the row's name.
GFG = "https://www.geeksforgeeks.org/problems/"
CORRECTIONS = {
    1: GFG + "reverse-an-array/1",  # was reverse a string
    26: GFG + "buy-and-sell-a-share-at-most-twice/1",  # was at most k times
    46: None,  # was common elements of three sorted arrays
    75: None,  # was first repeated character
    84: GFG + "recursively-remove-all-adjacent-duplicates0744/1",  # was collapse runs to one character
    93: GFG + "square-root/1",  # was count perfect squares
    94: GFG + "find-minimum-and-maximum-element-in-an-array4428/1",  # was middle of three
    122: "https://www.spoj.com/problems/SUBSUMS/",  # was count inversions
    224: GFG + "-minimum-number-of-coins4426/1",  # was choose and swap
    236: None,  # was maximum product subset
    261: GFG + "subset-sum-problem-1611555638/1",  # was partition equal subset sum
    331: GFG + "depth-first-traversal-for-a-graph/1",  # was detect a cycle
    349: GFG + "distance-from-the-source-bellman-ford-algorithm/1",  # was negative weight cycle
    386: GFG + "subset-sum-problem-1611555638/1",  # was partition equal subset sum
    398: None,  # was subarrays, not subsequences
    402: "https://leetcode.com/problems/maximum-length-of-pair-chain/",  # was sum except first and last
    405: GFG + "minimum-cost-path3833/1",  # was maximum path sum
    423: GFG + "weighted-job-scheduling/1",  # was job sequencing
    426: GFG + "buy-and-sell-a-share-at-most-twice/1",  # was at most k times
    447: None,  # was square root
}

# Rows that are the same problem as a LeetCode one in Striver A2Z or NeetCode 150, by row number. They
# link there so that one tick counts in all of them. Paired by hand from both statements; left out are
# lookalikes with other rules: 127 (reverses the leftover group too), 135 (highest digit first) and
# 344 (islands join diagonally).
LEETCODE = {
    4: "sort-colors",
    8: "maximum-subarray",
    10: "jump-game-ii",
    13: "maximum-subarray",
    23: "maximum-product-subarray",
    24: "longest-consecutive-sequence",
    26: "best-time-to-buy-and-sell-stock-iii",
    29: "trapping-rain-water",
    36: "median-of-two-sorted-arrays",
    37: "spiral-matrix",
    42: "maximal-rectangle",
    44: "rotate-image",
    51: "rotate-string",
    54: "longest-palindromic-substring",
    60: "edit-distance",
    62: "valid-parentheses",
    63: "word-break",
    72: "roman-to-integer",
    77: "longest-common-subsequence",
    82: "group-anagrams",
    83: "minimum-window-substring",
    85: "wildcard-matching",
    88: "isomorphic-strings",
    90: "find-first-and-last-position-of-element-in-sorted-array",
    97: "majority-element",
    100: "4sum",
    101: "house-robber",
    105: "product-of-array-except-self",
    111: "find-minimum-in-rotated-sorted-array",
    126: "reverse-linked-list",
    128: "linked-list-cycle",
    130: "linked-list-cycle-ii",
    137: "intersection-of-two-linked-lists",
    138: "sort-list",
    143: "palindrome-linked-list",
    155: "copy-list-with-random-pointer",
    156: "merge-k-sorted-lists",
    162: "binary-tree-level-order-traversal",
    164: "maximum-depth-of-binary-tree",
    165: "diameter-of-binary-tree",
    166: "invert-binary-tree",
    167: "binary-tree-inorder-traversal",
    168: "binary-tree-preorder-traversal",
    169: "binary-tree-postorder-traversal",
    171: "binary-tree-right-side-view",
    174: "binary-tree-zigzag-level-order-traversal",
    175: "balanced-binary-tree",
    177: "boundary-of-binary-tree",
    181: "construct-binary-tree-from-preorder-and-inorder-traversal",
    188: "graph-valid-tree",
    192: "lowest-common-ancestor-of-a-binary-tree",
    197: "search-in-a-binary-search-tree",
    201: "validate-binary-search-tree",
    203: "lowest-common-ancestor-of-a-binary-search-tree",
    204: "construct-binary-search-tree-from-preorder-traversal",
    209: "kth-smallest-element-in-a-bst",
    255: "n-queens",
    258: "sudoku-solver",
    260: "palindrome-partitioning",
    265: "combination-sum",
    278: "valid-parentheses",
    280: "min-stack",
    282: "find-the-celebrity",
    284: "evaluate-reverse-polish-notation",
    288: "merge-intervals",
    289: "largest-rectangle-in-histogram",
    295: "implement-queue-using-stacks",
    298: "lru-cache",
    302: "gas-station",
    303: "rotting-oranges",
    304: "01-matrix",
    313: "sliding-window-maximum",
    320: "merge-k-sorted-lists",
    322: "find-median-from-data-stream",
    343: "course-schedule",
    345: "alien-dictionary",
    354: "critical-connections-in-a-network",
    356: "is-graph-bipartite",
    373: "implement-trie-prefix-tree",
    379: "coin-change-ii",
    385: "edit-distance",
    392: "longest-common-subsequence",
    394: "longest-increasing-subsequence",
    407: "jump-game-ii",
    413: "maximum-subarray",
    416: "word-break",
    418: "partition-equal-subset-sum",
    419: "longest-palindromic-subsequence",
    426: "best-time-to-buy-and-sell-stock-iii",
    429: "palindrome-partitioning-ii",
    436: "best-time-to-buy-and-sell-stock-iv",
    437: "interleaving-string",
    439: "number-of-1-bits",
    441: "minimum-bit-flips-to-convert-number",
    443: "power-of-two",
    446: "divide-two-integers",
    448: "subsets",
}

# "[V.IMP]", "[ Very Imp]", "[V>V>V>V IMP ]": the sheet's marks for problems to prioritise.
IMPORTANT = re.compile(r"\s*\[[^\]]*imp[^\]]*\]", re.I)


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def topic_key(s):
    return norm(s.lower().replace("&", "").replace(" and ", " ")).rstrip("s")


def clean_name(s):
    return re.sub(r"\s+", " ", s).strip().rstrip(":.").strip()


def clean_url(url):
    if not url:
        return None
    url = html.unescape(url).split("#:~:text")[0].split("?utm_")[0].strip()
    url = re.sub(r"(leetcode\.com/problems/[^/]+/).*", r"\1", url)
    # practice.geeksforgeeks.org/problems/<slug>/0 now lives at www.geeksforgeeks.org/problems/<slug>/1
    url = re.sub(r"https?://practice\.geeksforgeeks\.org/problems/([^/]+).*", r"https://www.geeksforgeeks.org/problems/\1/1", url)
    return MOVED.get(url, url)


def read_spreadsheet(path):
    """[(topic, name, url or None)] in sheet order."""
    z = zipfile.ZipFile(path)
    shared = ["".join(t.text or "" for t in si.iter(M + "t")) for si in ET.fromstring(z.read("xl/sharedStrings.xml"))]
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/worksheets/_rels/sheet1.xml.rels"))}
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    links = {h.get("ref"): rels.get(h.get(R + "id")) for h in sheet.iter(M + "hyperlink")}
    out = []
    for row in sheet.iter(M + "row"):
        cells = {}
        for c in row.iter(M + "c"):
            v = c.find(M + "v")
            if v is not None:
                cells[re.match("[A-Z]+", c.get("r"))[0]] = shared[int(v.text)] if c.get("t") == "s" else v.text
        topic, name = cells.get("A", "").strip(), cells.get("B", "").strip()
        if topic and name and topic != "Topic:":
            out.append((topic, name, links.get(f"B{row.get('r')}")))
    return out


def read_gfg(page):
    """{topic key: [(name, article, practice)]}: one table per topic, each under its heading."""
    text = lambda x: clean_name(html.unescape(re.sub(r"<[^>]+>", "", x)))
    topics, pos = {}, 0
    for m in re.finditer(r"<table.*?</table>", page, re.S):
        headings = re.findall(r"<h[1-6][^>]*>(.*?)</h[1-6]>", page[pos : m.start()], re.S)
        pos = m.end()
        rows = []
        for tr in re.findall(r"<tr.*?</tr>", m[0], re.S):
            cells = re.findall(r"<td.*?</td>", tr, re.S)
            if len(cells) == 3:
                urls = [(re.findall(r'href="([^"]+)"', c) or [None])[0] for c in cells[1:]]
                rows.append((text(cells[0]), clean_url(urls[0]), clean_url(urls[1])))
        if headings and rows:
            topics[topic_key(text(headings[-1]))] = rows
    return topics


def pair(names, rows):
    """Match spreadsheet names to GeeksforGeeks rows: same name first, then the closest spelling."""
    left, got = list(rows), {}
    for i, name in enumerate(names):
        hit = next((r for r in left if norm(r[0]) == norm(name)), None)
        if hit:
            got[i] = hit
            left.remove(hit)
    for i, name in enumerate(names):
        if i in got or not left:
            continue
        best = max(left, key=lambda r: difflib.SequenceMatcher(None, norm(r[0]), norm(name)).ratio())
        if difflib.SequenceMatcher(None, norm(best[0]), norm(name)).ratio() > 0.7:
            got[i] = best
            left.remove(best)
    missing = [i for i in range(len(names)) if i not in got]
    if len(missing) == len(left) == 1:  # "Reverse the array" / "Reverse an Array/String"
        got[missing[0]] = left.pop()
    return got, left


def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25)


def is_dead(url):
    """True only when the page is certainly gone: sites that block scripts (403) count as live."""
    # GeeksforGeeks answers 200 for any problem slug; its API answers 404 for ones that don't exist.
    slug = re.search(r"geeksforgeeks\.org/problems/([^/]+)", url)
    probe = f"https://practiceapi.geeksforgeeks.org/api/latest/problems/{slug[1]}/" if slug else url
    for attempt in range(3):
        try:
            with fetch(probe) as r:
                # HackerEarth sends problems it no longer has to its practice index.
                return "hackerearth.com" in url and r.geturl().rstrip("/").endswith("/practice")
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return True
            if e.code != 429 and e.code < 500:
                return False
        except Exception:
            pass
        time.sleep(1 + attempt)
    print(f"could not check: {url}")
    return False


def find_dead(urls):
    """Check each host's links side by side, a few at a time per host."""
    hosts = {}
    for u in urls:
        hosts.setdefault("gfg-api" if "geeksforgeeks.org/problems/" in u else u.split("/")[2], []).append(u)
    pools = [(us, ThreadPoolExecutor(12)) for us in hosts.values()]
    checks = [(us, pool.map(is_dead, us)) for us, pool in pools]
    return {u for us, results in checks for u, gone in zip(us, results) if gone}


def main(src, out):
    sheet = read_spreadsheet(src)
    gfg = read_gfg(fetch(GFG_PAGE).read().decode("utf-8", "ignore"))

    topics = {}
    for topic, name, url in sheet:
        topics.setdefault(topic, []).append((name, clean_url(url)))

    steps, n = [], 0
    for i, (topic, rows) in enumerate(topics.items(), 1):
        got, unused = pair([name for name, _ in rows], gfg.get(topic_key(topic), []))
        for r in unused:
            print(f"{topic}: GeeksforGeeks row not in the spreadsheet: {r[0]}")
        problems = []
        for j, (name, own) in enumerate(rows):
            n += 1
            gname, article, practice = got.get(j, (None, None, None))
            if j not in got:
                print(f"{topic}: not on GeeksforGeeks' page: {name}")
            # Candidates, best first; the first one that still works is used.
            found = list(dict.fromkeys(u for u in (practice, article, own) if u))
            pages = [u for u in found if PROBLEM_PAGE.search(u)]
            pages.sort(key=lambda u: "leetcode.com" not in u)
            writeups = [u for u in found if not PROBLEM_PAGE.search(u) and "1drv.ms" not in u]
            if n in CORRECTIONS:
                pages = [CORRECTIONS[n]] if CORRECTIONS[n] else []
            if n in LEETCODE:
                pages.insert(0, f"https://leetcode.com/problems/{LEETCODE[n]}/")
            title = gname or name
            problems.append(
                {
                    "n": n,
                    "name": clean_name(IMPORTANT.sub("", title)),
                    "difficulty": "",
                    "tags": ["important"] if IMPORTANT.search(title) else [],
                    "practice": pages,
                    "article": writeups,
                    "video": None,
                }
            )
        steps.append({"n": i, "title": topic, "sections": [{"title": topic, "problems": problems}]})

    every = [p for st in steps for p in st["sections"][0]["problems"]]
    # Check first choices, then the next choice wherever one was dead.
    gone, checked = set(), set()
    while True:
        firsts = {next((u for u in p[k] if u not in gone), None) for p in every for k in ("practice", "article")}
        todo = firsts - checked - {None}
        if not todo:
            break
        gone |= find_dead(sorted(todo))
        checked |= todo
    for p in every:
        for k in ("practice", "article"):
            live = [u for u in p[k] if u not in gone]
            for u in p[k]:
                if u in gone:
                    print(f"dead {k}: {p['n']} {p['name']}: {u} -> {live[0] if live else None}")
            p[k] = live[0] if live else None

    with open(out, "w") as f:
        json.dump({"sheet": "Love Babbar 450", "source": GFG_PAGE, "total": n, "steps": steps}, f, indent=1)
    print(f"{n} problems in {len(steps)} topics; {sum(1 for p in every if p['practice'])} with a practice link, "
          f"{sum(1 for p in every if p['article'])} with an article")
    for p in every:
        if not p["practice"] and not p["article"]:
            print(f"no link: {p['n']} {p['name']}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
