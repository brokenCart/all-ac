import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL } from "@/components/Footer";

export const metadata: Metadata = {
  title: "privacy",
  description: "What all-AC stores about you, where it lives, and how to remove it.",
};

const UPDATED = "14 December 2026";

export default function PrivacyPage() {
  return (
    <article className="page legal">
      <header className="page-head">
        <h1 className="page-title">privacy</h1>
        <p className="detail-meta">last updated {UPDATED}</p>
      </header>

      <p>
        all-AC stores your progress and, if you sign in, the account details below. Nothing is sold or used for
        ads.
      </p>

      <h2>without an account</h2>
      <p>
        Your progress (ticks, dates, revisits, the log and off-sheet solves) is kept in this browser&apos;s local
        storage. It never leaves your device. Clearing the site&apos;s data in your browser deletes it.
      </p>

      <h2>with an account</h2>
      <p>
        Signing in is optional; it syncs your progress between devices. Sign-in and storage are handled by{" "}
        <a href="https://supabase.com" target="_blank" rel="noreferrer">
          Supabase
        </a>
        , which keeps:
      </p>
      <ul>
        <li>your email address</li>
        <li>your Google or GitHub account id, plus your name and profile picture link if they send them</li>
        <li>when you signed up and last signed in</li>
        <li>one copy of your progress</li>
      </ul>
      <p>
        From Google, all-AC asks only for your email and basic profile. It can&apos;t read your Gmail, Drive or
        contacts, and it can&apos;t act as you. Only you can read or change your progress.
      </p>

      <h2>hosting and tracking</h2>
      <ul>
        <li>No analytics, ad trackers or tracking cookies. Fonts load from this site, not a font service.</li>
        <li>
          The site runs on Vercel and the database on Supabase. Both may keep short-lived request logs (IP
          address, browser, time).
        </li>
        <li>Problem links go to LeetCode, Codeforces and other sites, under their own privacy policies.</li>
      </ul>

      <h2>export, reset, delete</h2>
      <ul>
        <li>
          Export or reset your progress on the <Link href="/log">log</Link> page. A reset while signed in also
          resets the account&apos;s copy.
        </li>
        <li>
          Delete your account from the account menu, top right. The account, its progress and its sign-ins are
          erased at once. Copies already in a browser, on this device or others you signed in on, stay until you
          erase them from the log page. Signing in again on one uploads its copy to a new account.
        </li>
        <li>
          Can&apos;t sign in any more? Open a{" "}
          <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
            GitHub issue
          </a>{" "}
          with the email you used, and the account is deleted within 30 days.
        </li>
      </ul>

      <h2>changes and questions</h2>
      <p>
        Changes to this policy are posted here with a new date. Questions go to{" "}
        <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
          GitHub issues
        </a>
        . See also the <Link href="/terms">terms</Link>.
      </p>
    </article>
  );
}
