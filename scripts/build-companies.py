"""Build data/companies/lists.json: every LeetCode problem each company asks.

usage: python3 -I scripts/build-companies.py data/companies/lists.json

Source: https://github.com/liquidslr/leetcode-company-wise-problems, one folder of CSVs per company.
Each company gets its whole all-time list, most asked first; the source's shorter windows are nearly
empty for most companies.

To add a company, append its folder name to COMPANIES, rebuild, and run scripts/split-sheets.mjs. If
the source has newer commits, update UPDATED too.
"""
import csv
import io
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

REPO = "https://github.com/liquidslr/leetcode-company-wise-problems"
RAW = "https://raw.githubusercontent.com/liquidslr/leetcode-company-wise-problems/main/{}/5.%20All.csv"
# When the source last changed its lists (the last commit to its "5. All.csv" files; its readme's date is old).
UPDATED = "2026-12-20"

# The source's folder names, in the order the page shows them. All hire software engineers in India.
COMPANIES = [
    "Google",
    "Amazon",
    "Microsoft",
    "Apple",
    "Uber",
    "LinkedIn",
    "Adobe",
    "Salesforce",
    "Oracle",
    "IBM",
    "Atlassian",
    "Nvidia",
    "Visa",
    "Snowflake",
    "PayPal",
    "Cisco",
    "Palo Alto Networks",
    "eBay",
    "Nutanix",
    "Expedia",
    "ServiceNow",
    "Intuit",
    "Qualcomm",
    "Samsung",
    "Rubrik",
    "Databricks",
    "Rippling",
    "Stripe",
    "Goldman Sachs",
    "Morgan Stanley",
    "American Express",
    "DE Shaw",
    "Zoho",
    "Flipkart",
    "Walmart Labs",
    "PhonePe",
    "Paytm",
    "Sprinklr",
    "Media.net",
    "Meesho",
    "Zomato",
    "Swiggy",
]


def all_time(company):
    url = RAW.format(urllib.parse.quote(company))
    text = urllib.request.urlopen(url, timeout=60).read().decode("utf-8-sig")
    rows = sorted(csv.DictReader(io.StringIO(text)), key=lambda r: -float(r["Frequency"]))
    if not rows:
        sys.exit(f"no problems for {company}")
    return rows


def main(out):
    companies, slugs = [], set()
    with ThreadPoolExecutor(8) as ex:
        lists = list(ex.map(all_time, COMPANIES))
    for company, asked in zip(COMPANIES, lists):
        problems = []
        for r in asked:
            slug = re.search(r"leetcode\.com/problems/([a-z0-9-]+)", r["Link"]).group(1)
            slugs.add(slug)
            problems.append(
                {
                    "name": r["Title"].strip(),
                    "difficulty": r["Difficulty"].capitalize(),
                    "tags": [t.strip() for t in r["Topics"].split(",") if t.strip()],
                    "practice": f"https://leetcode.com/problems/{slug}/",
                    "frequency": float(r["Frequency"]),
                }
            )
        companies.append({"id": company.lower().replace(" ", "-"), "name": company, "problems": problems})
        print(f"{company}: {len(problems)}")
    with open(out, "w") as f:
        json.dump({"source": REPO, "updated": UPDATED, "companies": companies}, f, indent=1)
        f.write("\n")
    print(f"{sum(len(c['problems']) for c in companies)} entries, {len(slugs)} distinct problems, {len(companies)} companies")


if __name__ == "__main__":
    main(sys.argv[1])
