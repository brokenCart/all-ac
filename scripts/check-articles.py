"""Check and repair article links in a sheet, and attach an Internet Archive copy to each.

usage: python3 -I scripts/check-articles.py data/sheets/striver-a2z.json [--overrides data/sheets/striver-a2z.overrides.json]
       python3 -I scripts/check-articles.py data/sheets/striver-a2z.json --save-missing

--save-missing skips the full check: for every article that is live but has no archived copy, it looks
for an existing snapshot of the live page and otherwise asks the Internet Archive to save one
(Save Page Now). Saves run one at a time, slowly, because the Archive rate-limits anonymous saves.

For every problem with an article it records:
  articleOriginal  the URL the sheet shipped with (never overwritten once set)
  article          a working URL right now, or null
  articleKind      "article" (a write-up) or "practice" (takeUforward's problem page with editorial)
  articleArchive   a Wayback Machine snapshot of the original article, or null
  articleChecked   date of this check (YYYY-MM-DD)
  articleRelated   true when `article` is a related page chosen by hand (the original is gone)

Resolution order for `article`:
  1. a manual override (overrides file: {"<n>": {"article": url|null, "articleKind": ...,
     "articleArchive": url|null}})
  2. the original URL, if it still loads (after redirects, the final URL is stored)
  3. a takeUforward blog post whose slug equals the problem name or the old slug (from their sitemap)
  4. a takeUforward practice page whose slug equals the problem name
  5. nothing (the UI then offers the archived copy, if there is one)

Re-run whenever links rot. Requests are rate-limited and identify themselves.
"""
import datetime
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"}
ARCHIVE_UA = {"User-Agent": "all-ac-linkcheck/0.1"}
TODAY = datetime.date.today().isoformat()


def kebab(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def clean(url):
    # Some sheet cells carry a JSON blob after the URL; keep the URL part.
    return url.split("%22")[0].split('"')[0]


def fetch_ok(url):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25)
        r.read(2048)
        return r.geturl() if r.status == 200 else None
    except Exception:
        return None


def wayback(url):
    for variant in (url, url.rstrip("/") + "/", url.rstrip("/")):
        q = "https://archive.org/wayback/available?" + urllib.parse.urlencode({"url": variant, "timestamp": "20240601"})
        for attempt in range(3):
            try:
                r = json.load(urllib.request.urlopen(urllib.request.Request(q, headers=ARCHIVE_UA), timeout=40))
                snap = r.get("archived_snapshots", {}).get("closest")
                if snap and snap.get("status") == "200":
                    return snap["url"].replace("http://", "https://", 1)
                break
            except Exception:
                time.sleep(3 * (attempt + 1))
    return None


def save_page_now(url):
    """Ask the Wayback Machine to capture `url`. Returns the snapshot URL, or None."""
    for attempt in range(4):
        try:
            r = urllib.request.urlopen(
                urllib.request.Request("https://web.archive.org/save/" + url, headers=ARCHIVE_UA), timeout=180
            )
            final = r.geturl()
            loc = r.headers.get("Content-Location") or ""
            for cand in (final, "https://web.archive.org" + loc if loc.startswith("/web/") else ""):
                if re.search(r"/web/\d{14}", cand):
                    return cand.replace("http://", "https://", 1)
            time.sleep(10)
            return wayback_latest(url)
        except urllib.error.HTTPError as e:
            wait = 90 if e.code == 429 else 30
            print(f"    save {e.code}, waiting {wait}s")
            time.sleep(wait * (attempt + 1))
        except Exception as e:
            print(f"    save error {str(e)[:60]}, retrying")
            time.sleep(30 * (attempt + 1))
    return None


def wayback_latest(url):
    q = "https://archive.org/wayback/available?" + urllib.parse.urlencode({"url": url})
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request(q, headers=ARCHIVE_UA), timeout=40))
        snap = r.get("archived_snapshots", {}).get("closest")
        if snap and snap.get("status") == "200":
            return snap["url"].replace("http://", "https://", 1)
    except Exception:
        pass
    return None


def save_missing(path):
    data = json.load(open(path))
    problems = [p for st in data["steps"] for s in st["sections"] for p in s["problems"]]
    todo = [p for p in problems if p.get("article") and not p.get("articleArchive")]
    print(f"{len(todo)} live articles without an archived copy")
    for i, p in enumerate(todo, 1):
        snap = wayback_latest(p["article"])
        how = "found"
        if not snap:
            snap = save_page_now(p["article"])
            how = "saved"
            time.sleep(20)  # stay well under the anonymous save rate limit
        print(f"[{i}/{len(todo)}] #{p['n']} {p['name'][:40]}: {how if snap else 'FAILED'}")
        if snap:
            p["articleArchive"] = snap
            json.dump(data, open(path, "w"), indent=1, ensure_ascii=False)  # keep progress if interrupted
        time.sleep(3)
    left = [p for p in problems if p.get("article") and not p.get("articleArchive")]
    print(f"done. still without an archived copy: {len(left)}")
    for p in left:
        print(f"  #{p['n']} {p['name']}")


def sitemap():
    raw = urllib.request.urlopen(urllib.request.Request("https://takeuforward.org/sitemap.xml", headers=UA), timeout=40).read().decode()
    urls = re.findall(r"<loc>([^<]+)</loc>", raw)
    blogs, practice = {}, {}
    for u in urls:
        slug = u.rstrip("/").split("/")[-1].lower()
        if "/blogs/data-structure-and-algorithm/" in u:
            blogs.setdefault(slug, u)
        elif "/practice/dsa/" in u:
            practice.setdefault(slug, u)
    return blogs, practice


def main():
    path = sys.argv[1]
    if "--save-missing" in sys.argv:
        return save_missing(path)
    overrides = {}
    if "--overrides" in sys.argv:
        overrides = json.load(open(sys.argv[sys.argv.index("--overrides") + 1]))
    data = json.load(open(path))
    problems = [p for st in data["steps"] for s in st["sections"] for p in s["problems"]]
    blogs, practice = sitemap()
    print(f"sitemap: {len(blogs)} dsa blog posts, {len(practice)} practice pages")

    def resolve(p):
        if not p.get("articleOriginal") and p.get("article"):
            p["articleOriginal"] = clean(p["article"])
        original = p.get("articleOriginal")
        if not original:
            return p
        o = overrides.get(str(p["n"]), {})
        live, kind = None, "article"
        if "article" in o:
            live, kind = o["article"], o.get("articleKind", "article")
        else:
            live = fetch_ok(original)
            if not live:
                old_slug = original.rstrip("/").split("/")[-1].lower()
                for slug in (kebab(p["name"]), old_slug):
                    if slug in blogs:
                        live = blogs[slug]
                        break
            if not live and kebab(p["name"]) in practice:
                live, kind = practice[kebab(p["name"])], "practice"
        p["article"] = live
        p["articleKind"] = kind if live else None
        if o.get("articleRelated"):
            p["articleRelated"] = True  # closest current page, not the original article
        else:
            p.pop("articleRelated", None)
        p["articleArchive"] = o["articleArchive"] if "articleArchive" in o else wayback(original)
        p["articleChecked"] = TODAY
        return p

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(resolve, problems))

    json.dump(data, open(path, "w"), indent=1, ensure_ascii=False)
    with_orig = [p for p in problems if p.get("articleOriginal")]
    live = sum(1 for p in with_orig if p.get("article"))
    arch = sum(1 for p in with_orig if p.get("articleArchive"))
    none = [p for p in with_orig if not p.get("article") and not p.get("articleArchive")]
    print(f"articles: {len(with_orig)}  live: {live}  archived copy: {arch}  nothing: {len(none)}")
    for p in none:
        print(f"  #{p['n']} {p['name']}")


if __name__ == "__main__":
    main()
