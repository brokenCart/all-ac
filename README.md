# all ac

Track the DSA problems you've solved across sheets and platforms. Tick a problem once and it counts in
every sheet that lists it.

Sheets: Striver A2Z, NeetCode 150, CP-31, CSES Problem Set, AtCoder Educational DP Contest.

## Run locally

```sh
npm install
npm run dev        # http://localhost:3000
```

Progress is saved in the browser (localStorage).

## Sheet data

Each sheet is a JSON file in `data/sheets/`, registered in `lib/sheet.ts`. The scripts in `scripts/`
rebuild them from their sources:

| Sheet | Rebuild |
|---|---|
| Striver A2Z | `python3 -I scripts/parse-striver.py <sheet.xlsx> data/sheets/striver-a2z.json` |
| NeetCode 150 | `python3 -I scripts/build-neetcode.py data/sheets/neetcode-150.json` |
| CP-31 | `python3 -I scripts/build-cp31.py data/sheets/cp-31.source.txt data/sheets/cp-31.json` |
| CSES | `python3 -I scripts/build-cses.py data/sheets/cses.json` |
| AtCoder DP | `python3 -I scripts/build-atcoder-dp.py data/sheets/atcoder-dp.json` |

`scripts/check-articles.py` checks Striver A2Z article links and saves Internet Archive copies.
