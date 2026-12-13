"""Build a Codeforces EDU course sheet (https://codeforces.com/edu/courses).

usage: python3 -I scripts/build-cf-edu.py <cookie-file> <course> <out.json>
  course 2: ITMO Academy pilot course  -> data/sheets/cf-edu-itmo.json
  course 3: Community Course           -> data/sheets/cf-edu-community.json

EDU pages are only shown to signed-in users who have joined the course, so the first argument is a
file holding the Cookie header of a signed-in codeforces.com session (`name=value; name=value`).

One step per lesson, one section per lesson step, problems in practice order. Some lessons are only
listed in the Russian interface, so lessons come from the Russian course page and names from the
English pages where Codeforces has them. EDU has no difficulty labels, so the sheet is unlevelled.
"""
import html
import json
import re
import sys
import time
import urllib.request

BASE = "https://codeforces.com"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
CYRILLIC = re.compile(r"[Ѐ-ӿ]")

# Lessons Codeforces lists only in Russian: their English titles from the lesson pages' own wording.
LESSON_TITLES = {
    (2, 3): "Z-function",
    (2, 8): "Introduction to Graph Theory",
    (3, 10): "Prefix Sums and Difference Arrays",
}

# Problems with only a Russian name: English translations, keyed (course, lesson, step, index).
NAMES = {
    (2, 3, 1, "A"): "Longest Palindromic Prefix - 1",
    (2, 3, 1, "B"): "Prefix and Suffix Substrings - 1",
    (2, 3, 1, "C"): "Substring Search with Wildcards in the Pattern",
    (2, 3, 1, "D"): "Number of Good Substrings - 1",
    (2, 3, 2, "B"): "Z-function of a Gray String",
    (2, 3, 2, "C"): "String by Z-function",
    (2, 3, 4, "A"): "Minimal Period of a String",
    (2, 3, 4, "B"): "Cyclic Shifts",
    (2, 3, 4, "C"): "Prefix Occurrences",
    (2, 3, 4, "D"): "Palindromic Prefix",
    (2, 3, 4, "F"): "Shortest Superstring",
    (2, 3, 4, "H"): "Sum of Lengths of Distinct Substrings",
    (2, 3, 4, "J"): "Cyclic Suffixes",
    (3, 10, 1, "A"): "Building Prefix Sums",
    (3, 10, 2, "A"): "Find the Sum on a Segment",
    (3, 10, 2, "B"): "Find the XOR on a Segment",
    (3, 10, 3, "A"): "Find the Sum on a Rectangle",
    (3, 10, 3, "B"): "Find the Sum in 5D",
    (3, 10, 4, "A"): "Add on a Segment",
    (3, 10, 4, "B"): "Add an Arithmetic Progression on a Segment",
    (3, 10, 4, "C"): "Add on a Rectangle",
    (3, 10, 4, "D"): "Pekora and Trampolines",
    (3, 10, 4, "G"): "Segment with Maximum Sum",
    (3, 10, 4, "H"): "High Mountains",
    (3, 10, 4, "I"): "Add and Sum",
    (3, 10, 4, "J"): "Designer Solution",
}


def fetch(cookie, path, locale):
    sep = "&" if "?" in path else "?"
    req = urllib.request.Request(f"{BASE}{path}{sep}locale={locale}", headers={"User-Agent": UA, "Cookie": cookie})
    time.sleep(1)  # be polite: Codeforces throttles bursts
    page = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
    if 'href="/enter?' in page or "/edu/course/" not in page:
        sys.exit(f"{path}: not signed in, or the account hasn't joined this course")
    return page


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def lessons(page, course):
    """[(lesson, title, [step, ...])] in course order, steps that have a practice page."""
    out = []
    for m in re.finditer(rf'href="/edu/course/{course}/lesson/(\d+)"[^>]*>(.*?)</a>', page, re.S):
        lesson = int(m.group(1))
        if any(l == lesson for l, _, _ in out):
            continue
        steps = sorted({int(s) for s in re.findall(rf"/edu/course/{course}/lesson/{lesson}/(\d+)/practice\"", page)})
        out.append((lesson, text(m.group(2)), steps))
    return out


def problems(page, course, lesson, step):
    rows, seen = [], set()
    pat = rf'href="/edu/course/{course}/lesson/{lesson}/{step}/practice/contest/(\d+)/problem/(\w+)"[^>]*>(.*?)</a>'
    for contest, index, label in re.findall(pat, page, re.S):
        label = text(label)
        if (contest, index) in seen or label == index:  # each problem links twice: its letter, then its name
            continue
        seen.add((contest, index))
        rows.append((contest, index, label))
    return rows


def main(cookie_file, course, out):
    cookie = open(cookie_file).read().strip()
    course = int(course)
    en_titles = {l: t for l, t, _ in lessons(fetch(cookie, f"/edu/course/{course}", "en"), course)}
    ru_page = fetch(cookie, f"/edu/course/{course}", "ru")
    title = text(re.search(rf'href="/edu/course/{course}"[^>]*>(.*?)</a>', fetch(cookie, f"/edu/course/{course}", "en"), re.S).group(1))
    steps, n, russian = [], 0, []
    for lesson, ru_title, lesson_steps in lessons(ru_page, course):
        sections = []
        for step in lesson_steps:
            path = f"/edu/course/{course}/lesson/{lesson}/{step}/practice"
            rows = []
            for contest, index, name in problems(fetch(cookie, path, "en"), course, lesson, step):
                n += 1
                name = NAMES.get((course, lesson, step, index), name)
                if CYRILLIC.search(name):
                    russian.append(f"{lesson}/{step}/{index} {name}")
                rows.append(
                    {
                        "n": n,
                        "name": f"{index} · {name}",
                        "difficulty": "",
                        "practice": f"{BASE}{path}/contest/{contest}/problem/{index}",
                        "article": f"{BASE}/edu/course/{course}/lesson/{lesson}/{step}",
                        "video": None,
                    }
                )
            if rows:
                sections.append({"title": f"step {step}", "problems": rows})
        if sections:
            name = en_titles.get(lesson) or LESSON_TITLES.get((course, lesson)) or ru_title
            steps.append({"n": len(steps) + 1, "title": name, "sections": sections})
    json.dump({"sheet": title, "total": n, "steps": steps}, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"{title}: {n} problems in {len(steps)} lessons")
    for s in steps:
        print(f"  {sum(len(x['problems']) for x in s['sections']):3d}  {s['title']}")
    if russian:
        print(f"{len(russian)} problems have only a Russian name (add them to NAMES):", *russian, sep="\n  ")


if __name__ == "__main__":
    main(*sys.argv[1:])
