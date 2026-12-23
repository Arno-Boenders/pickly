"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Tabs } from "@base-ui/react/tabs";
import { Check, ChevronRight, Heart, Minus, RotateCcw, X } from "lucide-react";
import { RankedRowContent, ROW } from "@/components/landing/ranked-row";
import { StarRating } from "@/components/ui/star-rating";
import { useDict, useFmt } from "@/lib/i18n/client";
const STYLES = ["ranked", "score", "swipe", "multi", "availability"] as const;

export function VotingStyles() {
  const ref = useRef<HTMLDivElement>(null);
  const d = useDict().votingStyles;

  // The swipe photos load once the demo is close, not on every home visit.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          preloadTrips();
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tabs.Root ref={ref} defaultValue="ranked" orientation="vertical" className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-10">
      <Tabs.List className="flex flex-col gap-1" aria-label={d.label}>
        {STYLES.map((id) => {
          const style = d[id];
          return (
          <Tabs.Tab
            key={id}
            value={id}
            className="group rounded-lg border border-transparent px-4 py-3.5 text-left transition-colors outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary data-active:border-border data-active:bg-surface data-active:shadow-[var(--shadow-raised)]"
          >
            <span className="flex items-center justify-between gap-3 font-heading text-lg font-semibold">
              {style.name}
              <ChevronRight
                className="size-4 text-muted-foreground transition-transform group-data-active:rotate-90 group-data-active:text-primary"
                aria-hidden
              />
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground group-data-active:hidden">{style.use}</span>
            <span className="mt-1 hidden text-sm leading-relaxed text-muted-foreground group-data-active:block">
              {style.body}
              <span className="mt-2 block font-medium text-foreground">{style.use}</span>
            </span>
          </Tabs.Tab>
          );
        })}
      </Tabs.List>
      {STYLES.map((id) => {
        const Preview = PREVIEWS[id];
        return (
          <Tabs.Panel
            key={id}
            value={id}
            className="flex min-h-96 flex-col items-center justify-center gap-4 rounded-2xl bg-primary-wash p-6 outline-none sm:p-10"
          >
            <div className="w-full max-w-sm">
              <Preview />
            </div>
            <p className="text-center text-xs text-muted-foreground">{d[id].hint}</p>
          </Tabs.Panel>
        );
      })}
    </Tabs.Root>
  );
}

/** The ranked ballot before it can be dragged: same rows, plain HTML. */
function RankedList({ order }: { order: string[] }) {
  const d = useDict().votingStyles;
  return (
    <ol className="flex flex-col gap-2" aria-label={d.rankedExample}>
      {order.map((name, i) => (
        <li key={name} className={`${ROW} draggable cursor-grab`}>
          <RankedRowContent name={name} place={i + 1} />
        </li>
      ))}
    </ol>
  );
}

// framer-motion is most of the home page's own JavaScript, and only this
// demo needs it, well below the fold. It loads once the demo is near the
// screen; until then (and while it loads) the same list shows as plain HTML.
const RankedReorder = dynamic(() => import("@/components/landing/ranked-reorder").then((m) => m.RankedReorder), {
  ssr: false,
});

function RankedPreview() {
  const [order, setOrder] = useState(["Thai Corner", "Lupo Pizza", "Taverna Kreta", "Bar Tapas"]);
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref}>
      {near ? <RankedReorder order={order} onReorder={setOrder} /> : <RankedList order={order} />}
    </div>
  );
}

function ScorePreview() {
  const [scores, setScores] = useState<Record<string, number>>({ "Logo A": 4, "Logo B": 2, "Logo C": 0 });
  const d = useDict().votingStyles;
  return (
    <ul className="flex flex-col gap-2" aria-label={d.scoreExample}>
      {Object.entries(scores).map(([name, stars]) => (
        <li key={name} className={`${ROW} justify-between`}>
          <span>{name}</span>
          <StarRating
            name={name}
            value={stars}
            onChange={(n) => setScores((prev) => ({ ...prev, [name]: n }))}
            starClassName="size-5"
            emptyClassName="text-border-strong"
          />
        </li>
      ))}
    </ul>
  );
}

// Photos from Wikimedia Commons; their licences ask for the credit shown on
// each card.
const TRIPS = [
  {
    image: "/landing/ghent.jpg",
    credit: "Martinvl, CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Graslei_Ghent.jpg",
  },
  {
    image: "/landing/durbuy.jpg",
    credit: "JackyM59, CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Durbuy_-_L%27Ourthe_et_le_ch%C3%A2teau.jpg",
  },
  {
    image: "/landing/texel.jpg",
    credit: "m66roepers, CC BY 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Texel_Camping_(37847168891).jpg",
  },
];

let tripsPreloaded = false;

/** Fetches the trip photos before the Swipe tab opens, so cards never wait for them. */
function preloadTrips() {
  if (tripsPreloaded) return;
  tripsPreloaded = true;
  for (const trip of TRIPS) new Image().src = trip.image;
}

/** A trip photo that fades in once it has loaded, over a muted placeholder. */
function TripPhoto({ src, className }: { src: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      // A cached photo can finish before React attaches onLoad.
      ref={(img) => {
        if (img?.complete) setLoaded(true);
      }}
      onLoad={() => setLoaded(true)}
      className={`size-full object-cover transition-opacity duration-300 ${loaded ? "" : "opacity-0"} ${className ?? ""}`}
    />
  );
}

/** Milliseconds a decided card takes to fly off. */
const FLY = 320;
/** Pixels a card has to be dragged to count, as on the real vote page. */
const SWIPE_THRESHOLD = 100;
const CARD = "absolute inset-0 flex flex-col overflow-hidden rounded-xl border border-border bg-surface";

function SwipePreview() {
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState<string[]>([]);
  const [leaving, setLeaving] = useState<"yes" | "no" | null>(null);
  // How far the card is dragged; null when it isn't held.
  const [dragX, setDragX] = useState<number | null>(null);
  const drag = useRef({ startX: 0, startTime: 0, moved: false });
  const d = useDict().votingStyles;
  const t = useFmt();
  // The photos and credits with this language's names and prices.
  const trips = TRIPS.map((trip, i) => ({ ...trip, ...d.trips[i] }));
  const current = trips[index];
  const next = trips[index + 1];

  useEffect(preloadTrips, []);

  // Yes flies right, no flies left, while the card behind moves up into its
  // place; the next card then renders exactly where that one ended.
  function decide(yes: boolean) {
    if (leaving) return;
    if (yes) setLiked((prev) => [...prev, current.name]);
    setLeaving(yes ? "yes" : "no");
    setTimeout(() => {
      setLeaving(null);
      setIndex((i) => i + 1);
    }, FLY);
  }

  // Plain pointer events: framer-motion stays off the home page (see RankedReorder).
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (leaving || e.button !== 0) return;
    drag.current = { startX: e.clientX, startTime: e.timeStamp, moved: false };
    setDragX(0);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragX === null) return;
    const dx = e.clientX - drag.current.startX;
    // Capture only once it's clearly a drag, so the photo credit link still clicks.
    if (!drag.current.moved && Math.abs(dx) > 4) {
      drag.current.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (drag.current.moved) setDragX(dx);
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragX === null) return;
    const dx = e.clientX - drag.current.startX;
    const speed = Math.abs(dx) / Math.max(e.timeStamp - drag.current.startTime, 1);
    // Far enough, or a quick flick.
    if (drag.current.moved && (Math.abs(dx) > SWIPE_THRESHOLD || (Math.abs(dx) > 30 && speed > 0.6))) decide(dx > 0);
    setDragX(null);
  }

  const fly = leaving === "yes" ? 1 : -1;
  const dragging = dragX !== null && dragX !== 0;
  // 0 at rest, 1 once a drag would count: the card behind moves up with it.
  const progress = leaving ? 1 : Math.min(Math.abs(dragX ?? 0) / SWIPE_THRESHOLD, 1);

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative h-60 w-full max-w-64">
        {current ? (
          <>
            {next && (
              <div
                key={next.name}
                className={`${CARD} animate-in fade-in duration-300 transition-[translate,rotate] ease-out-quint ${dragging ? "transition-none" : ""}`}
                style={{
                  transitionDuration: dragging ? undefined : `${FLY}ms`,
                  translate: `${12 * (1 - progress)}px ${8 * (1 - progress)}px`,
                  rotate: `${3 - 5 * progress}deg`,
                }}
              >
                <div className="h-36 shrink-0 bg-muted">
                  <TripPhoto
                    src={next.image}
                    className={`transition-[opacity,filter] ${leaving ? "" : "brightness-90 saturate-50"}`}
                  />
                </div>
                <div className={`flex flex-1 flex-col justify-center px-5 transition-opacity ${leaving ? "" : "opacity-0"}`}>
                  <p className="font-heading text-xl font-semibold">{next.name}</p>
                  <p className="text-sm text-muted-foreground">{next.detail}</p>
                </div>
              </div>
            )}
            <div
              key={current.name}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => setDragX(null)}
              className={`${CARD} cursor-grab touch-pan-y shadow-[var(--shadow-float)] transition-[translate,rotate,opacity] ease-out-quint select-none active:cursor-grabbing ${
                index === 0 && !leaving && dragX === null ? "animate-in duration-250 fade-in zoom-in-95" : ""
              } ${dragging ? "transition-none" : ""}`}
              style={{
                transitionDuration: dragging ? undefined : `${FLY}ms`,
                translate: leaving ? `${fly * 115}% 6%` : `${dragX ?? 0}px 0`,
                rotate: leaving ? `${fly * 16}deg` : `${-2 + (dragX ?? 0) / 14}deg`,
                opacity: leaving ? 0 : 1,
              }}
            >
              {/* Which way the drag is heading, stronger the further it goes. */}
              <span
                aria-hidden
                className="pointer-events-none absolute top-3 left-3 z-10 rounded-md border-2 border-primary bg-surface/90 px-2 py-0.5 text-sm font-bold text-primary"
                style={{ opacity: dragX !== null && dragX > 0 ? progress : 0, rotate: "-8deg" }}
              >
                {d.yes}
              </span>
              <span
                aria-hidden
                className="pointer-events-none absolute top-3 right-3 z-10 rounded-md border-2 border-muted-foreground bg-surface/90 px-2 py-0.5 text-sm font-bold text-muted-foreground"
                style={{ opacity: dragX !== null && dragX < 0 ? progress : 0, rotate: "8deg" }}
              >
                {d.no}
              </span>
              <div className="relative h-36 shrink-0 bg-muted">
                <TripPhoto src={current.image} className="pointer-events-none" />
                <a
                  href={current.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute right-1.5 bottom-1.5 rounded-sm bg-black/50 px-1.5 py-0.5 text-[10px] text-white/90 hover:text-white"
                >
                  {t(d.photo, { credit: current.credit })}
                </a>
              </div>
              <div className="flex flex-1 flex-col justify-center px-5">
                <p className="font-heading text-xl font-semibold">{current.name}</p>
                <p className="text-sm text-muted-foreground">{current.detail}</p>
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-strong bg-surface p-5 text-center">
            <p className="font-medium">{d.lastOne}</p>
            <p className="text-sm text-muted-foreground">
              {liked.length ? t(d.saidYesTo, { list: liked.join(` ${d.and} `) }) : d.saidNoToAll}
            </p>
          </div>
        )}
      </div>
      {current ? (
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => decide(false)}
            aria-label={d.no}
            className="flex size-12 items-center justify-center rounded-full border border-border bg-surface shadow-[var(--shadow-raised)] transition-transform outline-none active:scale-95 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="size-5 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={() => decide(true)}
            aria-label={d.yes}
            className="flex size-12 items-center justify-center rounded-full bg-primary shadow-[var(--shadow-raised)] transition-transform outline-none active:scale-95 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Heart className="size-5 text-primary-foreground" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setIndex(0);
            setLiked([]);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-surface"
        >
          <RotateCcw className="size-4" /> {d.startAgain}
        </button>
      )}
    </div>
  );
}

function MultiPreview() {
  const d = useDict().votingStyles;
  // Positions, so the ticks don't depend on the language's names.
  const [picked, setPicked] = useState(new Set([1, 2]));
  return (
    <ul className="flex flex-col gap-2" aria-label={d.multiExample}>
      {d.activities.map((activity, day) => {
        const on = picked.has(day);
        return (
          <li key={day}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() =>
                setPicked((prev) => {
                  const next = new Set(prev);
                  if (on) next.delete(day);
                  else next.add(day);
                  return next;
                })
              }
              className={`${ROW} w-full text-left outline-none focus-visible:outline-2 focus-visible:outline-primary ${on ? "border-primary" : "hover:border-border-strong"}`}
            >
              <span
                className={`flex size-5 items-center justify-center rounded-sm border-[1.5px] transition-colors ${on ? "border-primary bg-primary" : "border-border-strong"}`}
              >
                {on && <Check className="size-3.5 text-primary-foreground" strokeWidth={3} aria-hidden />}
              </span>
              <span className="flex-1">{activity}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

type Answer = "yes" | "maybe" | "no";
const ANSWERS: { value: Answer; label: "yes" | "ifNeedBe" | "no"; icon: typeof Check; on: string }[] = [
  { value: "yes", label: "yes", icon: Check, on: "border-primary bg-primary text-primary-foreground" },
  { value: "maybe", label: "ifNeedBe", icon: Minus, on: "border-highlight bg-highlight text-highlight-foreground" },
  { value: "no", label: "no", icon: X, on: "border-destructive/60 bg-destructive/15 text-foreground" },
];

/** The who-can-make-it ballot: three answers per date, as on a real poll. */
function AvailabilityPreview() {
  const d = useDict().votingStyles;
  const [answers, setAnswers] = useState<Record<number, Answer>>({ 0: "yes", 1: "maybe" });
  return (
    <ul className="flex flex-col gap-2" aria-label={d.availabilityExample}>
      {d.saturdays.map((label, day) => (
        <li key={day} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 shadow-[var(--shadow-raised)]">
          <span className="text-sm font-medium tabular-nums">{label}</span>
          <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1.5">
            {ANSWERS.map(({ value, label, icon: Icon, on }) => {
              const checked = answers[day] === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => setAnswers((prev) => ({ ...prev, [day]: value }))}
                  className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-primary ${checked ? on : "border-border text-muted-foreground hover:bg-muted/50"}`}
                >
                  <Icon className="size-3" aria-hidden />
                  {d[label]}
                </button>
              );
            })}
          </div>
        </li>
      ))}
    </ul>
  );
}

const PREVIEWS: Record<(typeof STYLES)[number], () => React.ReactNode> = {
  ranked: RankedPreview,
  score: ScorePreview,
  swipe: SwipePreview,
  multi: MultiPreview,
  availability: AvailabilityPreview,
};
