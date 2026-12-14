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

      <p>
        all-AC is a free, open-source tracker for DSA problem sheets. By using it you agree to these terms.
      </p>

      <h2>Use it fairly</h2>
      <ul>
        <li>Use all-AC to track your own practice.</li>
        <li>
          Don&apos;t try to break it, overload it, or reach other people&apos;s data. Accounts that do may be
          removed.
        </li>
        <li>You&apos;re responsible for the account you sign in with.</li>
      </ul>

      <h2>Content</h2>
      <p>
        Problem lists come from public sheets and courses, and each problem links to its original site. Those
        problems, sheets and names belong to their authors and platforms. all-AC isn&apos;t affiliated with
        them. The all-AC code is open source under the{" "}
        <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
          MIT license
        </a>
        . That license covers the code, not the problems it links to.
      </p>

      <h2>No guarantees</h2>
      <p>
        all-AC is provided as is, without warranty of any kind. It may change, go down, or shut down, and
        progress can be lost. Keep a backup from the <Link href="/log">log</Link> page if it matters to you. To
        the extent the law allows, the author isn&apos;t liable for any loss from using it.
      </p>

      <h2>Changes</h2>
      <p>
        These terms may be updated. The new version is posted here with a new date, and continuing to use
        all-AC means you accept it. How your data is handled is in the <Link href="/privacy">privacy policy</Link>
        . Questions go to the{" "}
        <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
          project&apos;s GitHub issues
        </a>
        .
      </p>
    </article>
  );
}
