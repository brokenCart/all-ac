"""Parse the Striver A2Z xlsx (stdlib only) into structured JSON.

usage: python3 -I scripts/parse-striver.py <xlsx> <out.json>
"""
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}
REL_NS = "{http://schemas.openxmlformats.org/package/2006/relationships}"

# Practice links the sheet has under an address LeetCode has since renamed. Problems are keyed by link,
# so when adding one, add its old key to RENAMED_KEYS in lib/store.ts to keep saved ticks.
RENAMED = {
    "https://leetcode.com/problems/coin-change-2/": "https://leetcode.com/problems/coin-change-ii/",
    "https://leetcode.com/problems/implement-strstr/": "https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/",
}


def col_of(ref):
    return re.match(r"[A-Z]+", ref).group(0)


def row_of(ref):
    return int(re.search(r"\d+", ref).group(0))


def main(path, out):
    z = zipfile.ZipFile(path)
    shared = []
    sroot = ET.fromstring(z.read("xl/sharedStrings.xml"))
    for si in sroot.findall("m:si", NS):
        shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))

    rels = {}
    rroot = ET.fromstring(z.read("xl/worksheets/_rels/sheet1.xml.rels"))
    for rel in rroot.findall(f"{REL_NS}Relationship"):
        rels[rel.get("Id")] = rel.get("Target")

    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    links = {}
    for h in sheet.iter(f"{{{NS['m']}}}hyperlink"):
        rid = h.get(f"{{{NS['r']}}}id")
        if rid in rels:
            links[h.get("ref")] = rels[rid]

    rows = {}
    for c in sheet.iter(f"{{{NS['m']}}}c"):
        ref = c.get("r")
        v = c.find("m:v", NS)
        isv = c.find("m:is", NS)
        val = None
        if c.get("t") == "s" and v is not None:
            val = shared[int(v.text)]
        elif c.get("t") == "inlineStr" and isv is not None:
            val = "".join(t.text or "" for t in isv.iter(f"{{{NS['m']}}}t"))
        elif v is not None:
            val = v.text
        rows.setdefault(row_of(ref), {})[col_of(ref)] = (val, links.get(ref))

    steps = []
    step = None
    section = None
    for r in sorted(rows):
        cells = rows[r]
        a = (cells.get("A") or (None, None))[0]
        b = (cells.get("B") or (None, None))[0]
        if a is None:
            continue
        a = str(a).strip()
        if a.startswith("Step "):
            m = re.match(r"Step (\d+):\s*(.*)", a)
            step = {"n": int(m.group(1)), "title": m.group(2).strip(), "sections": []}
            steps.append(step)
            section = None
            continue
        if a == "No." or a.startswith("STRIVER") or "Done |" in a:
            continue
        if re.match(r"^\d+(\.0)?$", a) and b:
            def link(col):
                cell = cells.get(col)
                return cell[1] if cell else None

            practice = link("I")
            prob = {
                "n": int(float(a)),
                "name": str(b).strip(),
                "difficulty": (str((cells.get("C") or ("", None))[0] or "").strip().capitalize() or "Easy"),
                "article": link("G"),
                "video": link("H"),
                "practice": RENAMED.get(practice, practice),
            }
            if section is None:
                section = {"title": "Problems", "problems": []}
                step["sections"].append(section)
            section["problems"].append(prob)
            continue
        if b is None and step is not None:
            section = {"title": a, "problems": []}
            step["sections"].append(section)

    total = sum(len(s["problems"]) for st in steps for s in st["sections"])
    json.dump({"sheet": "Striver A2Z DSA Sheet", "total": total, "steps": steps}, open(out, "w"), indent=1)
    print("steps", len(steps), "problems", total)
    for st in steps:
        print(st["n"], st["title"], sum(len(s["problems"]) for s in st["sections"]), len(st["sections"]))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
