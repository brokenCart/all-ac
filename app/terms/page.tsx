import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL } from "@/components/Footer";

export const metadata: Metadata = {
  title: "terms",
  description: "The terms for using all-AC.",
};

const UPDATED = "14 December 2026";

export default function TermsPage() {
  return (
    <article className="page legal">
      <header className="page-head">
        <h1 className="page-title">terms</h1>
        <p className="detail-meta">last updated {UPDATED}</p>
      </header>

      <p>all-AC is a free, open-source tracker for DSA problem sheets. Using it means you accept these terms.</p>

      <h2>using all-AC</h2>
      <ul>
        <li>Use it to track your own practice.</li>
        <li>
          Don&apos;t try to break it, overload it or get at other people&apos;s data. Accounts that do may be
          removed.
        </li>
        <li>You&apos;re responsible for the account you sign in with.</li>
      </ul>

      <h2>problems and code</h2>
      <p>
        Problem lists come from public sheets and courses, and each problem links to its original site. The
        problems, sheets and their names belong to their authors and platforms, and all-AC isn&apos;t affiliated
        with them. The all-AC code is under the{" "}
        <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
          MIT license
        </a>
        .
      </p>

      <h2>no guarantees</h2>
      <p>
        all-AC is provided as is, without warranty. It may change, break or shut down, and progress can be lost,
        so export a backup from the <Link href="/log">log</Link> page now and then. As far as the law allows, the
        author isn&apos;t liable for any loss from using it.
      </p>

      <h2>changes</h2>
      <p>
        Changes to these terms are posted here with a new date; using all-AC after that means you accept them.
        How your data is handled is in the <Link href="/privacy">privacy policy</Link>. Questions go to{" "}
        <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
          GitHub issues
        </a>
        .
      </p>
    </article>
  );
}
