# all-AC

Track the DSA problems you've solved across sheets and platforms. Tick a problem once and it counts in
every sheet that lists it.

Sheets: Striver A2Z, NeetCode 150, Love Babbar 450, CSES Problem Set, CP-31, AtCoder Educational DP Contest,
Codeforces EDU (ITMO Academy and Community courses), A2OJ Ladders and A2OJ Extra.

## Run locally

```sh
npm install
npm run dev        # http://localhost:3000
```

Progress is saved in the browser (localStorage). Accounts are optional: with the Supabase variables
below unset, the app runs browser-only and shows no sign-in.

## Accounts (Supabase, free plan)

Signing in keeps progress in an account so it follows you across devices. Changes are pushed a
moment after they happen, and the account is checked on sign-in and whenever the tab regains focus.
The two copies are merged problem by problem: for each problem the later change wins, so a tick on
your phone and an untick on your laptop both land, whichever device syncs first.

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: paste [`supabase/schema.sql`](supabase/schema.sql) and run it. It
   includes `delete_my_account`, which backs "delete account" in the account menu. On a project set
   up before that existed, run just its block (at the end of the file).
3. **Project Settings → API**: copy the project URL and the publishable (or anon) key into
   `.env.local` (see [`.env.example`](.env.example)).
4. **Authentication → URL Configuration**: set Site URL to your deployed URL and add
   `http://localhost:3000/**` and `https://<your-domain>/**` to Redirect URLs.
5. **Authentication → Sign In / Providers**:
   - GitHub: create an OAuth app at GitHub → Settings → Developer settings → OAuth Apps, with the
     callback URL Supabase shows you, then paste its client id and secret into Supabase.
   - Google: same idea with a Google Cloud OAuth client. Both `github` and `google` are enabled by
     default via `NEXT_PUBLIC_AUTH_PROVIDERS`.

## Deploy (Vercel, free Hobby plan)

1. At [vercel.com/new](https://vercel.com/new), import this GitHub repo. The Next.js defaults work.
2. Add the three `NEXT_PUBLIC_*` variables from `.env.example` under Environment Variables.
3. Deploy. Every push to `main` redeploys.
4. Put the deployed URL into Supabase's Site URL and Redirect URLs (step 4 above).

## Sheet data

Each sheet is a JSON file in `data/sheets/`, registered in `lib/sheet.ts`. The scripts in `scripts/`
rebuild them from their sources:

| Sheet | Rebuild |
|---|---|
| Striver A2Z | `python3 -I scripts/parse-striver.py <sheet.xlsx> data/sheets/striver-a2z.json` |
| NeetCode 150 | `python3 -I scripts/build-neetcode.py data/sheets/neetcode-150.json` |
| Love Babbar 450 | `python3 -I scripts/build-babbar.py <FINAL450.xlsx> data/sheets/love-babbar-450.json` |
| CSES | `python3 -I scripts/build-cses.py data/sheets/cses.json` |
| CP-31 | `python3 -I scripts/build-cp31.py data/sheets/cp-31.source.txt data/sheets/cp-31.json` |
| AtCoder DP | `python3 -I scripts/build-atcoder-dp.py data/sheets/atcoder-dp.json` |
| CF EDU · ITMO | `python3 -I scripts/build-cf-edu.py <cookie-file> 2 data/sheets/cf-edu-itmo.json` |
| A2OJ Ladders | `python3 -I scripts/build-a2oj.py <ladder-pages-dir> main data/sheets/a2oj-ladders.json` |
| CF EDU · Community | `python3 -I scripts/build-cf-edu.py <cookie-file> 3 data/sheets/cf-edu-community.json` |
| A2OJ Extra | `python3 -I scripts/build-a2oj.py <ladder-pages-dir> extra data/sheets/a2oj-extra.json` |

Codeforces shows EDU lessons only to signed-in members of the course, so `build-cf-edu.py` takes a
file holding the Cookie header of a signed-in codeforces.com session. Problem links need the same
sign-in, and the course must be joined at codeforces.com/edu/courses.

A2OJ is offline, so `build-a2oj.py` reads the ladder pages saved from a static clone: download
`Ladder11.html` to `Ladder32.html` from `https://earthshakira.github.io/a2oj-clientside/server/` into
one folder first.

Copies of Love Babbar's spreadsheet are on GitHub, such as
`love_babbar_FINAL450.xlsx` in `viren-sureja/Love-Babbar-450`. `build-babbar.py` takes the problems from it and
current links from GeeksforGeeks' page for the same sheet.

`scripts/check-articles.py` checks Striver A2Z article links and saves Internet Archive copies.

The companies page is built from [liquidslr's company-wise lists](https://github.com/liquidslr/leetcode-company-wise-problems)
(last updated December 2026): `python3 -I scripts/build-companies.py data/companies/lists.json`. To add a company,
add its folder name to `COMPANIES` in that script and rebuild.

The app doesn't import these files directly. `node scripts/split-sheets.mjs` (run by `npm run dev`
and `npm run build`) turns them into:

- `data/problems.json`: every problem once, bundled with every page
- `data/sheets/core/`: each sheet as references into it, bundled with every page
- `data/sheets/links/`: article, archive and video links, loaded one sheet at a time when a problem table needs them
- `data/companies/core.json`: each company's problems as references, loaded by the companies page
- `data/companies/index.json`: each company's name and problem count, for search

Commit these along with the source file you changed.

## License

[MIT](LICENSE). The license covers the code; problem sheets and the problems they link to belong to their authors and platforms.
