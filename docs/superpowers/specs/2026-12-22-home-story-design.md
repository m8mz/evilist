# Home page story: design

- **Date:** 2026-12-22
- **Status:** Approved by Marcus in conversation (the review table and six-point plan), then built.

**Why.** The page looked professional but was memorable only at the top. It should stay with an
employer or client, and encourage them.

**Approaches.** Copy and layout fixes only, or the same plus one interactive moment. Marcus chose
the second.

**Design.**

1. **Hero:** the story is the headline ("I started on the phones. Now I keep hundreds of banking
   websites online."), always three lines. Name (still the h1), role and place sit above it. The
   htop text no longer runs behind the copy; its meters sit under the photo. The rotating list of
   twelve job titles is gone: one true title.
2. **Take down a datacenter:** replaces the rack photo. One button cuts the primary's power, traffic
   moves to the standby, the site stays online. Labelled as a simplified, sped-up simulation, with
   no employer detail. It shows "rerouting" while BGP converges, because real failover isn't
   instant. It never touches scrolling and answers a press part way through.
3. **How I work:** three rules set large, each with what it means in practice.
4. **What I run:** six tools with what Marcus uses each for, then the full list, compact.
5. **Off the clock:** games, anime, lifting, one line for the rig. Full specs stay on `/now`.
6. **Contact:** "Everyone starts at E-rank."

**Revision, same day (Marcus: "a little too simple for exactly what I do").** The drill is now "Try to
take it down". Visitors and attackers arrive at a security edge (rate limit, bot check, WAF); bad
traffic stops there and the rest reaches a datacenter, then the websites. A second button launches an
attack, independent of the first, so both can run at once. All numbers are made up and labelled so.

**Open:** real numbers for the work cards. "Substantially faster" was removed until there is one.
