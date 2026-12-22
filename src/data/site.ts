// Site-wide identity. Career facts live in career.ts (Phase 3).
import { capitalise } from "./career";

export const site = {
  name: "Marcus Hancock-Gaillard",
  shortName: "Marcus",
  url: "https://evilist.io",
  role: "Sr. Systems Architect",
  location: "Mesa, Arizona",
  description:
    "Marcus Hancock-Gaillard runs the infrastructure behind hundreds of banking websites to a 99.99% uptime target, and builds the tooling in Go and Python.",
  pitch:
    "I run the infrastructure behind hundreds of banking websites to a 99.99% uptime target: security, compliance, failover, and the automation, end to end. And I build the tooling in Go and Python.",
  /** What Marcus is open to. One line, reused wherever the site invites a message. */
  availability:
    "I take on freelance projects, and I'm happy to talk about full-time roles. Remote, or around Phoenix.",
  socials: {
    github: "https://github.com/m8mz",
    linkedin: "https://www.linkedin.com/in/m8mz/",
  },
} as const;

/** The hero's headline: the whole career in two sentences. */
export const headline = {
  before: "I started on the phones.",
  now: "Now I keep hundreds of banking websites online.",
} as const;

/** The hero's pitch. `phrase` comes from decadePhrase(); site.pitch stays for the resume. */
export function heroPitch(phrase: string): string {
  return `${capitalise(phrase)} in Linux infrastructure, self-taught. I run the security, compliance, failover and automation end to end, to a 99.99% uptime target, and I build the tooling in Go and Python.`;
}

/** The header nav, styled to read as root directories (Header.astro prefixes each with "/"). */
export const nav = [
  { href: "/", label: "home" },
  { href: "/resume", label: "resume" },
  { href: "/now", label: "now" },
  { href: "/notes", label: "notes" },
  { href: "/contact", label: "contact" },
] as const;
