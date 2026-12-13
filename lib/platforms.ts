export function leetcodeSlug(url: string): string | null {
  const m = url.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
  return m ? m[1].toLowerCase() : null;
}

export interface ParsedLink {
  platform: string;
  key: string;
  title: string;
  url: string;
}

const HOSTS: { test: RegExp; platform: string; slug: (u: URL) => string | null }[] = [
  { test: /leetcode\.com$/, platform: "leetcode", slug: (u) => leetcodeSlug(u.href) },
  {
    test: /codeforces\.com$/,
    platform: "codeforces",
    slug: (u) => {
      const m = u.pathname.match(/(?:contest|gym)\/(\d+)\/problem\/(\w+)|problemset\/problem\/(\d+)\/(\w+)/);
      if (!m) return null;
      return `${m[1] ?? m[3]}${(m[2] ?? m[4]).toUpperCase()}`;
    },
  },
  {
    test: /geeksforgeeks\.org$/,
    platform: "gfg",
    slug: (u) => u.pathname.match(/problems\/([a-z0-9-]+)/i)?.[1]?.toLowerCase() ?? null,
  },
  {
    test: /atcoder\.jp$/,
    platform: "atcoder",
    slug: (u) => u.pathname.match(/tasks\/([a-z0-9_]+)/i)?.[1]?.toLowerCase() ?? null,
  },
  {
    test: /codechef\.com$/,
    platform: "codechef",
    slug: (u) => u.pathname.match(/problems\/([A-Z0-9_]+)/i)?.[1]?.toUpperCase() ?? null,
  },
  {
    test: /cses\.fi$/,
    platform: "cses",
    slug: (u) => u.pathname.match(/task\/(\d+)/)?.[1] ?? null,
  },
];

function titleFromSlug(slug: string) {
  return slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Recognise a problem URL from a supported platform. Returns null for anything else. */
export function parseProblemLink(input: string): ParsedLink | null {
  let url: URL;
  try {
    url = new URL(input.trim().startsWith("http") ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  for (const h of HOSTS) {
    if (!h.test.test(host)) continue;
    const slug = h.slug(url);
    if (!slug) return null;
    return { platform: h.platform, key: `${h.platform}:${slug.toLowerCase()}`, title: titleFromSlug(slug), url: url.href };
  }
  return null;
}
