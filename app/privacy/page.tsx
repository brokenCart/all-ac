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
        all-AC tracks which coding problems you&apos;ve solved. It keeps as little about you as it can, never sells
        it, and never shares it with anyone for advertising.
      </p>

      <h2>Without an account</h2>
      <p>
        Your progress (which problems you ticked, when, your revisit queue, your log and any problems you added
        yourself) is saved in your browser&apos;s local storage. It stays on your device and is never sent to us.
        Clearing your browser&apos;s site data deletes it.
      </p>

      <h2>With an account</h2>
      <p>
        Signing in is optional and only syncs your progress between devices. Sign-in is handled by{" "}
        <a href="https://supabase.com" target="_blank" rel="noreferrer">
          Supabase
        </a>
        . When you sign in with Google, GitHub or an email link, Supabase keeps:
      </p>
      <ul>
        <li>your email address</li>
        <li>
          the basic profile your provider shares (account id, and name and profile picture link if it sends them)
        </li>
        <li>when your account was created and last signed in</li>
        <li>one copy of your progress, the same data described above</li>
      </ul>
      <p>
        From Google, all-AC asks only for your email and basic profile. It can&apos;t see your Gmail, Drive,
        contacts or anything else in your Google account, and it never posts anything as you. Database rules
        let only you read or change your progress.
      </p>

      <h2>Everything else</h2>
      <ul>
        <li>No analytics, ad trackers or tracking cookies. Fonts are served from this site.</li>
        <li>
          The site is hosted on Vercel and the database on Supabase. Like any web server, they may keep short-lived
          request logs (IP address, browser, time) for security and reliability.
        </li>
        <li>
          Problem links open LeetCode, Codeforces and other sites. Those sites&apos; own privacy policies apply
          there.
        </li>
      </ul>

      <h2>Your data, your call</h2>
      <ul>
        <li>
          Download a copy of your progress at any time from the <Link href="/log">log</Link> page.
        </li>
        <li>Reset your progress from the log page. When you&apos;re signed in, the reset syncs to your account.</li>
        <li>
          Delete your account from the account menu at the top right (&ldquo;delete account&rdquo;). Your account,
          the progress saved in it and your sign-in sessions are erased right away. Progress kept in your browser
          stays there until you erase it.
        </li>
        <li>
          Can&apos;t sign in any more? Open an issue on{" "}
          <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
            GitHub
          </a>{" "}
          with the email you signed in with, and the account will be deleted within 30 days.
        </li>
      </ul>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, the new version is posted here with a new date. Questions go to the{" "}
        <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">
          project&apos;s GitHub issues
        </a>
        . See also the <Link href="/terms">terms of use</Link>.
      </p>
    </article>
  );
}
