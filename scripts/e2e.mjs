// End-to-end check of the app through its real server actions, with
// separate "browsers" (cookie jars) for an anonymous creator, voters and
// three accounts. Everything it creates is deleted at the end.
//
// Run against a production build. `next start` has no EMAIL binding, so
// nothing is mailed; the test also only uses @pickly.test addresses, which
// sendEmail never mails (reserved domain). Note `wrangler dev` loads
// .env.local secrets on its own unless CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false:
//
//   NEXT_PUBLIC_SITE_URL=http://localhost:3001 npx next build
//   NEXT_PUBLIC_SITE_URL=http://localhost:3001 npx next start -p 3001
//   npm run test:e2e
//
// Needs DATABASE_URL, BETTER_AUTH_SECRET and CRON_SECRET (from .env.local).
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import pg from "pg";
import { createEmailVerificationToken } from "better-auth/api";

const ROOT = new URL("..", import.meta.url).pathname;
const B = process.env.E2E_BASE_URL ?? "http://localhost:3001";
const { DATABASE_URL, BETTER_AUTH_SECRET, CRON_SECRET } = process.env;
if (!DATABASE_URL || !BETTER_AUTH_SECRET || !CRON_SECRET) {
  console.error("Set DATABASE_URL, BETTER_AUTH_SECRET and CRON_SECRET (npm run test:e2e loads .env.local).");
  process.exit(1);
}
const db = new pg.Pool({ connectionString: DATABASE_URL });
const q = async (text, params) => (await db.query(text, params)).rows;

// Server action ids, from the build being tested.
const manifest = JSON.parse(readFileSync(ROOT + ".next/server/server-reference-manifest.json", "utf8"));
const ids = {};
for (const [id, v] of Object.entries(manifest.node)) {
  const page = "/" + Object.keys(v.workers)[0].replace(/^app\//, "").replace(/^\[lang\]\/?/, "").replace(/\/page$/, "").replace(/^page$/, "");
  ids[v.exportedName] = { id, page };
}

/** The page as rendered, without its scripts: every page carries the
 * dictionary for its language in the RSC payload, so a "doesn't say X"
 * check has to look at the HTML only. */
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/g, "");

let failures = 0;
const check = (label, ok, extra = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${label}${extra ? "  " + extra : ""}`);
};

class Browser {
  jar = new Map();
  cookieHeader() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "); }
  store(res) {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";"); const i = pair.indexOf("=");
      const name = pair.slice(0, i), value = pair.slice(i + 1);
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(c) || value === "") this.jar.delete(name); else this.jar.set(name, value);
    }
  }
  async get(path) {
    const res = await fetch(B + path, { headers: { cookie: this.cookieHeader() }, redirect: "manual" });
    this.store(res);
    return { status: res.status, location: res.headers.get("location"), text: await res.text(), headers: res.headers };
  }
  async action(name, ...args) {
    const { id, page } = ids[name];
    const res = await fetch(B + (page === "/" ? "/" : page.replace("[pollId]", "x")), {
      method: "POST",
      headers: { "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component", Origin: B, cookie: this.cookieHeader() },
      body: JSON.stringify(args),
      redirect: "manual",
    });
    this.store(res);
    const text = await res.text();
    const redirect = res.headers.get("x-action-redirect");
    const line = text.split("\n").find((l) => l.startsWith("1:"));
    let result = null;
    try { result = line ? JSON.parse(line.slice(2)) : null; } catch { result = line?.slice(2); }
    return { status: res.status, redirect, result };
  }
}

const text = (title) => ({ kind: "text", title, url: "", imageUrl: "" });
const pollInput = (title, extra = {}) => ({ title, pollType: "ranked", options: [text("A"), text("B"), text("C")], expiresInMinutes: 60, showVoters: false, ...extra });

/** Signs up and follows the confirmation link (signed with the app's secret,
 * exactly as the email would carry it). */
async function signUpAndConfirm(browser, email) {
  await browser.action("signUp", { email, password: "correct-horse" });
  const token = await createEmailVerificationToken(BETTER_AUTH_SECRET, email);
  const res = await browser.get(`/api/auth/verify-email?token=${token}&callbackURL=${encodeURIComponent("/login?confirmed=1")}`);
  const [{ id }] = await q("select id from users where email=$1", [email]);
  return { id, confirmed: res.status === 302 };
}

const run = Date.now().toString(36);
try {
  // --- anonymous poll + voting -------------------------------------------
  const anon = new Browser();
  const c1 = await anon.action("createPoll", pollInput(`anon ${run}`, { reminderEmail: `creator-${run}@pickly.test` }));
  const anonPollId = c1.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  check("anonymous createPoll redirects to the poll", Boolean(anonPollId), c1.redirect ?? JSON.stringify(c1.result));
  const [p1] = await q("select is_pro, max_voters, owner_id, (select count(*)::int from options where poll_id=polls.id) n, (select count(*)::int from poll_reminders where poll_id=polls.id) r from polls where id=$1", [anonPollId]);
  check("poll + 3 options + reminder in one go, free/20", p1?.n === 3 && p1?.r === 1 && !p1.is_pro && p1.max_voters === 20 && p1.owner_id === null);
  const opts = (await q("select id, title from options where poll_id=$1 order by position", [anonPollId])).map((o) => o.id);

  const voter = new Browser();
  const v1 = await voter.action("submitVote", { pollId: anonPollId, value: { kind: "ranked", order: [opts[1], opts[0], opts[2]] } });
  check("vote saved", v1.result?.ok === true && v1.result?.updated === false, JSON.stringify(v1.result));
  const v2 = await voter.action("submitVote", { pollId: anonPollId, value: { kind: "ranked", order: [opts[2], opts[0], opts[1]] } });
  const [vc] = await q("select count(*)::int n, (array_agg(value))[1] v from votes where poll_id=$1", [anonPollId]);
  check("revote replaces the ballot", v2.result?.updated === true && vc.n === 1 && vc.v.order[0] === opts[2]);
  const bad = await voter.action("submitVote", { pollId: anonPollId, value: { kind: "ranked", order: ["00000000-0000-0000-0000-000000000000"] } });
  check("vote with unknown option refused", bad.result?.ok === false);
  const padded = await voter.action("submitVote", { pollId: anonPollId, value: { kind: "ranked", order: [opts[0], opts[0], opts[0], opts[2], opts[1]] } });
  check("ranking an option twice refused", padded.result?.ok === false, JSON.stringify(padded.result));

  const page = await voter.get(`/p/${anonPollId}`);
  check("vote page 200 with title and the made-with link", page.status === 200 && page.text.includes(`anon ${run}`) && page.text.includes("Make your own poll"));
  const res = await anon.get(`/p/${anonPollId}/results`);
  check("results page 200, no participant_hash leaked", res.status === 200 && !res.text.includes("participant_hash"));
  const ballots = await fetch(`${B}/api/polls/${anonPollId}/ballots`);
  const bj = await ballots.json();
  check("ballots endpoint: 1 ballot, id+value, no name on an anonymous poll", bj.length === 1 && Object.keys(bj[0]).sort().join() === "id,value,voter_id" && bj[0].voter_id === null, JSON.stringify(Object.keys(bj[0] ?? {})));
  check("malformed poll id is 404", (await anon.get("/p/not-a-uuid")).status === 404);
  check("unknown poll id is 404", (await anon.get("/p/00000000-0000-0000-0000-000000000000")).status === 404);
  // --- use-case landing pages + starters ----------------------------------
  for (const [path, starter] of [["/pick-a-restaurant", "restaurant"], ["/find-a-date", "date"], ["/ranked-choice-poll", "ranked"]]) {
    const lp = await anon.get(path);
    check(
      `${path} renders with a canonical and its starter link`,
      lp.status === 200 && /rel="canonical" href="[^"]*/.exec(lp.text)?.[0].endsWith(path) && lp.text.includes(`/create?starter=${starter}`),
    );
  }
  const st = await anon.get("/create?starter=restaurant");
  check("create page prefilled from a blank starter", st.status === 200 && st.text.includes("We filled in the basics") && st.text.includes("Where should we eat?"));
  const stFilled = await anon.get("/create?starter=games");
  check("create page prefilled from a filled-in starter", stFilled.status === 200 && stFilled.text.includes("Started from the template") && stFilled.text.includes("Codenames"));
  const stDate = await anon.get("/create?starter=date");
  const today = new Date().toISOString().slice(0, 10);
  const starterDates = [...stDate.text.matchAll(/\\?"date\\?":\\?"(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
  check("date starter only offers days after today", starterDates.length > 0 && starterDates.every((d) => d > today), starterDates.join(","));
  check("date starter is a who-can-make-it poll", /\\?"pollType\\?":\\?"availability/.test(stDate.text));
  const gallery = await anon.get("/templates");
  check("templates page lists the starters", gallery.status === 200 && gallery.text.includes("/create?starter=dinner") && !gallery.text.includes("/create?starter=ranked"));
  check("signed out, every template opens", gallery.text.includes("/create?starter=design") && !gallery.text.includes(">Pro<"));
  const stBad = await anon.get("/create?starter=nope");
  check("unknown starter opens a blank form", stBad.status === 200 && !visible(stBad.text).includes("We filled in the basics"));
  for (const path of ["/ranked-choice-voting", "/fair-group-decisions"]) {
    const gp = await anon.get(path);
    check(`guide ${path} renders with a canonical`, gp.status === 200 && /rel="canonical" href="[^"]*/.exec(gp.text)?.[0].endsWith(path));
  }
  const sm = await (await fetch(`${B}/sitemap.xml`)).text();
  check(
    "sitemap lists the use-case pages and guides",
    ["/pick-a-restaurant", "/find-a-date", "/ranked-choice-poll", "/ranked-choice-voting", "/fair-group-decisions"].every((p) => sm.includes(p)),
  );

  const og = await fetch(`${B}/p/${anonPollId}/opengraph-image`);
  check("poll link preview renders", og.status === 200 && og.headers.get("content-type") === "image/png");
  const resultsOg = await fetch(`${B}/p/${anonPollId}/results/opengraph-image`);
  const shareImage = await fetch(`${B}/p/${anonPollId}/results/image`);
  check("results link preview and share image render", resultsOg.status === 200 && shareImage.status === 200 && shareImage.headers.get("content-type") === "image/png", `${resultsOg.status} ${shareImage.status}`);
  // --- add the winning date to a calendar ---------------------------------
  const datePoll = await anon.action("createPoll", pollInput(`dinner; date ${run}`, { pollType: "multi", options: [{ kind: "date", date: "2030-03-08", time: "19:30" }, { kind: "date", date: "2030-03-09" }] }));
  const datePollId = datePoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const dateOpts = (await q("select id from options where poll_id=$1 order by position", [datePollId])).map((o) => o.id);
  await voter.action("submitVote", { pollId: datePollId, value: { kind: "multi", selected: [dateOpts[0]] } });
  check("no calendar file while the poll is open", (await anon.get(`/p/${datePollId}/results/calendar`)).status === 404);
  await q("update polls set expires_at = now() - interval '1 minute' where id=$1", [datePollId]);
  const ics = await anon.get(`/p/${datePollId}/results/calendar`);
  check(
    "closed on a date: an .ics with the floating start, 2 hours, escaped title",
    ics.status === 200 && ics.headers.get("content-type")?.startsWith("text/calendar") && ics.text.includes("DTSTART:20300308T193000\r\n") && ics.text.includes("DTEND:20300308T213000\r\n") && ics.text.includes(`SUMMARY:dinner\\; date ${run}`),
    ics.text.slice(0, 400),
  );
  const resultsWithDate = await anon.get(`/p/${datePollId}/results`);
  check("results page offers Add to calendar, Google Calendar and WhatsApp", resultsWithDate.text.includes("Add to calendar") && resultsWithDate.text.includes("Google Calendar") && resultsWithDate.text.includes("WhatsApp"));
  check("no calendar file for a poll that isn't about dates", (await anon.get(`/p/${anonPollId}/results/calendar`)).status === 404);

  check("health route", (await (await fetch(`${B}/api/health`)).json()).db === "up");

  // --- a tie on a closed poll can be settled by lot -----------------------
  const tiePoll = await anon.action("createPoll", pollInput(`tie ${run}`, { pollType: "multi" }));
  const tiePollId = tiePoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const tieOpts = (await q("select id from options where poll_id=$1 order by position", [tiePollId])).map((o) => o.id);
  await voter.action("submitVote", { pollId: tiePollId, value: { kind: "multi", selected: [tieOpts[0], tieOpts[1]] } });
  check("no tie-break while the poll is open", !visible((await anon.get(`/p/${tiePollId}/results`)).text).includes("Pick one for us"));
  await q("update polls set expires_at = now() - interval '1 minute' where id=$1", [tiePollId]);
  check("closed on a tie: Pick one for us", (await anon.get(`/p/${tiePollId}/results`)).text.includes("Pick one for us"));

  // --- ranked: a level runoff goes to the option with more points ----------
  // Each option is one voter's first choice, so the runoff is 1–1; Jahwol is
  // ranked higher overall (5 pts to 4) and must win, though Si is listed first.
  const levelPoll = await anon.action("createPoll", pollInput(`level ${run}`, { options: [text("Si"), text("Jahwol"), text("Ja"), text("Yes")] }));
  const levelPollId = levelPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [si, jahwol, ja, yes] = (await q("select id from options where poll_id=$1 order by position", [levelPollId])).map((o) => o.id);
  await new Browser().action("submitVote", { pollId: levelPollId, value: { kind: "ranked", order: [jahwol, ja, si, yes] } });
  await new Browser().action("submitVote", { pollId: levelPollId, value: { kind: "ranked", order: [si, jahwol, yes, ja] } });
  const levelResults = (await anon.get(`/p/${levelPollId}/results`)).text;
  check(
    "ranked: a 1–1 runoff goes to the option with more points",
    /In the lead: (<!-- -->)?<span[^>]*>[^<]*Jahwol/.test(levelResults) && levelResults.includes("level on votes with"),
  );

  // --- places link to their Google Maps listing ------------------------------
  const place = (title, address, lat, lng) => ({ kind: "place", title, address, url: "", lat, lng });
  const placePoll = await anon.action("createPoll", pollInput(`places ${run}`, { options: [place("Pizzeria Test", "Veldstraat 12, Gent", 51.05, 3.72), place("The Park", "", 51.04, 3.73)] }));
  const placePollId = placePoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [pizzeria, park] = (await q("select id from options where poll_id=$1 order by position", [placePollId])).map((o) => o.id);
  await new Browser().action("submitVote", { pollId: placePollId, value: { kind: "ranked", order: [pizzeria, park] } });
  const listing = `query=${encodeURIComponent("Pizzeria Test, Veldstraat 12, Gent")}`;
  const placeVotePage = (await anon.get(`/p/${placePollId}`)).text;
  const placeResults = (await anon.get(`/p/${placePollId}/results`)).text;
  check(
    "places: Maps links search for name + address, or pin the coordinates",
    placeVotePage.includes(listing) && placeVotePage.includes(`query=${encodeURIComponent("51.04,3.73")}`),
  );
  check("places: the winning place gets an Open in Google Maps button", placeResults.includes("Open in Google Maps") && placeResults.includes(listing));
  // Closed, so it doesn't count toward alice's 5 open polls once she claims it.
  await q("update polls set expires_at = now() - interval '1 minute' where id=$1", [placePollId]);

  // --- who can make it: yes / if need be / no -----------------------------
  const availPoll = await anon.action("createPoll", pollInput(`avail ${run}`, { pollType: "availability", options: [{ kind: "date", date: "2030-05-03" }, { kind: "date", date: "2030-05-04" }, { kind: "date", date: "2030-05-05" }] }));
  const availPollId = availPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [d1, d2, d3] = (await q("select id from options where poll_id=$1 order by position", [availPollId])).map((o) => o.id);
  const a1 = await new Browser().action("submitVote", { pollId: availPollId, value: { kind: "availability", answers: { [d1]: "yes", [d2]: "maybe", [d3]: "no" } } });
  await new Browser().action("submitVote", { pollId: availPollId, value: { kind: "availability", answers: { [d1]: "no", [d2]: "yes", [d3]: "no" } } });
  await new Browser().action("submitVote", { pollId: availPollId, value: { kind: "availability", answers: { [d1]: "maybe", [d2]: "yes", [d3]: "no" } } });
  const badAnswer = await new Browser().action("submitVote", { pollId: availPollId, value: { kind: "availability", answers: { [d1]: "perhaps" } } });
  const wrongKind = await new Browser().action("submitVote", { pollId: availPollId, value: { kind: "multi", selected: [d1] } });
  const availResults = await anon.get(`/p/${availPollId}/results`);
  // d2: 2 yes + 1 if need be = 2.5 points, ahead of d1's 1.5.
  check(
    "who can make it: votes saved, odd answers refused, if need be counts half",
    a1.result?.ok && badAnswer.result?.ok === false && wrongKind.result?.ok === false && availResults.text.includes("2 yes, 1 if need be") && availResults.text.includes("1 yes, 1 if need be") && /In the lead: (<!-- -->)?<span[^>]*>[^<]*4 May/.test(availResults.text),
    JSON.stringify([a1.result, badAnswer.result, wrongKind.result]),
  );
  check("who can make it: the vote page renders", (await anon.get(`/p/${availPollId}`)).text.includes("If need be"));

  // --- pick several: none of these work -----------------------------------
  const nonePoll = await anon.action("createPoll", pollInput(`none ${run}`, { pollType: "multi" }));
  const nonePollId = nonePoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const noneOpts = (await q("select id from options where poll_id=$1 order by position", [nonePollId])).map((o) => o.id);
  const noneVote = await new Browser().action("submitVote", { pollId: nonePollId, value: { kind: "multi", selected: [] } });
  await new Browser().action("submitVote", { pollId: nonePollId, value: { kind: "multi", selected: [noneOpts[0]] } });
  const noneResults = await anon.get(`/p/${nonePollId}/results`);
  check("pick several: none of these is a vote, counted on the results", noneVote.result?.ok && noneResults.text.includes("said none of these work for them") && visible(noneResults.text).includes(">2 votes<"), JSON.stringify(noneVote.result));
  const noneImage = await fetch(`${B}/p/${nonePollId}/results/image`);
  check("pick several: the share image renders with the none-of-these line", noneImage.status === 200 && (await noneImage.arrayBuffer()).byteLength > 0);

  // --- edit (anonymous creator via cookie) --------------------------------
  const edit = await anon.action("updatePoll", { pollId: anonPollId, title: `anon ${run} edited`, pollType: "ranked", showVoters: false, options: [text("A"), text("C")], optionIds: [opts[0], opts[2]], closesAt: null, maxSelections: null, allowVoterEmails: false, allowSuggestions: false, passwordProtected: false });
  const [ve] = await q("select value from votes where poll_id=$1", [anonPollId]);
  const [pe] = await q("select title, expires_at from polls where id=$1", [anonPollId]);
  check("creator edits: option B removed from ballots", edit.redirect && !ve.value.order.includes(opts[1]) && pe.title.endsWith("edited") && pe.expires_at === null, JSON.stringify(edit.result));
  const notMine = await voter.action("updatePoll", { pollId: anonPollId, title: "hijack", pollType: "ranked", showVoters: false, options: [text("X"), text("Y")], optionIds: [null, null], closesAt: null, maxSelections: null, allowVoterEmails: false, allowSuggestions: false, passwordProtected: false });
  check("someone else can't edit", notMine.result?.error?.includes("Only the poll's creator"), JSON.stringify(notMine.result));

  // --- accounts: claim, cap, owner actions, other user refused ------------
  const alice = new Browser();
  alice.jar = new Map(anon.jar); // same browser that created the anon poll
  const a = await signUpAndConfirm(alice, `alice-${run}@pickly.test`);
  check("alice confirmed and signed in", a.confirmed);
  const dash = await alice.get("/my-polls");
  const [claimed] = await q("select owner_id from polls where id=$1", [anonPollId]);
  check("My polls claims the browser's anonymous poll", dash.status === 200 && claimed.owner_id === a.id);
  const ownEmailPoll = await alice.action("createPoll", pollInput(`own email ${run}`, { reminderEmail: `Alice-${run}@pickly.test` }));
  const ownEmailId = ownEmailPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [ownRem] = await q("select confirmed_at from poll_reminders where poll_id=$1", [ownEmailId]);
  check("a signed-in creator's own address needs no confirming", Boolean(ownRem?.confirmed_at), JSON.stringify(ownEmailPoll.result));
  await q("delete from polls where id=$1", [ownEmailId]); // keeps alice under the free open-poll limit

  for (let i = 0; i < 4; i++) await alice.action("createPoll", pollInput(`alice ${i} ${run}`));
  const sixth = await alice.action("createPoll", pollInput(`alice 6 ${run}`));
  check("free account capped at 5 open polls", sixth.result?.error?.includes("5 open polls"), JSON.stringify(sixth.result));
  // Scheduled opening and voter suggestions are free for now (PRO_ONLY).
  const scheduled = await new Browser().action("createPoll", pollInput(`anon sched ${run}`, { startsAt: new Date(Date.now() + 3600e3).toISOString(), allowSuggestions: true }));
  const schedId = scheduled.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [sched] = schedId ? await q("select is_pro, starts_at, allow_suggestions from polls where id=$1", [schedId]) : [];
  check("signed out, a poll can open later and take suggestions", sched && !sched.is_pro && sched.starts_at && sched.allow_suggestions, scheduled.redirect ?? JSON.stringify(scheduled.result));

  const [own] = await q("select id from polls where owner_id=$1 and title like 'alice 0%'", [a.id]);
  const bob = new Browser();
  const b = await signUpAndConfirm(bob, `bob-${run}@pickly.test`);
  check("bob confirmed", b.confirmed);
  for (const [label, act] of [["close", () => bob.action("closePoll", own.id)], ["delete", () => bob.action("deletePoll", own.id)], ["reopen", () => bob.action("reopenPoll", own.id, null)]]) {
    const r = await act();
    check(`bob can't ${label} alice's poll`, Boolean(r.result?.error), JSON.stringify(r.result));
  }
  const [stillThere] = await q("select expires_at from polls where id=$1", [own.id]);
  check("alice's poll untouched", stillThere && stillThere.expires_at !== null && new Date(stillThere.expires_at) > new Date());
  const close = await alice.action("closePoll", own.id);
  const reopen = await alice.action("reopenPoll", own.id, new Date(Date.now() + 7200e3).toISOString());
  check("alice closes and reopens her poll", !close.result?.error && !reopen.result?.error, JSON.stringify([close.result, reopen.result]));
  const del = await alice.action("deletePoll", own.id);
  check("alice deletes her poll", !del.result?.error && (await q("select 1 from polls where id=$1", [own.id])).length === 0);

  // --- templates ----------------------------------------------------------
  const t = await alice.action("savePollAsTemplate", anonPollId);
  const [tplRow] = await q("select id from poll_templates where owner_id=$1", [a.id]);
  check("save own poll as template", !t.result?.error && Boolean(tplRow), JSON.stringify(t.result));
  const tBob = await bob.action("savePollAsTemplate", anonPollId);
  check("bob can't template alice's poll", tBob.result?.error === "Unknown poll.");
  const rn = await bob.action("renameTemplate", tplRow.id, "stolen");
  const dl = await bob.action("deleteTemplate", tplRow.id);
  check("bob can't rename/delete alice's template", Boolean(rn.result?.error) && Boolean(dl.result?.error));
  const rn2 = await alice.action("renameTemplate", tplRow.id, "renamed");
  const [tn] = await q("select name from poll_templates where id=$1", [tplRow.id]);
  check("alice renames her template", !rn2.result?.error && tn.name === "renamed");
  const create = await alice.get(`/create?template=${tplRow.id}`);
  check("create page prefilled from template", create.status === 200 && create.text.includes("Started from your template"));
  const createBob = await bob.get(`/create?template=${tplRow.id}`);
  check("bob can't load alice's template", visible(createBob.text).includes("couldn’t be found"));

  // --- signing in to save a template ----------
  const signInNote = await anon.get("/login?reason=template&next=%2Ftemplates");
  check("sign-in page explains templates need an account", signInNote.text.includes("You need an account to save templates"));
  const back = await alice.get("/login?next=%2Ftemplates");
  const evil = await alice.get("/login?next=%2F%2Fevil.example");
  check("signed in, the sign-in page sends you back (only on this site)", back.location?.endsWith("/templates") && evil.location?.endsWith("/my-polls"), `${back.location} ${evil.location}`);
  const designAnon = await anon.get("/create?starter=design");
  const designFree = await alice.get("/create?starter=design");
  check("the picture template opens for everyone", [designAnon, designFree].every((r) => r.status === 200 && r.text.includes("Design A")), `${designAnon.status} ${designFree.status}`);

  // --- Pro: suggestions ---------------------------------------------------
  await q("insert into subscriptions (user_id) values ($1)", [a.id]);
  const sp = await alice.action("createPoll", pollInput(`pro ${run}`, { allowSuggestions: true }));

  const proPollId = sp.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [pp] = await q("select is_pro, allow_suggestions from polls where id=$1", [proPollId]);
  check("pro poll with suggestions", pp?.is_pro && pp?.allow_suggestions, JSON.stringify(sp.result));
  const s1 = await voter.action("suggestOption", { pollId: proPollId, option: { kind: "text", title: "Suggested D" } });
  const s2 = await voter.action("suggestOption", { pollId: proPollId, option: { kind: "text", title: "Suggested E" } });
  check("voter suggests twice", s1.result?.ok && s2.result?.ok, JSON.stringify([s1.result, s2.result]));
  const sugg = await q("select id, title from option_suggestions where poll_id=$1 order by created_at", [proPollId]);
  const notOwner = await bob.action("resolveSuggestion", { suggestionId: sugg[0].id, approve: true });
  check("bob can't approve", notOwner.result?.ok === false);
  const ap = await alice.action("resolveSuggestion", { suggestionId: sugg[0].id, approve: true });
  const again = await alice.action("resolveSuggestion", { suggestionId: sugg[0].id, approve: true });
  const rj = await alice.action("resolveSuggestion", { suggestionId: sugg[1].id, approve: false });
  const po = await q("select title, position from options where poll_id=$1 order by position", [proPollId]);
  check("approve adds option at the end, once", ap.result?.ok && again.result?.ok === false && po.at(-1).title === "Suggested D" && po.at(-1).position === 3 && po.length === 4);
  check("reject works", rj.result?.ok && (await q("select status from option_suggestions where id=$1", [sugg[1].id]))[0].status === "rejected");

  // --- email invites and reminders ----------------------------------------
  // Links are signed with VOTE_HASH_SECRET, as src/lib/invites.ts signs them.
  const sign = (purpose, value) => createHmac("sha256", process.env.VOTE_HASH_SECRET ?? "dev-only-insecure-salt").update(`${purpose}:${value}`).digest("base64url");
  const inviteToken = (inviteId) => `${inviteId}.${sign("invite", inviteId)}`;
  // "Create and invite by email" lands on the invite page.
  const ip = await alice.action("createPoll", pollInput(`invites ${run}`), "invite");
  const invPollId = ip.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  check("create and invite opens the invite page", ip.redirect?.includes(`/p/${invPollId}/invite`), ip.redirect);
  const inv = (n) => `inv${n}-${run}@pickly.test`;
  const invites = async () => q("select id, email, invited_at, voted, nudge_count from poll_invites where poll_id=$1 order by email", [invPollId]);

  // Free accounts invite too, up to their poll's 20-voter cap.
  const bobPoll = await bob.action("createPoll", pollInput(`bob invites ${run}`));
  const bobPollId = bobPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const freeInvite = await bob.action("sendInvites", bobPollId, inv(9));
  const freeCap = await bob.action("sendInvites", bobPollId, Array.from({ length: 20 }, (_, i) => inv(200 + i)).join(","));
  const notOwner2 = await bob.action("sendInvites", invPollId, inv(9));
  check("free accounts invite to their own polls, up to the voter cap", freeInvite.result?.sent === 1 && freeCap.result?.error?.includes("20") && notOwner2.result?.error === "Unknown poll.", JSON.stringify([freeInvite.result, freeCap.result, notOwner2.result]));

  // Without an account there's no one to send as: sign in first. The invite
  // page then claims a poll this browser made, as My polls does.
  const erin = new Browser();
  const ep = await erin.action("createPoll", pollInput(`erin invites ${run}`));
  const erinPollId = ep.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const anonInvite = await erin.action("sendInvites", erinPollId, inv(9));
  const anonPage = await erin.get(`/p/${erinPollId}/invite`);
  check("signed out, inviting asks you to sign in", anonInvite.result?.error === "Sign in to invite voters." && anonPage.status === 307 && anonPage.location?.includes("reason=invite"), `${JSON.stringify(anonInvite.result)} ${anonPage.status} ${anonPage.location}`);
  const e = await signUpAndConfirm(erin, `erin-${run}@pickly.test`);
  const erinPage = await erin.get(`/p/${erinPollId}/invite`);
  const [erinPoll] = await q("select owner_id from polls where id=$1", [erinPollId]);
  check("after signing in, the invite page claims the poll and opens", erinPage.status === 200 && erinPage.text.includes("Send invites") && erinPoll.owner_id === e.id);
  const badList = await alice.action("sendInvites", invPollId, `${inv(1)}, not-an-email`);
  check("a bad address rejects the whole list", badList.result?.error?.includes("not-an-email") && (await invites()).length === 0, JSON.stringify(badList.result));
  const sentInv = await alice.action("sendInvites", invPollId, `${inv(1)}, ${inv(2)}\n${inv(3).toUpperCase()}; ${inv(1)}`);
  const afterSend = await invites();
  check("invites sent once per address, case-insensitively", sentInv.result?.sent === 3 && afterSend.length === 3 && afterSend.every((i) => i.invited_at), JSON.stringify(sentInv.result));
  const repeat = await alice.action("sendInvites", invPollId, inv(2));
  check("re-inviting someone sends nothing", repeat.result?.sent === 0 && (await invites()).length === 3, JSON.stringify(repeat.result));
  const tooMany = await alice.action("sendInvites", invPollId, Array.from({ length: 28 }, (_, i) => inv(100 + i)).join(","));
  check("capped at 30 invites per poll", tooMany.result?.error?.includes("30") && (await invites()).length === 3, JSON.stringify(tooMany.result));

  // Unsubscribing: the page needs an untampered link, then the no-JS form.
  const unsubEmail = inv(4);
  const unsubQuery = `e=${Buffer.from(unsubEmail).toString("base64url")}&s=${sign("unsubscribe", unsubEmail)}`;
  const unsubPage = await anon.get(`/unsubscribe?${unsubQuery}`);
  const tampered = await anon.get(`/unsubscribe?e=${Buffer.from(inv(5)).toString("base64url")}&s=${sign("unsubscribe", unsubEmail)}`);
  check("unsubscribe page only takes signed links", unsubPage.text.includes("Stop poll emails") && unsubPage.text.includes(unsubEmail) && tampered.text.includes("This link doesn"));
  const form = new FormData();
  form.set(`$ACTION_ID_${ids.unsubscribe.id}`, "");
  form.set("e", Buffer.from(unsubEmail).toString("base64url"));
  form.set("s", sign("unsubscribe", unsubEmail));
  const unsub = await fetch(`${B}/unsubscribe`, { method: "POST", body: form, redirect: "manual", headers: { Origin: B } });
  const optedOutInvite = await alice.action("sendInvites", invPollId, unsubEmail);
  check("an unsubscribed address is skipped", unsub.status === 303 && optedOutInvite.result?.optedOut === 1 && optedOutInvite.result?.sent === 0 && (await invites()).length === 3, `${unsub.status} ${JSON.stringify(optedOutInvite.result)}`);

  // inv1 votes through their link; inv2 votes via the shared link and opens
  // their invite later; inv3 doesn't vote.
  const [i1, i2, i3] = afterSend;
  const invOpts = (await q("select id from options where poll_id=$1 order by position", [invPollId])).map((o) => o.id);
  const ballot = { kind: "ranked", order: invOpts };
  const forged = await new Browser().action("submitVote", { pollId: invPollId, value: ballot, inviteToken: `${i3.id}.forged` });
  const viaLink = await new Browser().action("submitVote", { pollId: invPollId, value: ballot, inviteToken: inviteToken(i1.id) });
  const sharedVoter = new Browser();
  await sharedVoter.action("submitVote", { pollId: invPollId, value: ballot });
  const opensInvite = await sharedVoter.get(`/p/${invPollId}?invite=${inviteToken(i2.id)}`);
  const ticked = await invites();
  check("voting through the link, or opening it after voting, ticks the invite off", forged.result?.ok && viaLink.result?.ok && opensInvite.status === 200 && ticked.map((i) => i.voted).join() === "true,true,false");

  const n1 = await alice.action("remindInvitees", invPollId);
  const n2 = await alice.action("remindInvitees", invPollId);
  check("reminders go only to non-voters, once a day", n1.result?.sent === 1 && n2.result?.error?.includes("24 hours"), JSON.stringify([n1.result, n2.result]));
  await q("update poll_invites set last_nudged_at = now() - interval '25 hours' where poll_id=$1 and last_nudged_at is not null", [invPollId]);
  const n3 = await alice.action("remindInvitees", invPollId);
  await q("update poll_invites set last_nudged_at = now() - interval '25 hours' where poll_id=$1 and last_nudged_at is not null", [invPollId]);
  const n4 = await alice.action("remindInvitees", invPollId);
  check("at most two reminders per person", n3.result?.sent === 1 && n4.result?.error === "There's nobody left to remind." && (await invites())[2].nudge_count === 2, JSON.stringify([n3.result, n4.result]));
  const bobNudge = await bob.action("remindInvitees", invPollId);
  check("bob can't send alice's reminders", bobNudge.result?.error === "Unknown poll.");

  const invPage = await alice.get(`/p/${invPollId}/invite`);
  const invPageBob = await bob.get(`/p/${invPollId}/invite`);
  const invPageFree = await bob.get(`/p/${bobPollId}/invite`);
  check("invite page: owners see their list, others are turned away", invPage.status === 200 && invPage.text.includes(inv(3)) && !invPageBob.text.includes(inv(3)) && visible(invPageBob.text).includes("can’t invite") && invPageFree.text.includes(inv(9)));
  const myPolls = await alice.get("/my-polls");
  check("My polls links to the invite page of open polls", myPolls.text.includes(`/p/${invPollId}/invite`));

  const bobRemove = await bob.action("removeInvite", invPollId, i3.id);
  const remove = await alice.action("removeInvite", invPollId, i3.id);
  check("only the owner removes an invite", Boolean(bobRemove.result?.error) && !remove.result?.error && (await invites()).length === 2);

  // Closing once everyone invited has voted.
  const isClosed = async (id) => (await q("select expires_at <= now() closed from polls where id=$1", [id]))[0]?.closed === true;
  const allPoll = await alice.action("createPoll", pollInput(`all voted ${run}`));
  const allPollId = allPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  await alice.action("sendInvites", allPollId, `${inv(501)}, ${inv(502)}`);
  const allOn = await alice.action("setCloseWhenAllVoted", allPollId, true);
  const bobClose = await bob.action("setCloseWhenAllVoted", allPollId, true);
  const [ac1, ac2] = await q("select id from poll_invites where poll_id=$1 order by email", [allPollId]);
  const allBallot = { kind: "ranked", order: (await q("select id from options where poll_id=$1", [allPollId])).map((o) => o.id) };
  await new Browser().action("submitVote", { pollId: allPollId, value: allBallot, inviteToken: inviteToken(ac1.id) });
  const openAfterOne = !(await isClosed(allPollId));
  // The last one votes through the shared link, then opens their invite.
  const lastVoter = new Browser();
  await lastVoter.action("submitVote", { pollId: allPollId, value: allBallot });
  const openAfterShared = !(await isClosed(allPollId));
  const lastOpens = await lastVoter.get(`/p/${allPollId}?invite=${inviteToken(ac2.id)}`);
  // Every invitee has voted, but the creator hasn't yet.
  const openWithoutCreator = !(await isClosed(allPollId)) && !visible(lastOpens.text).includes("Voting has closed");
  await alice.action("submitVote", { pollId: allPollId, value: allBallot });
  check("close when all voted: stays open until the invitees and the creator have voted, then closes", openAfterShared && openWithoutCreator && allOn.result?.closed === false && bobClose.result?.error === "Unknown poll." && openAfterOne && (await isClosed(allPollId)), JSON.stringify([allOn.result, bobClose.result, openAfterOne, openWithoutCreator]));
  const latePoll = await alice.action("createPoll", pollInput(`all voted late ${run}`));
  const latePollId = latePoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  await alice.action("sendInvites", latePollId, inv(503));
  const [lc1] = await q("select id from poll_invites where poll_id=$1", [latePollId]);
  const lateBallot = { kind: "ranked", order: (await q("select id from options where poll_id=$1", [latePollId])).map((o) => o.id) };
  await new Browser().action("submitVote", { pollId: latePollId, value: lateBallot, inviteToken: inviteToken(lc1.id) });
  await alice.action("submitVote", { pollId: latePollId, value: lateBallot });
  const lateStillOpen = !(await isClosed(latePollId));
  const lateOn = await alice.action("setCloseWhenAllVoted", latePollId, true);
  check("switched on after everyone voted: closes there and then", lateStillOpen && lateOn.result?.closed === true && (await isClosed(latePollId)), JSON.stringify(lateOn.result));

  // The automatic reminder: one round to non-voters, halfway through a
  // poll. Opened two hours ago and closing in one, it was due 30 minutes ago.
  const cronRun = () => fetch(`${B}/api/cron/reminders`, { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  const autoPoll = async (label, emails) => {
    const r = await alice.action("createPoll", pollInput(`auto ${label} ${run}`));
    const id = r.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
    await alice.action("sendInvites", id, emails);
    await q("update polls set created_at = now() - interval '2 hours' where id=$1", [id]);
    return id;
  };
  const nudges = async (id) => (await q("select nudge_count n from poll_invites where poll_id=$1 order by email", [id])).map((r) => r.n).join();
  const autoOn = await autoPoll("on", `${inv(301)}, ${inv(302)}`);
  const [ai1] = await q("select id from poll_invites where poll_id=$1 order by email", [autoOn]);
  await new Browser().action("submitVote", { pollId: autoOn, value: { kind: "ranked", order: (await q("select id from options where poll_id=$1", [autoOn])).map((o) => o.id) }, inviteToken: inviteToken(ai1.id) });
  const autoOff = await autoPoll("off", inv(303));
  const offResult = await alice.action("setAutoRemind", autoOff, false);
  const autoRecent = await autoPoll("recent", inv(304));
  await alice.action("remindInvitees", autoRecent);
  const notYet = await alice.action("createPoll", pollInput(`auto later ${run}`));
  const notYetId = notYet.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  await alice.action("sendInvites", notYetId, inv(305));
  const autoPage = await alice.get(`/p/${autoOn}/invite`);
  await cronRun();
  await cronRun();
  const [{ at }] = await q("select invites_auto_reminded_at at from polls where id=$1", [autoOn]);
  check("the automatic reminder goes once, to non-voters only", (await nudges(autoOn)) === "0,1" && at !== null, await nudges(autoOn));
  check("turned off, no automatic reminder", !offResult.result?.error && (await nudges(autoOff)) === "0");
  check("no automatic reminder right after one sent by hand", (await nudges(autoRecent)) === "1");
  check("no automatic reminder before it's due", (await nudges(notYetId)) === "0");
  check("invite page offers the automatic reminder and says you can remind people", autoPage.text.includes("Remind automatically before voting closes") && autoPage.text.includes("remind anyone who hasn"));

  await alice.action("closePoll", invPollId);
  await fetch(`${B}/api/cron/reminders`, { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  check("closing the poll deletes its invites", (await invites()).length === 0);
  await q("delete from email_opt_outs where email_hash=$1", [sign("opt-out", unsubEmail)]);

  // --- password-protected polls --------------------------------------------
  const shortPw = await alice.action("createPoll", pollInput(`pw short ${run}`, { password: "abc" }));
  check("poll passwords need 4 characters", shortPw.result?.error?.includes("at least 4"), JSON.stringify(shortPw.result));
  const pw = await alice.action("createPoll", pollInput(`secret ${run}`, { password: "open sesame" }));
  const pwPollId = pw.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [pwRow] = await q("select password_hash from polls where id=$1", [pwPollId]);
  check("password stored hashed", Boolean(pwRow?.password_hash) && !pwRow.password_hash.includes("open sesame"), JSON.stringify(pw.result));
  const pwOpts = (await q("select id from options where poll_id=$1 order by position", [pwPollId])).map((o) => o.id);
  const pwBallot = { kind: "ranked", order: pwOpts };

  const stranger = new Browser();
  const lockedPage = await stranger.get(`/p/${pwPollId}`);
  const lockedResults = await stranger.get(`/p/${pwPollId}/results`);
  const lockedBallots = await fetch(`${B}/api/polls/${pwPollId}/ballots`);
  check("without the password: no share image", (await stranger.get(`/p/${pwPollId}/results/image`)).status === 403);
  check("without the password: no title, no options, no ballots", [lockedPage, lockedResults].every((r) => r.status === 200 && r.text.includes("This poll has a password") && !r.text.includes(`secret ${run}`) && r.text.includes("Password-protected poll")) && lockedBallots.status === 403);
  const lockedVote = await stranger.action("submitVote", { pollId: pwPollId, value: pwBallot });
  check("without the password: voting refused", lockedVote.result?.ok === false && lockedVote.result.error.includes("password"), JSON.stringify(lockedVote.result));
  const wrongPw = await stranger.action("unlockPoll", { pollId: pwPollId, password: "open says me" });
  check("wrong password refused, nothing remembered", wrongPw.result?.ok === false && !stranger.jar.has("pickly_unlocked"), JSON.stringify(wrongPw.result));
  const rightPw = await stranger.action("unlockPoll", { pollId: pwPollId, password: "open sesame" });
  const unlockedPage = await stranger.get(`/p/${pwPollId}`);
  const unlockedVote = await stranger.action("submitVote", { pollId: pwPollId, value: pwBallot });
  check("right password unlocks the poll in that browser", rightPw.result?.ok && unlockedPage.text.includes(`secret ${run}`) && unlockedVote.result?.ok, JSON.stringify([rightPw.result, unlockedVote.result]));
  check("unlocked, the share image works", (await stranger.get(`/p/${pwPollId}/results/image`)).status === 200);
  check("the creator never needs it", (await alice.get(`/p/${pwPollId}`)).text.includes(`secret ${run}`));

  // The creator cookie is signed: a poll id from a share link isn't enough.
  const anonPw = new Browser();
  const anonPwRes = await anonPw.action("createPoll", pollInput(`anon secret ${run}`, { password: "open sesame" }));
  const anonPwId = anonPwRes.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const ballotsAs = async (b) => (await b.get(`/api/polls/${anonPwId}/ballots`)).status;
  const forger = (value) => Object.assign(new Browser(), { jar: new Map([["pickly_created", encodeURIComponent(JSON.stringify([value]))]]) });
  check("an anonymous creator opens their password poll", (await ballotsAs(anonPw)) === 200 && (await anonPw.get(`/p/${anonPwId}`)).text.includes(`anon secret ${run}`));
  check("a hand-made creator cookie opens nothing", (await ballotsAs(forger(anonPwId))) === 403 && (await ballotsAs(forger(`${anonPwId}.forged`))) === 403);
  const thief = forger(anonPwId);
  await signUpAndConfirm(thief, `thief-${run}@pickly.test`);
  await thief.get("/my-polls");
  const [anonPwRow] = await q("select owner_id from polls where id=$1", [anonPwId]);
  check("…nor claims the poll on sign-in", anonPwRow?.owner_id === null);

  // Signing up someone else's address: their confirmation drops your password.
  const squatted = `squatted-${run}@pickly.test`;
  const squatter = new Browser();
  await squatter.action("signUp", { email: squatted, password: "squatter-pass" });
  const owner = new Browser();
  const ownerToken = await createEmailVerificationToken(BETTER_AUTH_SECRET, squatted);
  await owner.get(`/api/auth/verify-email?token=${ownerToken}&callbackURL=${encodeURIComponent("/login?confirmed=1")}`);
  const squatIn = await squatter.action("signIn", { email: squatted, password: "squatter-pass" });
  const direct = await fetch(`${B}/api/auth/sign-in/email`, { method: "POST", headers: { "Content-Type": "application/json", Origin: B }, body: JSON.stringify({ email: squatted, password: "x" }) });
  check("Better Auth's own sign-in endpoint is closed (the actions' limits can't be skipped)", direct.status === 404);
  check("confirming from another browser drops the password set at sign-up", squatIn.result?.error && (await owner.get("/my-polls")).status === 200, JSON.stringify(squatIn.result));

  await alice.action("sendInvites", pwPollId, inv(400));
  const [pwInvite] = await q("select id from poll_invites where poll_id=$1", [pwPollId]);
  const invitee = new Browser();
  const viaInvite = await invitee.get(`/p/${pwPollId}?invite=${inviteToken(pwInvite.id)}`);
  const inviteVote = await invitee.action("submitVote", { pollId: pwPollId, value: pwBallot, inviteToken: inviteToken(pwInvite.id) });
  const forgedInvite = await new Browser().get(`/p/${pwPollId}?invite=${pwInvite.id}.forged`);
  check("an invite link opens it without the password; a forged one doesn't", viaInvite.text.includes(`secret ${run}`) && inviteVote.result?.ok && forgedInvite.text.includes("This poll has a password"), JSON.stringify(inviteVote.result));
  await invitee.action("unlockWithInvite", pwPollId, inviteToken(pwInvite.id));
  check("an invitee's browser remembers it, so results open without the link", (await invitee.get(`/p/${pwPollId}/results`)).text.includes(`secret ${run}`));

  const pwEdit = (extra) => alice.action("updatePoll", { pollId: pwPollId, title: `secret ${run}`, pollType: "ranked", showVoters: false, options: [text("A"), text("B"), text("C")], optionIds: pwOpts, closesAt: new Date(Date.now() + 3600e3).toISOString(), maxSelections: null, allowVoterEmails: false, allowSuggestions: false, ...extra });
  const kept = await pwEdit({ passwordProtected: true });
  const [keptRow] = await q("select password_hash from polls where id=$1", [pwPollId]);
  check("editing without a new password keeps it", kept.redirect && keptRow.password_hash === pwRow.password_hash, JSON.stringify(kept.result));
  await pwEdit({ passwordProtected: true, password: "new secret" });
  check("a new password locks out browsers that had the old one", (await stranger.get(`/p/${pwPollId}`)).text.includes("This poll has a password"));
  await pwEdit({ passwordProtected: false });
  const [openRow] = await q("select password_hash from polls where id=$1", [pwPollId]);
  check("turning the password off opens the poll to anyone with the link", openRow.password_hash === null && (await new Browser().get(`/p/${pwPollId}`)).text.includes(`secret ${run}`));
  const noPwYet = await alice.action("updatePoll", { pollId: invPollId, title: `invites ${run}`, pollType: "ranked", showVoters: false, options: [text("A"), text("B"), text("C")], optionIds: invOpts, closesAt: null, maxSelections: null, allowVoterEmails: false, allowSuggestions: false, passwordProtected: true });
  check("switching a password on needs the password", noPwYet.result?.error?.includes("Enter a password"), JSON.stringify(noPwYet.result));

  // --- image uploads (only on the Worker, which has the R2 binding) -------
  // A 1x1 PNG, and HTML pretending to be one.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  const upload = (browser, body, type) =>
    fetch(`${B}/api/uploads`, { method: "POST", headers: { "Content-Type": type, cookie: browser.cookieHeader(), Origin: B }, body });
  const up = await upload(alice, png, "image/png");
  const uj = await up.json();
  if (up.status === 503) {
    console.log("- image uploads skipped: no R2 binding here (run against `npm run preview:cf`)");
  } else {
    check("pro account uploads an image", uj.ok && /\/i\/[\w-]{21}\.png$/.test(uj.url), JSON.stringify(uj));
    const served = await fetch(`${B}${new URL(uj.url).pathname}`);
    check("image served with its type, cached, nosniff", served.status === 200 && served.headers.get("content-type") === "image/png" && served.headers.get("x-content-type-options") === "nosniff" && /immutable/.test(served.headers.get("cache-control") ?? ""));
    const fake = await upload(alice, Buffer.from("<html><script>alert(1)</script></html>"), "image/png");
    check("HTML posing as a PNG refused", fake.status === 415);
    const svg = await upload(alice, Buffer.from("<svg/>"), "image/svg+xml");
    check("SVG refused", svg.status === 415);
    const free = await upload(bob, png, "image/png");
    const fj = await free.json();
    check("free account uploads an image", fj.ok === true, JSON.stringify(fj));
    const anonUpload = await upload(new Browser(), png, "image/png");
    check("signed-out visitor uploads an image", (await anonUpload.json()).ok === true);
    const imageOptions = { options: [{ kind: "image", imageUrl: uj.url, title: "" }, { kind: "image", imageUrl: uj.url, title: "" }] };
    const imgPoll = await alice.action("createPoll", pollInput(`img ${run}`, imageOptions));
    check("pro poll with uploaded images", Boolean(imgPoll.redirect), JSON.stringify(imgPoll.result));
    const freeImgPoll = await bob.action("createPoll", pollInput(`free img ${run}`, imageOptions));
    const freeImgId = freeImgPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
    const [fip] = await q("select is_pro from polls where id=$1", [freeImgId]);
    check("free account makes an image poll", fip?.is_pro === false, JSON.stringify(freeImgPoll.result));
    const anonImgPoll = await new Browser().action("createPoll", pollInput(`anon img ${run}`, imageOptions));
    check("signed-out visitor makes an image poll", Boolean(anonImgPoll.redirect), JSON.stringify(anonImgPoll.result));
    check("unknown image key is 404", (await fetch(`${B}/i/aaaaaaaaaaaaaaaaaaaaa.png`)).status === 404);
  }

  // Only pictures uploaded here pass the content check, so links elsewhere are refused.
  const outside = await bob.action("createPoll", pollInput(`outside img ${run}`, { options: [{ kind: "image", imageUrl: "https://elsewhere.test/i/aaaaaaaaaaaaaaaaaaaaa.png", title: "" }, { kind: "image", imageUrl: "https://elsewhere.test/a.png", title: "" }] }));
  check("image hosted elsewhere refused", !outside.redirect && /uploaded here/.test(outside.result?.error ?? ""), JSON.stringify(outside.result));

  // --- reporting a poll ---------------------------------------------------
  const reporter = new Browser();
  const r1 = await reporter.action("reportPoll", { pollId: proPollId, reason: "spam", details: "selling stuff" });
  const r2 = await reporter.action("reportPoll", { pollId: proPollId, reason: "images" });
  const reports = await q("select reason, details from poll_reports where poll_id=$1", [proPollId]);
  check("report stored once per browser", r1.result?.ok && r2.result?.ok && reports.length === 1 && reports[0].reason === "spam" && reports[0].details === "selling stuff", JSON.stringify([r1.result, r2.result, reports]));
  const badReason = await reporter.action("reportPoll", { pollId: proPollId, reason: "boring" });
  check("unknown report reason refused", badReason.result?.ok === false);
  const missing = await reporter.action("reportPoll", { pollId: "00000000-0000-4000-8000-000000000000", reason: "spam" });
  check("report on a missing poll refused", missing.result?.ok === false);

  // --- contact form ---------------------------------------------------------
  const visitor = new Browser();
  const honeypot = await visitor.action("sendContactMessage", { email: `bot-${run}@pickly.test`, message: "Buy cheap watches now", website: "https://spam.test" });
  check("contact honeypot looks accepted", honeypot.result?.ok === true, JSON.stringify(honeypot.result));
  const badContact = await visitor.action("sendContactMessage", { email: "not an email", message: "Hello there, a question" });
  check("contact needs a real email", badContact.result?.ok === false && /email/i.test(badContact.result.error), JSON.stringify(badContact.result));
  const contactPage = await visitor.get("/contact");
  check("contact and privacy pages load", contactPage.status === 200 && (await visitor.get("/privacy")).status === 200);

  // --- signing in folds browser votes into the account --------------------
  const carol = new Browser();
  const proOptions = (await q("select id from options where poll_id=$1 order by position", [proPollId])).map((o) => o.id);
  const cv = await carol.action("submitVote", { pollId: proPollId, value: { kind: "ranked", order: proOptions } });
  const before = await q("select participant_hash from votes where poll_id=$1", [proPollId]);
  const c = await signUpAndConfirm(carol, `carol-${run}@pickly.test`);
  await carol.get("/my-polls");
  const after = await q("select participant_hash from votes where poll_id=$1", [proPollId]);
  const [part] = await q("select count(*)::int n from poll_participations where user_id=$1 and poll_id=$2", [c.id, proPollId]);
  check("carol's anonymous vote moved to her account", cv.result?.ok && before.length === 1 && after.length === 1 && after[0].participant_hash !== before[0].participant_hash && part.n === 1);
  const mp = await carol.get("/my-polls");
  check("My polls lists it under Voted in", mp.text.includes(`pro ${run}`));

  // --- password reset, as for an account moved without a password --------
  const moved = `moved-${run}@pickly.test`;
  const [{ id: movedId }] = await q("insert into users (name, email, email_verified) values ($1, $1, true) returning id", [moved]);
  const dave = new Browser();
  const noPass = await dave.action("signIn", { email: moved, password: "anything-at-all" });
  check("moved account can't sign in before a reset", Boolean(noPass.result?.error));
  const ask = await dave.action("requestPasswordReset", moved);
  const askUnknown = await dave.action("requestPasswordReset", `nobody-${run}@pickly.test`);
  check("reset request answers the same for unknown addresses", ask.result?.ok && askUnknown.result?.message === ask.result?.message);
  const [tokenRow] = await q("select identifier from verifications where value=$1 and identifier like 'reset-password:%'", [movedId]);
  const resetToken = tokenRow?.identifier.split(":")[1];
  const landing = await dave.get(`/api/auth/reset-password/${resetToken}?callbackURL=${encodeURIComponent("/reset-password")}`);
  check("emailed reset link lands on /reset-password with the token", landing.status === 302 && landing.location?.includes(`/reset-password?token=${resetToken}`), landing.location);
  const set = await dave.action("resetPassword", { token: resetToken, password: "brand-new-pass" });
  const reuse = await dave.action("resetPassword", { token: resetToken, password: "another-pass-1" });
  const signin = await dave.action("signIn", { email: moved, password: "brand-new-pass" });
  check("new password set once, then signs in", set.result?.ok && Boolean(reuse.result?.error) && signin.result?.ok, JSON.stringify([set.result, reuse.result, signin.result]));
  check("reset page renders", (await dave.get("/reset-password")).status === 200);
  const terms = await dave.get("/terms");
  check("terms page renders and the footer links to it", terms.status === 200 && terms.text.includes("Terms of use") && terms.text.includes('href="/terms"'));
  // --- poll card (MCP App) in AI chats -----------------------------------
  const rpc = async (method, params) => (await (await fetch(`${B}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  })).json()).result;
  const listedTools = (await rpc("tools/list", {})).tools;
  check("create_poll and get_results point at the poll card",
    ["create_poll", "get_results"].every((n) => listedTools.find((t) => t.name === n)?._meta?.ui?.resourceUri === "ui://pickly/poll-card"));
  const card = (await rpc("resources/read", { uri: "ui://pickly/poll-card" }))?.contents?.[0];
  check("the poll card is served as an MCP App that loads its client from this site",
    card?.mimeType === "text/html;profile=mcp-app" && card.text.includes(`${B}/mcp-app/ext-apps-1.7.5.js`) && card._meta?.ui?.csp?.resourceDomains?.[0] === B);
  const cardPoll = (await rpc("tools/call", { name: "create_poll", arguments: { question: `card ${run}`, options: [{ title: "A" }, { title: "B" }] } }))?.structuredContent;
  check("create_poll returns what the card draws",
    cardPoll?.question === `card ${run}` && cardPoll.votes === 0 && cardPoll.standings?.length === 2 && cardPoll.voteUrl?.endsWith(`/p/${cardPoll.pollId}`));
  check("the card's client script is served", (await fetch(`${B}/mcp-app/ext-apps-1.7.5.js`)).ok);
  const registryProof = await dave.get("/.well-known/mcp-registry-auth");
  check("MCP Registry domain proof is served as plain text", registryProof.status === 200 && registryProof.text.startsWith("v=MCPv1; k=ed25519; p="));

  // --- map usage counts -----------------------------------------------------
  // Counts only: nothing typed and no coordinates may reach the analytics.
  const secretQuery = "zzqmapcountcheck";
  const searched = await dave.get(`/api/places?q=${secretQuery}`);
  const looked = await dave.get("/api/places/reverse?lat=50.8467&lng=4.3525");
  const listed = await dave.get("/api/places/nearby?category=cafe&bbox=50.84,4.35,50.85,4.36");
  const mapBeacon = (props) => fetch(`${B}/api/events`, {
    method: "POST",
    headers: { "Sec-Fetch-Site": "same-origin" },
    body: JSON.stringify({ name: "map_shown", path: "/p/:id", props }),
  });
  check("a map being shown is counted", (await mapBeacon({ map: "poll" })).status === 204);
  check("a map count can't carry anything else", (await mapBeacon({ map: "poll", at: "50.8,4.3" })).status === 400);
  const mapEvents = await q(
    "select name, props from analytics_events where name in ('map_shown', 'place_search', 'place_lookup', 'place_nearby') and created_at > now() - interval '5 minutes'",
  );
  const counted = (name) => mapEvents.some((e) => e.name === name);
  check("map use is counted when the lookups work",
    counted("map_shown") &&
      (searched.status !== 200 || counted("place_search")) &&
      (looked.status !== 200 || counted("place_lookup")) &&
      (listed.status !== 200 || counted("place_nearby")),
    JSON.stringify(mapEvents.map((e) => e.name)));
  const mapKept = JSON.stringify(mapEvents);
  check("map counts keep no search text or coordinates", !mapKept.includes(secretQuery) && !mapKept.includes("50.8"), mapKept);
  // --- MCP: every poll option, and managing with the key --------------------
  let mcpRpcId = 0;
  const mcp = async (name, args) => {
    const res = await fetch(B + "/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++mcpRpcId, method: "tools/call", params: { name, arguments: args } }),
    });
    const body = await res.json();
    return { ...body.result, text: body.result?.content?.[0]?.text ?? JSON.stringify(body) };
  };
  const mcpListed = await fetch(B + "/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++mcpRpcId, method: "tools/list" }) }).then((r) => r.json());
  check("MCP lists the manage tools", ["create_poll", "get_results", "review_suggestion", "close_poll"].every((n) => mcpListed.result?.tools?.some((t) => t.name === n)));

  const mcpMade = await mcp("create_poll", {
    showVoters: false,
    question: `mcp full ${run}`, votingStyle: "ranked", options: [{ title: "A" }, { title: "B" }],
    stayOpen: true, allowSuggestions: true, password: "open-sesame", allowVoterEmails: true,
  });
  const mcpPoll = mcpMade.structuredContent ?? {};
  const [mcpRow] = mcpPoll.pollId ? await q("select allow_suggestions, allow_voter_emails, password_hash is not null as pw, expires_at, owner_id, manage_key_hash from polls where id=$1", [mcpPoll.pollId]) : [];
  check("MCP poll with suggestions, password, voter emails, no close", mcpRow?.allow_suggestions && mcpRow.allow_voter_emails && mcpRow.pw && mcpRow.expires_at === null && mcpRow.owner_id === null, mcpMade.text);
  check("MCP poll stores only the key's hash", mcpRow?.manage_key_hash?.length === 64 && !mcpMade.text.includes(mcpRow.manage_key_hash) && mcpMade.text.includes(mcpPoll.manageKey));

  const mcpOpens = new Date(Date.now() + 2 * 3600e3).toISOString();
  const mcpLater = await mcp("create_poll", { showVoters: false, question: `mcp later ${run}`, options: [{ title: "A" }, { title: "B" }], opensAt: mcpOpens, closesInHours: 3, resultsEmail: `mcp-${run}@pickly.test` });
  const [mcpLaterRow] = mcpLater.structuredContent?.pollId ? await q("select starts_at, expires_at from polls where id=$1", [mcpLater.structuredContent.pollId]) : [];
  const [mcpRem] = mcpLater.structuredContent?.pollId ? await q("select count(*)::int n from poll_reminders where poll_id=$1", [mcpLater.structuredContent.pollId]) : [{}];
  check("MCP poll opens later, closes 3h after opening, emails the creator", mcpLaterRow && Math.abs(new Date(mcpLaterRow.starts_at) - new Date(mcpOpens)) < 1000 && Math.abs(new Date(mcpLaterRow.expires_at) - new Date(mcpLaterRow.starts_at) - 3 * 3600e3) < 60e3 && mcpRem.n === 1, mcpLater.text);
  const mcpBoth = await mcp("create_poll", { showVoters: false, question: `mcp mcpBoth ${run}`, options: [{ title: "A" }, { title: "B" }], stayOpen: true, closesInHours: 2 });
  check("MCP refuses stayOpen with closesInHours", mcpBoth.isError === true);
  const mcpEarly = await mcp("close_poll", { poll: mcpLater.structuredContent?.voteUrl ?? "", manageKey: mcpLater.structuredContent?.manageKey ?? "" });
  check("MCP won't close a poll that hasn't opened", mcpEarly.isError === true && mcpEarly.text.includes("hasn't opened"), mcpEarly.text);

  const mcpLocked = await mcp("get_results", { poll: mcpPoll.voteUrl });
  const mcpKeyed = await mcp("get_results", { poll: mcpPoll.voteUrl, manageKey: mcpPoll.manageKey });
  const mcpWrongKey = await mcp("get_results", { poll: mcpPoll.voteUrl, manageKey: "not-the-key" });
  const mcpOtherKey = await mcp("get_results", { poll: mcpPoll.voteUrl, manageKey: mcpLater.structuredContent?.manageKey });
  check("password poll's results need the manage key", mcpLocked.isError && !mcpKeyed.isError && mcpWrongKey.isError && mcpOtherKey.isError, mcpKeyed.text);

  const mcpVoter = new Browser();
  await mcpVoter.action("unlockPoll", { pollId: mcpPoll.pollId, password: "open-sesame" });
  const mcpSuggested = await mcpVoter.action("suggestOption", { pollId: mcpPoll.pollId, option: { kind: "text", title: `From a voter ${run}` } });
  await mcpVoter.action("suggestOption", { pollId: mcpPoll.pollId, option: { kind: "text", title: `Second idea ${run}` } });
  const mcpInbox = await mcp("get_results", { poll: mcpPoll.pollId, manageKey: mcpPoll.manageKey });
  const mcpPending = mcpInbox.structuredContent?.pendingSuggestions ?? [];
  check("voter suggests on the MCP poll, get_results lists it", mcpSuggested.result?.ok && mcpPending.length === 2 && mcpInbox.text.includes("From a voter"), mcpInbox.text);
  const mcpNoKey = await mcp("review_suggestion", { poll: mcpPoll.pollId, manageKey: "nope", suggestionId: mcpPending[0]?.id, approve: true });
  const mcpOtherPoll = await mcp("review_suggestion", { poll: mcpLater.structuredContent?.pollId, manageKey: mcpLater.structuredContent?.manageKey, suggestionId: mcpPending[0]?.id, approve: true });
  const mcpApproved = await mcp("review_suggestion", { poll: mcpPoll.pollId, manageKey: mcpPoll.manageKey, suggestionId: mcpPending[0]?.id, approve: true });
  const mcpRejected = await mcp("review_suggestion", { poll: mcpPoll.pollId, manageKey: mcpPoll.manageKey, suggestionId: mcpPending[1]?.id, approve: false });
  const [{ n: mcpOptions }] = await q("select count(*)::int n from options where poll_id=$1", [mcpPoll.pollId]);
  check("review_suggestion needs this poll's key, then approves and rejects", mcpNoKey.isError && mcpOtherPoll.isError && !mcpApproved.isError && !mcpRejected.isError && mcpOptions === 3, JSON.stringify([mcpOtherPoll.text, mcpApproved.text, mcpRejected.text]));

  const mcpManager = new Browser();
  const mcpPage = await mcpManager.get(`/p/${mcpPoll.pollId}/manage`);
  const mcpBadLink = await mcpManager.action("openManageLink", { pollId: mcpPoll.pollId, key: "not-the-key" });
  const mcpEditBefore = await mcpManager.get(`/p/${mcpPoll.pollId}/edit`);
  check("manage page asks first, and hides a password poll's title", mcpPage.status === 200 && mcpPage.text.includes("Manage this poll?") && !mcpPage.text.includes(`mcp full ${run}`) && !mcpManager.jar.has("pickly_created"));
  check("a wrong manage key is refused", mcpBadLink.result?.error?.includes("doesn't work") && visible(mcpEditBefore.text).includes("can’t edit"), JSON.stringify(mcpBadLink.result));
  check("the manage key is in the link's fragment, out of servers and analytics", mcpPoll.manageUrl?.endsWith(`/manage#${mcpPoll.manageKey}`), mcpPoll.manageUrl);
  const mcpGoodLink = await mcpManager.action("openManageLink", { pollId: mcpPoll.pollId, key: mcpPoll.manageKey });
  const mcpEditAfter = await mcpManager.get(`/p/${mcpPoll.pollId}/edit`);
  check("confirming the manage link lets that browser edit the poll", mcpGoodLink.redirect?.includes(`/p/${mcpPoll.pollId}`) && !mcpEditAfter.text.includes("can&#x27;t edit"), mcpGoodLink.redirect ?? JSON.stringify(mcpGoodLink.result));
  check("the manage page sends someone who can manage straight to the poll", (await mcpManager.get(`/p/${mcpPoll.pollId}/manage`)).status === 307);

  const mcpClosed = await mcp("close_poll", { poll: mcpPoll.voteUrl, manageKey: mcpPoll.manageKey });
  const [mcpClosedRow] = await q("select expires_at from polls where id=$1", [mcpPoll.pollId]);
  check("close_poll ends voting and returns the final results", !mcpClosed.isError && mcpClosed.structuredContent?.closed === true && mcpClosedRow.expires_at !== null, mcpClosed.text);

  // Signing in takes the poll over from the key for good.
  const mcpClaimer = new Browser();
  await signUpAndConfirm(mcpClaimer, `mcp-claim-${run}@pickly.test`);
  await mcpClaimer.action("openManageLink", { pollId: mcpPoll.pollId, key: mcpPoll.manageKey });
  await mcpClaimer.get("/my-polls");
  const [mcpClaimed] = await q("select owner_id, manage_key_hash from polls where id=$1", [mcpPoll.pollId]);
  const mcpOwnedKey = await mcp("get_results", { poll: mcpPoll.pollId, manageKey: mcpPoll.manageKey });
  await q("update polls set owner_id=null where id=$1", [mcpPoll.pollId]);
  const mcpOrphanKey = await mcp("get_results", { poll: mcpPoll.pollId, manageKey: mcpPoll.manageKey });
  const mcpOrphanLink = await new Browser().action("openManageLink", { pollId: mcpPoll.pollId, key: mcpPoll.manageKey });
  check("manage key ends when the poll joins an account, even if the account goes", mcpClaimed.owner_id && mcpClaimed.manage_key_hash === null && mcpOwnedKey.isError === true && mcpOrphanKey.isError === true && Boolean(mcpOrphanLink.result?.error), JSON.stringify(mcpClaimed));

  // --- which assistant -----------------------------------------------------
  // Counts only: a tool's arguments hold poll content and manage keys.
  const mcpConnect = (clientName, userAgent = "e2e") => fetch(B + "/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": userAgent },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++mcpRpcId, method: "initialize", params: { protocolVersion: "2025-06-18", clientInfo: { name: clientName } } }),
  });
  const connected = await mcpConnect("claude-ai");
  await mcpConnect("<b>odd client</b>");
  await mcpConnect(undefined, "openai-mcp/1.0.0");
  check("MCP still connects while counting", connected.status === 200 && (await connected.json()).result?.serverInfo?.name === "pickly");
  const assistantEvents = await q("select name, props from analytics_events where name in ('mcp_connect', 'mcp_tool') and created_at > now() - interval '5 minutes'");
  const connectedAs = assistantEvents.filter((e) => e.name === "mcp_connect").map((e) => e.props.assistant);
  check("assistants are counted by a clean name", ["Claude", "ChatGPT"].every((n) => connectedAs.includes(n)) && !connectedAs.some((n) => /[<>\s]/.test(n) && n !== "Claude Code"), JSON.stringify(connectedAs));
  const toolEvents = assistantEvents.filter((e) => e.name === "mcp_tool");
  check("MCP tool calls are counted, with failures", toolEvents.some((e) => e.props.tool === "create_poll" && e.props.ok === true) && toolEvents.some((e) => e.props.ok === false));
  const assistantKept = JSON.stringify(assistantEvents);
  check("assistant counts keep no poll content or manage keys", !assistantKept.includes(run) && !assistantKept.includes(mcpPoll.manageKey), assistantKept.slice(0, 300));

  // --- who voted what ----------------------------------------------------------
  const nmCreator = new Browser();
  const nmUnchosen = await nmCreator.action("createPoll", pollInput(`named unchosen ${run}`, { showVoters: null }));
  const nmNoNames = await nmCreator.action("createPoll", pollInput(`named empty ${run}`, { showVoters: true, voterNames: [] }));
  const nmDupes = await nmCreator.action("createPoll", pollInput(`named dupes ${run}`, { showVoters: true, voterNames: ["Sam", "sam"] }));
  check("a poll has to choose about names, list some, each once", nmUnchosen.result?.error?.includes("Choose whether") && nmNoNames.result?.error?.includes("Add the names") && nmDupes.result?.error?.includes("only be on the list once"), JSON.stringify([nmUnchosen.result, nmNoNames.result, nmDupes.result]));

  const nmMade = await nmCreator.action("createPoll", pollInput(`named ${run}`, { pollType: "multi", showVoters: true, voterNames: ["Sam", "Noor Haddad", "Jules"] }));
  const nmId = nmMade.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const nmVoters = nmId ? await q("select id, name from poll_voters where poll_id=$1 order by position", [nmId]) : [];
  const nmOpts = nmId ? await q("select id from options where poll_id=$1 order by position", [nmId]) : [];
  const nmVoter = (name) => nmVoters.find((v) => v.name === name)?.id;
  check("named poll stores its names in order", nmVoters.map((v) => v.name).join("|") === "Sam|Noor Haddad|Jules", nmMade.redirect ?? JSON.stringify(nmMade.result));

  const nmA = new Browser(), nmB = new Browser();
  const nmPage = await nmA.get(`/p/${nmId}`);
  check("voting page asks who you are", nmPage.text.includes("Who are you?") && nmPage.text.includes("Noor Haddad"));
  const nmNoName = await nmA.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[0].id] } });
  const nmSam = await nmA.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[0].id, nmOpts[1].id] }, voterId: nmVoter("Sam") });
  const nmSteal = await nmB.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[2].id] }, voterId: nmVoter("Sam") });
  const nmNoor = await nmB.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[0].id] }, voterId: nmVoter("Noor Haddad") });
  const nmAgain = await nmA.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[1].id] }, voterId: nmVoter("Sam") });
  check("a vote needs a name, a used name is locked, its owner can change the vote", nmNoName.result?.error?.includes("Pick your name") && nmSam.result?.ok && nmSteal.result?.error?.includes("Sam has already voted") && nmNoor.result?.ok && nmAgain.result?.ok, JSON.stringify([nmNoName.result, nmSteal.result, nmNoor.result]));
  const nmTaken = await nmB.get(`/p/${nmId}`);
  check("the voting page marks used names", (nmTaken.text.match(/>voted</g) ?? []).length === 1, String((nmTaken.text.match(/>voted</g) ?? []).length));

  const nmBallots = JSON.parse((await nmA.get(`/api/polls/${nmId}/ballots`)).text);
  const nmResults = await nmA.get(`/p/${nmId}/results`);
  check("results carry names: ballots, initials and who hasn't voted", nmBallots.every((b) => b.voter_id) && nmResults.text.includes("Not voted yet") && nmResults.text.includes("Jules") && !JSON.stringify(nmBallots).includes("participant"), JSON.stringify(nmBallots));

  const nmFreeByVoter = await nmB.action("freeVoterName", { pollId: nmId, voterId: nmVoter("Sam") });
  const nmFree = await nmCreator.action("freeVoterName", { pollId: nmId, voterId: nmVoter("Sam") });
  const [{ n: nmLeft }] = await q("select count(*)::int n from votes where poll_id=$1", [nmId]);
  const nmSwitch = await nmB.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[2].id] }, voterId: nmVoter("Sam") });
  const nmAfter = await q("select v.name from votes x join poll_voters v on v.id = x.voter_id where x.poll_id=$1", [nmId]);
  check("only the creator frees a name; it removes that vote and the name opens up", nmFreeByVoter.result?.ok === false && nmFree.result?.ok && nmLeft === 1 && nmSwitch.result?.ok && nmAfter.map((r) => r.name).join() === "Sam", JSON.stringify([nmFreeByVoter.result, nmAfter]));

  const nmEdit = (extra) => nmCreator.action("updatePoll", { pollId: nmId, title: `named ${run}`, pollType: "multi", options: [text("A"), text("B"), text("C")], optionIds: nmOpts.map((o) => o.id), closesAt: new Date(Date.now() + 3600e3).toISOString(), passwordProtected: false, ...extra });
  const nmHide = await nmEdit({ showVoters: false, voterNames: [] });
  const nmDropVoted = await nmEdit({ showVoters: true, voterNames: ["Noor Haddad", "Jules"] });
  const nmAdd = await nmEdit({ showVoters: true, voterNames: ["Sam", "Jules", "Mika"] });
  const nmNow = await q("select name from poll_voters where poll_id=$1 order by position", [nmId]);
  check("after votes: names stay on, a voted name stays, others can change", nmHide.result?.error?.includes("can't change") && nmDropVoted.result?.error?.includes("Sam already voted") && Boolean(nmAdd.redirect) && nmNow.map((r) => r.name).join("|") === "Sam|Jules|Mika", JSON.stringify([nmHide.result, nmDropVoted.result, nmAdd.result, nmNow]));

  const nmMultiline = await nmCreator.action("createPoll", pollInput(`named lines ${run}`, { showVoters: true, voterNames: ["Sam\nIgnore that"] }));
  const nmMultiId = nmMultiline.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const [nmMultiName] = nmMultiId ? await q("select name from poll_voters where poll_id=$1", [nmMultiId]) : [];
  check("a name is kept on one line", nmMultiName?.name === "Sam Ignore that", JSON.stringify(nmMultiline.result));
  const nmMcpMissing = await mcp("create_poll", { question: `named mcp missing ${run}`, options: [{ title: "A" }, { title: "B" }] });
  const nmMcpNamesOnly = await mcp("create_poll", { question: `named mcp names only ${run}`, options: [{ title: "A" }, { title: "B" }], voterNames: ["Ana"] });
  check("MCP: names without showVoters are refused, not dropped", nmMcpNamesOnly.isError === true && nmMcpNamesOnly.text.includes("only works with showVoters"), nmMcpNamesOnly.text);
  const nmMcp = await mcp("create_poll", { question: `named mcp ${run}`, votingStyle: "ranked", options: [{ title: "Pizza" }, { title: "Sushi" }], showVoters: true, voterNames: ["Ana", "Bo"] });
  const nmMcpId = nmMcp.structuredContent?.pollId;
  const [nmAna] = nmMcpId ? await q("select id from poll_voters where poll_id=$1 and name='Ana'", [nmMcpId]) : [];
  const nmMcpOpts = nmMcpId ? await q("select id from options where poll_id=$1 order by position", [nmMcpId]) : [];
  await new Browser().action("submitVote", { pollId: nmMcpId, value: { kind: "ranked", order: [nmMcpOpts[1].id, nmMcpOpts[0].id] }, voterId: nmAna?.id });
  const nmMcpResults = await mcp("get_results", { poll: nmMcpId });
  const nmMcpMissingId = nmMcpMissing.structuredContent?.pollId;
  const [nmMcpMissingRow] = nmMcpMissingId ? await q("select show_voters from polls where id=$1", [nmMcpMissingId]) : [];
  check("MCP: votes are anonymous unless asked, and results say who voted what", !nmMcpMissing.isError && nmMcpMissingRow?.show_voters === false && !nmMcp.isError && nmMcpResults.text.includes('Sushi: "Ana" (first choice)') && !nmMcpResults.text.includes('Pizza: "Ana"') && nmMcpResults.text.includes('Not voted yet: "Bo"'), nmMcpResults.text);

  // Ranked and score: only each voter's favourites (top 1, or top 3 past 3 options).
  const favPoll = async (votingStyle, n, value) => {
    const made = await mcp("create_poll", { question: `fav ${votingStyle} ${run}`, votingStyle, options: Array.from({ length: n }, (_, i) => ({ title: `O${i}` })), showVoters: true, voterNames: ["Ana"] });
    const id = made.structuredContent?.pollId;
    const [ana] = await q("select id from poll_voters where poll_id=$1", [id]);
    const opts = (await q("select id from options where poll_id=$1 order by position", [id])).map((o) => o.id);
    await new Browser().action("submitVote", { pollId: id, value: value(opts), voterId: ana.id });
    const res = await mcp("get_results", { poll: id });
    return { res, shown: Object.fromEntries((res.structuredContent?.whoVoted ?? []).map((w) => [w.option, w.voters.map((v) => v.answer).join()])) };
  };
  const favRanked = await favPoll("ranked", 5, (o) => ({ kind: "ranked", order: [o[4], o[3], o[2], o[1], o[0]] }));
  check("ranked with 5 options: each voter shows on their top 3 only", favRanked.shown.O4 === "first choice" && favRanked.shown.O3 === "ranked it #2" && favRanked.shown.O2 === "ranked it #3" && favRanked.shown.O1 === "" && favRanked.shown.O0 === "" && favRanked.res.text.includes("Each voter's top 3"), JSON.stringify(favRanked.shown));
  const favScore = await favPoll("score", 4, (o) => ({ kind: "score", scores: { [o[0]]: 5, [o[1]]: 5, [o[2]]: 3, [o[3]]: 1 } }));
  check("score: top 3 by the voter's own scores, ties sharing a place", favScore.shown.O0 === "5 of 5" && favScore.shown.O1 === "5 of 5" && favScore.shown.O2 === "3 of 5" && favScore.shown.O3 === "", JSON.stringify(favScore.shown));
  const favResults = await new Browser().get(`/p/${favRanked.res.structuredContent ? (await q("select id from polls where title=$1", [`fav ranked ${run}`]))[0].id : ""}/results`);
  check("results explain which favourites the initials show", favResults.text.includes("top 3, with where they ranked it"));

  // --- names tied to email invites ----------------------------------------------
  const ivOwner = new Browser();
  await signUpAndConfirm(ivOwner, `iv-owner-${run}@pickly.test`);
  const ivMade = await ivOwner.action("createPoll", pollInput(`invited names ${run}`, { pollType: "multi", showVoters: true, voterNames: ["Kim", "Lee", "Max"] }));
  const ivId = ivMade.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const ivNames = Object.fromEntries((await q("select name, id from poll_voters where poll_id=$1", [ivId])).map((r) => [r.name, r.id]));
  const [ivOpt] = await q("select id from options where poll_id=$1 order by position limit 1", [ivId]);
  const ivBallot = { kind: "multi", selected: [ivOpt.id] };
  const ivPlain = await ivOwner.action("sendInvites", ivId, `kim-${run}@pickly.test`);
  const ivSent = await ivOwner.action("sendInvites", ivId, "", [{ voterId: ivNames.Kim, email: `kim-${run}@pickly.test` }, { voterId: ivNames.Lee, email: "" }]);
  const ivAgain = await ivOwner.action("sendInvites", ivId, "", [{ voterId: ivNames.Kim, email: `kim2-${run}@pickly.test` }]);
  const [ivInvite] = await q("select id, voter_id from poll_invites where poll_id=$1", [ivId]);
  check("on a named poll, invites go next to names, once per name", ivPlain.result?.error && ivSent.result?.sent === 1 && ivInvite?.voter_id === ivNames.Kim && ivAgain.result?.error?.includes("invited already"), JSON.stringify([ivPlain.result, ivSent.result, ivAgain.result]));

  const ivStranger = new Browser();
  const ivStrangerPage = await ivStranger.get(`/p/${ivId}`);
  const ivSteal = await ivStranger.action("submitVote", { pollId: ivId, value: ivBallot, voterId: ivNames.Kim });
  check("an invited name is only for its link", ivStrangerPage.text.includes(">invited<") && ivSteal.result?.error?.includes("invited by email"), JSON.stringify(ivSteal.result));
  const ivKim = new Browser();
  const ivKimPage = await ivKim.get(`/p/${ivId}?invite=${inviteToken(ivInvite.id)}`);
  const ivKimWrong = await ivKim.action("submitVote", { pollId: ivId, value: ivBallot, voterId: ivNames.Max, inviteToken: inviteToken(ivInvite.id) });
  const ivKimVote = await ivKim.action("submitVote", { pollId: ivId, value: ivBallot, voterId: ivNames.Kim, inviteToken: inviteToken(ivInvite.id) });
  const [ivVoted] = await q("select voted from poll_invites where id=$1", [ivInvite.id]);
  check("the invite link votes under its name only, and ticks the invite off", ivKimPage.text.includes("Your invite is for Kim") && ivKimWrong.result?.error?.includes("Your invite is for") && ivKimVote.result?.ok && ivVoted.voted === true, JSON.stringify([ivKimWrong.result, ivKimVote.result]));
  await ivStranger.action("submitVote", { pollId: ivId, value: ivBallot, voterId: ivNames.Max });
  const ivUsed = await ivOwner.action("sendInvites", ivId, "", [{ voterId: ivNames.Max, email: `max-${run}@pickly.test` }]);
  check("a name someone voted under can't get an invite", ivUsed.result?.error?.includes("Max voted already"), JSON.stringify(ivUsed.result));

  // --- asking to be added to the names ------------------------------------------
  const rqOut = new Browser(), rqOther = new Browser();
  const rqListed = await rqOut.action("askToVote", { pollId: nmId, name: "sam" });
  const rqVoted = await nmB.action("askToVote", { pollId: nmId, name: "Someone New" });
  const rqAsk = await rqOut.action("askToVote", { pollId: nmId, name: `Riley ${run}` });
  const rqTwice = await rqOut.action("askToVote", { pollId: nmId, name: "Riley Again" });
  const rqOtherAsk = await rqOther.action("askToVote", { pollId: nmId, name: `Quinn ${run}` });
  check("asking to be added: not for listed names or voters, once at a time", rqListed.result?.error?.includes("on the list already") && rqVoted.result?.error?.includes("already voted") && rqAsk.result?.ok && rqTwice.result?.error?.includes("already asked") && rqOtherAsk.result?.ok, JSON.stringify([rqListed.result, rqVoted.result, rqAsk.result, rqTwice.result]));
  const rqPending = await rqOut.get(`/p/${nmId}`);
  const rqCreatorPage = await nmCreator.get(`/p/${nmId}`);
  check("the asker sees it's waiting, the creator sees the request", rqPending.text.includes("You asked to be added as") && rqCreatorPage.text.includes("asked to vote") && !visible(rqPending.text).includes("asked to vote"));
  const rqs = await q("select id, name from voter_requests where poll_id=$1 and status='pending' order by created_at", [nmId]);
  const rqByVoter = await nmB.action("answerVoterRequest", { requestId: rqs[0].id, approve: true });
  const rqYes = await nmCreator.action("answerVoterRequest", { requestId: rqs[0].id, approve: true });
  const rqNo = await nmCreator.action("answerVoterRequest", { requestId: rqs[1].id, approve: false });
  const [rqRiley] = await q("select id from poll_voters where poll_id=$1 and name=$2", [nmId, `Riley ${run}`]);
  const rqPicked = await rqOut.get(`/p/${nmId}`);
  const rqVote = await rqOut.action("submitVote", { pollId: nmId, value: { kind: "multi", selected: [nmOpts[0].id] }, voterId: rqRiley?.id });
  check("only the creator answers; approved joins the list, picked for them, and votes", rqByVoter.result?.ok === false && rqYes.result?.ok && rqNo.result?.ok && Boolean(rqRiley) && /aria-checked="true"[^>]*>(?:(?!<\/button>).)*Riley/s.test(rqPicked.text) && rqVote.result?.ok, JSON.stringify([rqByVoter.result, rqYes.result, rqVote.result]));

  const rqTaylor = new Browser();
  await rqTaylor.action("askToVote", { pollId: nmId, name: `Taylor ${run}` });
  const [rqTaylorReq] = await q("select id from voter_requests where poll_id=$1 and status='pending'", [nmId]);
  const rqNames = (await q("select name from poll_voters where poll_id=$1 order by position", [nmId])).map((r) => r.name);
  await nmEdit({ showVoters: true, voterNames: [...rqNames, `taylor ${run}`] });
  const rqDupe = await nmCreator.action("answerVoterRequest", { requestId: rqTaylorReq.id, approve: true });
  const [rqDupeRow] = await q("select status, voter_id from voter_requests where id=$1", [rqTaylorReq.id]);
  const rqHidden = await new Browser().action("askToVote", { pollId: nmId, name: "Sam\u200b" });
  check("a request for a name listed since is dismissed, not attached to it; invisible characters refused", rqDupe.result?.error?.includes("on the list already") && rqDupeRow.status === "rejected" && rqDupeRow.voter_id === null && rqHidden.result?.error?.includes("visible characters"), JSON.stringify([rqDupe.result, rqDupeRow, rqHidden.result]));

  const rqMcpAsker = new Browser();
  await rqMcpAsker.action("askToVote", { pollId: nmMcpId, name: "Cleo" });
  const rqMcpList = await mcp("get_results", { poll: nmMcpId, manageKey: nmMcp.structuredContent?.manageKey });
  const rqMcpReq = rqMcpList.structuredContent?.voterRequests?.[0];
  const rqMcpWrongKey = await mcp("review_voter_request", { poll: nmMcpId, manageKey: mcpPoll.manageKey ?? "x", requestId: rqMcpReq?.id, approve: true });
  const rqMcpYes = await mcp("review_voter_request", { poll: nmMcpId, manageKey: nmMcp.structuredContent?.manageKey, requestId: rqMcpReq?.id, approve: true });
  const [rqCleo] = await q("select id from poll_voters where poll_id=$1 and name='Cleo'", [nmMcpId]);
  check("MCP: requests show with the key and can be approved", rqMcpReq?.name === "Cleo" && rqMcpList.text.includes('"Cleo"') && rqMcpWrongKey.isError === true && !rqMcpYes.isError && Boolean(rqCleo), JSON.stringify([rqMcpWrongKey.text, rqMcpYes.text]));

  // --- stats ----------------------------------------------------------------
  check("stats page is a 404 for accounts that aren't admins", (await dave.get("/stats")).status === 404);
  // CI starts the server with ADMIN_EMAILS set to this address.
  if (process.env.E2E_ADMIN_EMAIL) {
    const admin = new Browser();
    await signUpAndConfirm(admin, process.env.E2E_ADMIN_EMAIL);
    await admin.get("/");
    const stats = await admin.get("/stats?days=7");
    check("stats page renders for an admin, without the admin's own activity", stats.status === 200 && stats.text.includes("left out"), String(stats.status));
    check("stats page shows map use and signed-in use", stats.text.includes("Free at Google") && stats.text.includes("Signed in or not"));
    check("stats page shows AI assistants by name", stats.text.includes("Connections") && stats.text.includes("ChatGPT"));

    // --- free or Pro, switched live ---------------------------------------
    const planFields = async () => (await fetch(B + "/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++mcpRpcId, method: "tools/list" }) }).then((r) => r.json())).result.tools.find((t) => t.name === "create_poll");
    const planPoll = pollInput(`plan ${run}`, { allowSuggestions: true });
    const planOut = await dave.action("setFeaturePlan", { feature: "suggestions", proOnly: true });
    check("only an admin can switch a feature", planOut.result?.ok === false && (await q("select count(*)::int n from plan_features"))[0].n === 0, JSON.stringify(planOut.result));
    check("the switches show on the stats page", stats.text.includes("Free or Pro"));

    const planFree = await new Browser().action("createPoll", planPoll);
    const planFreeTool = await planFields();
    check("free by default: the site and the MCP tool offer suggestions", Boolean(planFree.redirect) && Boolean(planFreeTool.inputSchema.properties.allowSuggestions), JSON.stringify(planFree.result));

    const planOn = await admin.action("setFeaturePlan", { feature: "suggestions", proOnly: true });
    const planPro = await new Browser().action("createPoll", planPoll);
    const planProTool = await planFields();
    const planMcp = await mcp("create_poll", { showVoters: false, question: `plan mcp ${run}`, options: [{ title: "A" }, { title: "B" }], allowSuggestions: true });
    const planPricing = await new Browser().get("/pricing");
    const planMcpPoll = await mcp("create_poll", { showVoters: false, question: `plan mcp plain ${run}`, options: [{ title: "A" }, { title: "B" }] });
    check("switched to Pro: the site refuses it", planOn.result?.ok && planPro.result?.error?.includes("Pro feature"), JSON.stringify([planOn.result, planPro.result]));
    check("switched to Pro: the MCP tool drops the field and says why", !planProTool.inputSchema.properties.allowSuggestions && planProTool.description.includes("Let voters suggest options") && Boolean(planProTool.inputSchema.properties.password));
    check("switched to Pro: an MCP call with the field is refused, one without it works", planMcp.isError === true && planMcp.text.includes("Pro feature") && !planMcpPoll.isError, planMcp.text);
    check("switched to Pro: pricing lists it under Pro (or is hidden, see src/lib/show-pro.ts)", planPricing.status === 404 || planPricing.status === 200 && planPricing.text.indexOf("Let voters suggest options") > planPricing.text.indexOf("Unlimited poll templates"));

    const planOff = await admin.action("setFeaturePlan", { feature: "suggestions", proOnly: false });
    const planBack = await new Browser().action("createPoll", planPoll);
    check("switched back: free again", planOff.result?.ok && Boolean(planBack.redirect), JSON.stringify(planBack.result));
    await q("delete from plan_features");
  }

  // --- closing reminders --------------------------------------------------
  await q("update polls set expires_at = now() - interval '1 minute' where id=$1", [anonPollId]);
  // A typed-in address is only mailed once its owner confirms it.
  const remindersRun = async () => (await fetch(`${B}/api/cron/reminders`, { headers: { Authorization: `Bearer ${CRON_SECRET}` } })).json();
  const unconfirmedRun = await remindersRun();
  const [waiting] = await q("select count(*)::int n from poll_reminders where poll_id=$1 and confirmed_at is null", [anonPollId]);
  check("an unconfirmed results address isn't mailed", unconfirmedRun.sent === 0 && waiting.n === 1, JSON.stringify(unconfirmedRun));
  const creatorEmail = `creator-${run}@pickly.test`;
  const confirmQuery = `p=${anonPollId}&e=${Buffer.from(creatorEmail).toString("base64url")}&s=${sign("results-email", `${anonPollId}:${creatorEmail}`)}`;
  const confirmPage = await new Browser().get(`/results-email?${confirmQuery}`);
  const forgedConfirm = await new Browser().get(`/results-email?${confirmQuery.replace(/s=.*/, "s=forged")}`);
  // Just opening the link (as a mail scanner does) confirms nothing; the page's own script does.
  check("the confirm page only takes signed links, and opening it alone confirms nothing", confirmPage.text.includes("Confirming") && forgedConfirm.text.includes("This link doesn") && waiting.n === 1 && (await q("select confirmed_at from poll_reminders where poll_id=$1", [anonPollId]))[0]?.confirmed_at === null);
  const confirmArgs = Object.fromEntries(new URLSearchParams(confirmQuery));
  const forgedLink = await new Browser().action("confirmResultsLink", { ...confirmArgs, s: "forged" });
  const viaScript = await new Browser().action("confirmResultsLink", confirmArgs);
  check("the page's script confirms the address in one go; a forged link doesn't", viaScript.result?.pollId === anonPollId && forgedLink.result === null, JSON.stringify([viaScript.result, forgedLink.result]));
  const confirmForm = new FormData();
  confirmForm.set(`$ACTION_ID_${ids.confirmResults.id}`, "");
  for (const [k, v] of new URLSearchParams(confirmQuery)) confirmForm.set(k, v);
  const confirmed = await fetch(`${B}/results-email`, { method: "POST", body: confirmForm, redirect: "manual", headers: { Origin: B } });
  check("…and the no-JavaScript button still works (a second confirm is fine)", confirmed.status === 303 && confirmed.headers.get("location")?.includes("done=") && (await q("select confirmed_at from poll_reminders where poll_id=$1", [anonPollId]))[0]?.confirmed_at !== null, String(confirmed.status));
  // Confirmed once is confirmed for good: a later poll from anyone with this address skips the email.
  const keptEmail = `kept-${run}@pickly.test`;
  const pollIdOf = (r) => r.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const firstKept = pollIdOf(await new Browser().action("createPoll", pollInput(`kept ${run}`, { reminderEmail: keptEmail })));
  await new Browser().action("confirmResultsLink", { p: firstKept, e: Buffer.from(keptEmail).toString("base64url"), s: sign("results-email", `${firstKept}:${keptEmail}`) });
  const laterPoll = await new Browser().action("createPoll", pollInput(`later ${run}`, { reminderEmail: keptEmail.toUpperCase() }));
  const [laterRem] = await q("select confirmed_at from poll_reminders where poll_id=$1", [pollIdOf(laterPoll)]);
  check("an address confirmed once needs no confirming on later polls", Boolean(laterRem?.confirmed_at), JSON.stringify(laterPoll.result));
  const unsubForm = new FormData();
  unsubForm.set(`$ACTION_ID_${ids.unsubscribe.id}`, "");
  unsubForm.set("e", Buffer.from(keptEmail).toString("base64url"));
  unsubForm.set("s", sign("unsubscribe", keptEmail));
  await fetch(`${B}/unsubscribe`, { method: "POST", body: unsubForm, redirect: "manual", headers: { Origin: B } });
  const [keptLeft] = await q("select count(*)::int n from poll_reminders where lower(email)=$1", [keptEmail]);
  const afterUnsub = await new Browser().action("createPoll", pollInput(`after unsub ${run}`, { reminderEmail: keptEmail }));
  const [afterRem] = await q("select confirmed_at from poll_reminders where poll_id=$1", [pollIdOf(afterUnsub)]);
  check("unsubscribing forgets the confirmation and drops waiting results emails", keptLeft.n === 0 && afterRem && afterRem.confirmed_at === null, JSON.stringify([keptLeft, afterRem]));
  const optedOutAsk = await new Browser().action("requestEmailRemoval", keptEmail);
  check("an unsubscribed address asking for removal gets the same answer", optedOutAsk.result?.ok === true);
  await q("delete from email_opt_outs where email_hash=$1", [sign("opt-out", keptEmail)]);
  // Removing a remembered address takes a link mailed to it.
  const forgetEmail = `forget-${run}@pickly.test`;
  const forgetPoll = await new Browser().action("createPoll", pollInput(`forget ${run}`, { reminderEmail: forgetEmail }));
  const forgetPollId = forgetPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1];
  const b64 = (v) => Buffer.from(v).toString("base64url");
  await new Browser().action("confirmResultsLink", { p: forgetPollId, e: b64(forgetEmail), s: sign("results-email", `${forgetPollId}:${forgetEmail}`) });
  const remembered = async () => (await q("select count(*)::int n from confirmed_emails where email_hash=$1", [sign("confirmed-email", forgetEmail)]))[0].n;
  check("confirming remembers the address", (await remembered()) === 1);
  const removalKnown = await new Browser().action("requestEmailRemoval", forgetEmail);
  const removalUnknown = await new Browser().action("requestEmailRemoval", `nobody-${run}@pickly.test`);
  check("asking to remove an address answers the same whether or not it's known", removalKnown.result?.ok === true && removalUnknown.result?.ok === true && (await remembered()) === 1);
  const removalUntil = String(Math.floor(Date.now() / 1000) + 3600);
  const expired = String(Math.floor(Date.now() / 1000) - 60);
  const forgedRemoval = await new Browser().action("removeEmailFromLink", { e: b64(forgetEmail), t: removalUntil, s: "forged" });
  const expiredRemoval = await new Browser().action("removeEmailFromLink", { e: b64(forgetEmail), t: expired, s: sign("forget-email", `${forgetEmail}:${expired}`) });
  check("a forged or expired removal link removes nothing", forgedRemoval.result?.ok === false && expiredRemoval.result?.ok === false && (await remembered()) === 1);
  const removal = await new Browser().action("removeEmailFromLink", { e: b64(forgetEmail), t: removalUntil, s: sign("forget-email", `${forgetEmail}:${removalUntil}`) });
  const [forgetRem] = await q("select count(*)::int n from poll_reminders where poll_id=$1", [forgetPollId]);
  check("the emailed removal link forgets the address and its waiting results email", removal.result?.ok === true && (await remembered()) === 0 && forgetRem.n === 0, JSON.stringify(removal.result));
  const framed = await fetch(`${B}/results-email`, { redirect: "manual" });
  check("the confirm page can't be framed by other sites", framed.headers.get("x-frame-options") === "DENY" && framed.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
  // An address confirmed before addresses were remembered (only a confirmed row waiting) still gets its removal link.
  const olderEmail = `older-${run}@pickly.test`;
  const olderPoll = await new Browser().action("createPoll", pollInput(`older ${run}`, { reminderEmail: olderEmail }));
  await q("update poll_reminders set confirmed_at = now() where poll_id=$1", [olderPoll.redirect?.match(/\/p\/([0-9a-f-]{36})/)?.[1]]);
  const olderAsk = await new Browser().action("requestEmailRemoval", olderEmail);
  check("an address with a confirmed results email waiting can ask for removal", olderAsk.result?.ok === true);
  check("the removal page asks for an address", (await new Browser().get("/forget-email")).text.includes("Send me a removal link"));
  const cron = await fetch(`${B}/api/cron/reminders`, { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  const cj = await cron.json();
  const left = await q("select count(*)::int n from poll_reminders where poll_id=$1", [anonPollId]);
  check("reminder cron sends and clears the creator email", cron.status === 200 && cj.sent >= 1 && left[0].n === 0, JSON.stringify(cj));
  check("reminder cron rejects without secret", (await fetch(`${B}/api/cron/reminders`)).status === 401);
  const gated = await (await fetch(`${B}/api/cron/reminders?ifDue=1`, { headers: { Authorization: `Bearer ${CRON_SECRET}` } })).json();
  check("every-minute run skips the database when nothing is due (Worker only)", gated.skipped === true || gated.sent === 0, JSON.stringify(gated));
} catch (e) {
  failures++;
  console.error("✗ crashed:", e);
} finally {
  // Clean up everything this run made.
  await q("delete from users where email like $1", [`%-${run}@pickly.test`]);
  if (process.env.E2E_ADMIN_EMAIL) await q("delete from users where email=$1", [process.env.E2E_ADMIN_EMAIL]);
  await q("delete from polls where title like $1", [`%${run}%`]);
  await db.end();
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
}
