---
name: Pickly
description: Settle group decisions with one link. Cool paper, teal actions, coral for the winner.
colors:
  background: "oklch(0.975 0.006 195)"
  surface: "oklch(1 0 0)"
  foreground: "oklch(0.24 0.035 210)"
  muted: "oklch(0.945 0.011 195)"
  muted-foreground: "oklch(0.47 0.03 210)"
  border: "oklch(0.905 0.014 200)"
  border-strong: "oklch(0.83 0.02 200)"
  primary: "oklch(0.52 0.1 188)"
  primary-strong: "oklch(0.45 0.09 190)"
  primary-foreground: "oklch(0.99 0.005 190)"
  primary-wash: "oklch(0.95 0.035 186)"
  highlight: "oklch(0.72 0.155 33)"
  highlight-foreground: "oklch(0.24 0.06 30)"
  highlight-wash: "oklch(0.955 0.03 40)"
  highlight-ink: "oklch(0.55 0.17 32)"
  destructive: "oklch(0.53 0.19 22)"
typography:
  display:
    fontFamily: "Funnel Display, Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 7vw, 5rem)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Funnel Display, Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Funnel Display, Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.01em"
  lead:
    fontFamily: "Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  body:
    fontFamily: "Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.25
  caption:
    fontFamily: "Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  count:
    fontFamily: "Funnel Display, Funnel Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    fontFeature: "\"tnum\""
rounded:
  sm: "6px"
  md: "9px"
  lg: "12px"
  xl: "16px"
  2xl: "22px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  row: "14px"
  md: "16px"
  card: "20px"
  lg: "24px"
  xl: "48px"
  section: "80px"
  section-lg: "112px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-strong}"
  button-primary-lg:
    rounded: "{rounded.lg}"
    padding: "0 20px"
    height: "48px"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-outline-hover:
    backgroundColor: "{colors.muted}"
  button-secondary:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "40px"
  button-ghost:
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "40px"
  button-ghost-hover:
    backgroundColor: "{colors.muted}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "40px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "20px"
  option-row:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "14px"
  option-row-leading:
    backgroundColor: "{colors.highlight-wash}"
  badge:
    backgroundColor: "{colors.primary-wash}"
    textColor: "{colors.primary-strong}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "24px"
  badge-live:
    backgroundColor: "{colors.highlight-wash}"
    textColor: "{colors.highlight-ink}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  tabs-list:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.lg}"
    padding: "4px"
  switch-on:
    backgroundColor: "{colors.primary}"
    rounded: "{rounded.full}"
    width: "40px"
    height: "24px"
---

# Design System: Pickly

## Overview

**Creative North Star: "The Group Chat's Scorekeeper"**

Pickly looks like a well-made everyday tool: cool off-white paper, white surfaces sitting on it, deep teal-black ink, and one teal that means "do this". It is the category standard executed with care rather than reinvented. A familiar headline-plus-product landing and a plain, fast app, where the personality lives in details: buttons that press down, bars that grow as votes arrive, a coral crown on whatever the group picked.

Density is relaxed on the marketing pages (80 to 112px section rhythm, large display type) and compact in the app (14px option rows, 40px controls, text-sm body). Depth is soft and physical: 1px cool lines plus low, teal-tinted offset shadows. Light and dark follow the system setting until someone picks one: a sun/moon button in the header flips light and dark, and a System / Light / Dark switch in the footer goes back to following the system. The choice is stored per browser (`pickly-theme` in localStorage) and applied as `<html data-theme>` before paint. Everything clickable shows a pointer cursor; disabled controls show not-allowed. The vote page stays calm, so colour and motion concentrate on the landing demo and the results.

The world explicitly rejects the AI-template defaults: a pill label above the headline, one coloured headline word, three icon cards in a row, grey shadcn chrome.

**Key Characteristics:**
- One brand colour (teal) for actions, selection and focus; coral only for the winner, live activity and small delights.
- Funnel Display headings with tight negative tracking; Funnel Sans for everything else; tabular figures on every count.
- Firm, friendly corners (9px controls, 12px rows, 16px cards) and 1px cool borders.
- Soft offset shadows that lift surfaces; primary buttons carry an inset bottom edge and press down 1px.
- Short ease-out-quint motion; things grow and settle, nothing bounces.

## Colors

A cool, low-chroma teal-grey neutral family carrying one saturated teal and one warm coral, defined in OKLCH with a full dark counterpart.

### Primary
- **Pickly Teal** (primary): the one action colour. Primary buttons, the "New poll" header button, ranked-position discs, non-winning result bars, radio and switch fills, focus outlines, caret colour, the closing CTA band.
- **Deep Teal** (primary-strong): hover state of primary buttons and the text colour on teal-wash badges and icon tiles in light mode.
- **Teal Mist** (primary-wash): selection highlight, focus halo on fields, select-item hover, icon tiles behind option-kind icons, the interactive demo stage on the landing page. In dark mode it becomes a deep teal surface.
- **Paper on Teal** (primary-foreground): text and icons on teal fills.

### Secondary
- **Winner Coral** (highlight): the winning bar, the crown badge on image options, the pulsing live dot, the leading option's border tint. Also the top bar of the logo mark.
- **Coral Ink** (highlight-ink): coral text and icons that must read on paper: "Live" labels, crown icons, toast warnings.
- **Coral Blush** (highlight-wash): the fill behind the leading option row and the live badge. In dark mode it is a near-neutral dark tint so the coral stays small.
- **Ink on Coral** (highlight-foreground): text on solid coral fills.

### Neutral
- **Cool Paper** (background): the page. A barely-teal off-white; alternating landing sections switch to Surface White to create bands.
- **Surface White** (surface): cards, rows, fields, popovers, dialogs.
- **Teal-Black Ink** (foreground): all primary text; also the toast background (toasts invert).
- **Fog** (muted): secondary buttons, tab tracks, empty bar tracks, small meta chips.
- **Slate Ink** (muted-foreground): supporting copy, captions, metadata, placeholders (at 80% opacity).
- **Hairline** (border): the default 1px line on cards, rows, section edges and the header.
- **Firm Line** (border-strong): field and outline-button borders, the unchecked switch, eliminated runoff bars.
- **Signal Red** (destructive): destructive buttons, invalid fields (border plus an 18% red halo).

Dark values live in `src/app/globals.css`, once under `prefers-color-scheme: dark` (unless `data-theme="light"` is pinned) and once under `:root[data-theme="dark"]`, and are mirrored in the sidecar. Keep the two blocks identical; dark teal and coral lighten (teal to L 0.74) and text on teal flips to dark ink.

### Named Rules
**The One Teal Rule.** Anything the user can act on or has selected is teal. No second action colour, no grey primary buttons.

**The Coral Is Earned Rule.** Coral marks an outcome or a live event: the winner, the leader, the live pulse. It never decorates, never colours a heading word, and never marks a plain option.

## Typography

**Display Font:** Funnel Display (with Funnel Sans, ui-sans-serif, system-ui)
**Body Font:** Funnel Sans (with ui-sans-serif, system-ui)
**Label/Mono Font:** Funnel Sans for labels; ui-monospace only where code-like strings appear.

**Character:** Funnel Display is geometric and slightly quirky at size, tightened hard for confident headlines; Funnel Sans keeps the app plain and legible on phones.

### Hierarchy
- **Display** (700, clamp(2.75rem, 7vw, 5rem), 0.98): the landing hero headline only. Two lines, balanced.
- **Headline** (700, 2.25rem rising to 3rem at md, 1.25, -0.03em): landing section headings and page titles; the closing band steps down to 1.875 to 2.25rem.
- **Title** (600, 1.125rem, 1.375, -0.01em): card titles, dialog titles, the demo poll question.
- **Lead** (400, 1.125rem, 1.625): the sentence under a headline, in Slate Ink, max width around 32 to 36rem.
- **Body** (400, 0.875rem, 1.43): the app's working size. Fields render at 1rem on mobile to stop iOS zoom and 0.875rem from md up.
- **Label** (500, 0.875rem): buttons, form labels, option names.
- **Caption** (500 to 600, 0.75rem): badges, meta chips, addresses under option names, figcaptions.
- **Count** (Funnel Display 600, tabular figures): vote tallies and scores beside bars.

All h1 to h3 get -0.02em tracking and balanced wrapping by default; paragraphs use pretty wrapping.

### Named Rules
**The Tabular Count Rule.** Every number that changes or lines up (vote counts, voter counts, prices, distances, dates) uses tabular figures.

**The Sentence-Case Rule.** No uppercase tracked labels. Headings, buttons and badges are sentence case.

## Layout

A single centred container (max 72rem) with 16px side padding, 24px from sm. The header is a 64px sticky bar on translucent Cool Paper with a backdrop blur and a hairline bottom edge.

Landing sections are two-column grids from md (text and product example side by side, 48 to 64px gap), stacked on phones with the example following the text. Section rhythm is 80px vertical padding, 112px from md; bands alternate Cool Paper and Surface White separated by hairlines. The hero puts copy against a fixed-width (27rem) live demo card at equal visual weight.

App pages are narrower and phone-first: 42rem for create, results and my polls, 36rem for the vote page, 24rem for sign-in, 64rem for pricing; with 8 to 12px gaps between option rows and 20px card padding. Breakpoints are Tailwind's sm (640px) and md (768px).

## Elevation & Depth

Hybrid: 1px cool borders define every surface, and soft offset shadows tinted with the ink colour add lift. Shadows are always paired with a border, never the only edge. In dark mode shadow colour becomes pure black at higher opacity.

### Shadow Vocabulary
- **Raised** (`box-shadow: 0 1px 0 0 var(--shadow-edge), 0 2px 6px -2px var(--shadow-soft)`): resting cards, option rows, outline buttons, the active tab pill.
- **Float** (`box-shadow: 0 1px 0 0 var(--shadow-edge), 0 12px 32px -12px var(--shadow-deep)`): the hero demo card, dialogs, select popups, toasts.
- **Press** (`box-shadow: inset 0 -2px 0 0 oklch(0 0 0 / 0.18)`): the bottom lip on solid buttons, combined with Raised; removed on :active while the button moves down 1px.
- **Field inset** (`box-shadow: inset 0 1px 2px var(--shadow-edge)`): text fields at rest.
- **Focus halo** (`box-shadow: 0 0 0 3px var(--primary-wash)`): fields on focus, with a teal border.

### Named Rules
**The Tactile Button Rule.** Solid buttons have a lip (Press + Raised) and sink 1px on click. Nothing else in the system moves on press.

**The Soft Shadow Rule.** Shadows are blurred and offset downward only. No hard offset shadows, no coloured glows.

## Shapes

Firm, friendly rounding that grows with the size of the container: 6px on badges and xs buttons, 9px on buttons, fields, icon tiles and select items, 12px on option rows, tab tracks, large buttons and popups, 16px on cards and dialogs, 22px on the hero demo card, the demo stage and the closing CTA band. Fully round only for switches, radios, the live dot, rank discs and bar tracks. Bars are 10px tall pill tracks on Fog. Borders are always 1px (1.5px on radio rings).

The logo mark is a teal 28px rounded square (8px radius) holding three stacked pill bars of decreasing length, the top one coral: a ranked list whose top line is the pick.

## Components

### Buttons
Tactile and confident; teal by default.
- **Shape:** gently rounded (9px); large size 48px tall at 12px radius.
- **Primary:** Pickly Teal fill, Paper on Teal text, 500 weight, 40px tall with 16px side padding; Press + Raised shadow.
- **Hover / Focus:** hover darkens to Deep Teal over 150ms; focus is a 2px teal outline at 2px offset; active drops the shadow and moves down 1px. Disabled at 45% opacity.
- **Outline:** Surface White, Firm Line border, Raised shadow; hover to Fog.
- **Secondary:** Fog fill, no border. **Ghost:** text only, Fog on hover; used for header nav and quiet secondary actions beside a primary. **Link:** teal text with a 40%-teal underline.
- **Destructive:** Signal Red fill with the same lip.
- Icons sit trailing (arrow right on "Start a poll") at 16px.

### Chips and Badges
- **Style:** 24px tall, 6px radius, 12px semibold, no border. Default is Teal Mist with Deep Teal text; Live is Coral Blush with Coral Ink and a pulsing coral dot; secondary is Fog with Slate Ink.
- **Meta chips** inside option rows (distance, price) use Fog, 12px medium, tabular figures.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** Surface White on Cool Paper; on white bands, inner example panels flip to Cool Paper with a hairline.
- **Shadow Strategy:** Raised at rest; Float only for the hero demo and overlays.
- **Border:** 1px Hairline.
- **Internal Padding:** 20px; card footers get a hairline top edge.

### Inputs / Fields
- **Style:** Surface White, 1px Firm Line, 9px radius, 40px tall, 12px side padding, Field inset shadow. Input, Textarea and Select trigger share one class set.
- **Focus:** border turns teal plus a 3px Teal Mist halo; no outline.
- **Error / Disabled:** red border plus an 18% red halo; disabled is Fog at 60% opacity.
- **Switch:** 40 by 24px track, teal when on and Firm Line when off, white thumb sliding with ease-out-quint. **Radio:** 18px ring, 1.5px border, teal ring and dot when checked.

### Navigation
- **Header:** wordmark left (logo mark plus "Pickly" in Funnel Display 600, -0.03em); right side ghost "Pricing" and "Sign in" at small size, then a solid teal "New poll". Pricing hides below sm.
- **Tabs:** a Fog track (12px radius, 4px padding) with a white Raised pill that slides between triggers over 250ms ease-out-quint; inactive labels in Slate Ink.
- **Footer:** hairline top, small logo mark with one line of copy, three text links in Slate Ink.

### Option Row (signature)
The unit of the whole product: an option as a comparable thing.
- 12px radius, Surface White, 1px border, Raised shadow, 14px padding; name in Label weight with a caption line underneath (address, date note, price).
- A 36px Teal Mist icon tile with a Deep Teal glyph marks the option kind (place, date, price).
- In results and the demo, a fill grows behind the row to its vote share (Fog, or Coral Blush for the leader) with a 3px bar along the bottom edge (teal at 50%, or coral for the leader); the leader's border tints coral and, once decided, gets a Coral Ink crown. Growth runs 600ms on ease-out-quint.

### Result Bars
10px pill tracks on Fog; fills are teal, coral for the winner, Firm Line for eliminated options (with struck-through names). Counts sit right-aligned in tabular figures.

### Dialog and Toast
Dialogs are 16px-radius Surface White panels with Float shadow over a 45% teal-black scrim, entering with a short fade and 2% rise. Toasts invert (Teal-Black Ink background, Cool Paper text, 12px radius, Float shadow); success icons are teal, warnings Coral Ink.

## Do's and Don'ts

### Do:
- **Do** use Pickly Teal for every primary action and selected state, and Deep Teal for its hover.
- **Do** reserve coral for the winner, the leader, the live pulse and the logo's top bar.
- **Do** pair every raised surface with a 1px border and the Raised shadow; use Float only for the hero demo and overlays.
- **Do** set counts, prices, distances and dates in tabular figures.
- **Do** keep motion to ease-out-quint (cubic-bezier(0.22, 1, 0.36, 1)) at 150 to 600ms, and honour reduced motion by showing the final state.
- **Do** show real product UI (option rows, bars, the demo poll) instead of illustrations; label examples as examples.
- **Do** keep the vote page calm: surface rows, teal selection, no coral until results.

### Don't:
- **Don't** put a pill label or tracked uppercase kicker above a headline.
- **Don't** colour one word of a headline.
- **Don't** build rows of three icon cards.
- **Don't** number the steps of a form or a how-it-works list (1, 2, 3 discs), or put a coloured CTA band at the end of a page; one plain button does the job.
- **Don't** show settings most people never touch. Fold them behind "More settings" (kept open while one is on) and option extras behind a per-option details button.
- **Don't** add card grids of links to other pages; the footer lists the use-case pages and guides, on marketing pages only.
- **Don't** fall back to grey shadcn chrome: grey primary buttons, zinc borders, default shadcn radii.
- **Don't** use coral for a general action, a heading, or decoration.
- **Don't** use hard offset shadows, glows or bouncy easing.
- **Don't** style the theme with Tailwind's default `.dark` class; the `dark:` variant is wired to `data-theme` and the system setting, and there is always a way back to System in the footer.
