# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: friends and family groups** making everyday decisions together: where to eat, which date works, which trip, which option to buy. One person (the creator) sets up the poll; everyone else opens a shared link, usually on a phone from a group chat, votes, and wants to see the outcome.
- **Later: small teams and organizers** (clubs, offices, event organizers) who run more structured decisions. They are the audience the paid Pro tier is growing toward, not today's core user.

## Product Purpose

Pickly (usepickly.com) turns a group's "what should we do?" into a decision, with one link. A creator makes a poll in seconds, shares the link, and the group votes without signing up or installing anything. Results update live and a winner is computed. Success is a group reaching a decision it's happy with, faster and with less back-and-forth than arguing it out in the chat.

## Positioning

Compared with a chat-app poll, Strawpoll or Doodle, Pickly combines four things:

- **Zero friction.** Voters never need an account; creators don't either. Open the link and vote.
- **Smarter voting.** Ranked (instant-runoff winner plus Borda bars), score (1–5 average), swipe (likes) and multi-select (optional "pick up to N"). These capture preference, not just a raw tally.
- **Rich options.** Options can be places (search, map picker, pins, distance from the voter), dates, times, text with link, price or image, or images themselves. Voters can compare real things.
- **Fun to use.** Swiping cards, drag-to-rank, live-updating results and a crowned winner make deciding feel like a game rather than filling in a form.

## Operating Context

- The creator builds the poll at `/create` and is redirected straight to the voting link to share it.
- Voters arrive at `/p/[pollId]` from a link in a chat app, mostly on mobile. They may come back to change their ballot (the ballot is pre-filled).
- Results live at `/p/[pollId]/results` and update in real time as votes land.
- Polls can open at a scheduled time and close at a set time (from 3 minutes up to a year). Creators, and optionally voters, can get the results by email when voting closes.
- An optional account keeps a creator's polls in `/my-polls`; accounts are never needed to vote.

## Capabilities and Constraints

- **Mobile-first.** Most voters open the link on a phone, so the phone is the primary viewport. Desktop matters mainly for creators.
- **Voting integrity** relies on soft measures (anonymous voter token hash, one vote per poll per participant, rate limiting), not hard auth.
- **Free vs Pro.** Free: unlimited anonymous polls, up to 5 polls kept in a free account, up to 20 voters per poll, all four voting styles, text, date, time, place and image options, pictures on options, closing times, results by email. Pro (enforced today): scheduled opening, voter suggestions, no poll or voter caps. Pro (planned, not built): templates, password-protected polls, custom branding, CSV/PDF export.
- **Pricing is not final.** "$5/mo or $1/poll" is a placeholder and payments (Stripe) are not live yet. Upgrading is "coming soon". Don't present pricing as a committed claim.
- **Terminology:** poll, option, voter, creator, ballot, voting style (ranked / score / swipe / multi-select), option kind (text / date / time / place / image), Pro.
- **Stack** (existing): Next.js 16 App Router, Tailwind v4, own components on Base UI primitives (shadcn removed in the 2026-09 redesign), Postgres on Neon with Drizzle, Cloudflare Workers, Framer Motion, MapLibre with OpenFreeMap tiles, light and dark themes that follow the system setting, with a header toggle and a System / Light / Dark switch in the footer. The visual system is recorded in DESIGN.md.

## Brand Commitments

- Name: **Pickly**. Domain: usepickly.com.
- Voice in current copy: plain, friendly and direct ("Decide as a group, with one link", "no sign-ups, no app downloads, no friction"). Everyday decision examples: "Where should we eat? Which logo? What time works?"
- The crowned winner is an established motif across results and the map (not a binding commitment; the user left it open in the 2026-09 redesign).
- **Visual direction (chosen 2026-09-29):** the category standard, a clean and familiar product site and app, executed at full craft rather than reinvented. The craft bar is Splitwise / Tricount (warm, everyday, built for friends on phones) and Arc / Raycast (personality in the details). It must not look like the competitors: its own colours (teal as the brand colour, coral for highlights) and its own details.
- Keep a dark theme alongside light.
- Must not feel childish, corporate or trendy, and the voting page stays calm; personality goes to the landing and results pages.
- Copy must not read as AI-written: no em-dash chains, "no X, no Y, no Z" triplets or vague benefit lines. Be specific and plain.

## Evidence on Hand

- Real product capability is the evidence: working voting styles, live results, map-based place polls, email reminders.
- There are no testimonials, user counts, customer logos, press or case studies in the repository. Future work must not invent them.

## Product Principles

1. **The link is the product.** Nothing stands between opening the link and voting: no sign-up, no install, no explanation needed.
2. **Capture real preference.** Choose voting mechanics that reflect what the group actually wants, and show why the winner won.
3. **Options should be comparable at a glance.** A place, date or picture is shown as the thing it is, not just its name.
4. **Deciding should feel light.** Playful, quick interactions over form-filling, while staying clear about the outcome.
5. **Honest about what's paid and what's coming.** Pro limits and unfinished features are stated plainly, never oversold.
