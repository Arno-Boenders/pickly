"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  Clock,
  ImageIcon,
  Layers,
  ListChecks,
  ListOrdered,
  Loader2,
  LocateFixed,
  MailPlus,
  MapPin,
  Plus,
  Save,
  SlidersHorizontal,
  Star,
  Trash2,
  Type,
} from "lucide-react";
import { toast } from "sonner";
import { canUse, type ProOnly } from "@/lib/pro-features";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Collapse } from "@/components/ui/collapse";
import { Badge } from "@/components/ui/badge";
import { parseVoterNames, VotersStep } from "@/components/voters-step";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImagePicker } from "@/components/image-picker";
import { PlaceSearch } from "@/components/place-search";
import { PlacePickerDialog } from "@/components/place-picker-dialog";
import type { LatLng, PlaceSuggestion } from "@/lib/places-shared";
import { useMyLocation } from "@/lib/use-my-location";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createPollSchema,
  editPollSchema,
  pollTemplateSchema,
  type CreatePollInput,
  type OptionInput,
  type PollTemplateInput,
} from "@/lib/schemas";
import { OPTION_KINDS, duplicateDateIndexes } from "@/lib/options";
import { MAX_OPTIONS } from "@/lib/limits";
import {
  DEFAULT_EXPIRY_MINUTES,
  DURATION_UNITS,
  EXPIRY_PRESETS,
  MAX_EXPIRY_MINUTES,
  toLocalInput,
  type DurationUnit,
} from "@/lib/expiry";
import type { OptionKind } from "@/lib/types";
import { createPoll, updatePoll } from "@/app/actions/polls";
import { saveTemplate } from "@/app/actions/templates";
import { cn } from "@/lib/utils";
import { signInToSaveTemplateHref } from "@/lib/sign-in";
import { useDict, useFmt, useLocale, useTranslateError } from "@/lib/i18n/client";
import { INTL_LOCALES } from "@/lib/i18n/config";
import { formatDuration } from "@/lib/i18n/format";

/** One row of the options editor. All fields are kept so switching the
 * poll's option type and back doesn't lose what was typed; only the fields
 * for the active kind are sent on submit. */
type OptionDraft = {
  /** Identifies the row while editing, so removing one animates the right row. */
  key: string;
  /** The stored option this row edits; null for a new one. */
  id: string | null;
  title: string;
  url: string;
  imageUrl: string;
  price: string;
  date: string;
  time: string;
  note: string;
  address: string;
  /** Filled by the place search; cleared when the address is edited by hand. */
  lat: number | null;
  lng: number | null;
};

const POLL_TYPES: CreatePollInput["pollType"][] = ["ranked", "score", "swipe", "multi", "availability"];

const KIND_ICONS: Record<OptionKind, typeof Type> = {
  text: Type,
  date: CalendarDays,
  time: Clock,
  place: MapPin,
  image: ImageIcon,
};

const TYPE_ICONS: Record<CreatePollInput["pollType"], typeof Type> = {
  ranked: ListOrdered,
  score: Star,
  swipe: Layers,
  multi: ListChecks,
  availability: CalendarCheck,
};

/** Minutes until close for the current selection; null for "never", NaN when
 * the custom amount isn't a usable number yet. */
function resolveExpiry(choice: string, amount: string, unit: DurationUnit): number | null {
  if (choice === "never") return null;
  if (choice !== "custom") return Number(choice);
  const n = Number(amount);
  if (!Number.isInteger(n) || n < 1) return Number.NaN;
  return n * (DURATION_UNITS.find((u) => u.value === unit)?.minutes ?? 1);
}

const EMPTY_OPTION: Omit<OptionDraft, "key"> = {
  id: null,
  title: "",
  url: "",
  imageUrl: "",
  price: "",
  date: "",
  time: "",
  note: "",
  address: "",
  lat: null,
  lng: null,
};

let rowCount = 0;

/** A blank row with a key of its own. */
function emptyOption(): OptionDraft {
  return { ...EMPTY_OPTION, key: `row-${rowCount++}` };
}

function isFilled(o: OptionDraft, kind: OptionKind): boolean {
  switch (kind) {
    case "image":
      return o.imageUrl.length > 0;
    case "date":
      return o.date.length > 0;
    case "time":
      return o.time.length > 0;
    default:
      return o.title.trim().length > 0;
  }
}

function toOptionInput(o: OptionDraft, kind: OptionKind): OptionInput {
  switch (kind) {
    case "image":
      return { kind: "image", imageUrl: o.imageUrl, title: o.title };
    case "date":
      return { kind: "date", date: o.date, time: o.time, note: o.note };
    case "time":
      return { kind: "time", time: o.time, note: o.note };
    case "place":
      return { kind: "place", title: o.title, address: o.address, url: o.url, lat: o.lat, lng: o.lng };
    default:
      return { kind: "text", title: o.title, url: o.url, imageUrl: o.imageUrl, price: o.price };
  }
}

/** The editor rows a saved option opens as. */
function toOptionDraft(o: OptionInput): OptionDraft {
  switch (o.kind) {
    case "image":
      return { ...emptyOption(), imageUrl: o.imageUrl, title: o.title ?? "" };
    case "date":
      return { ...emptyOption(), date: o.date, time: o.time ?? "", note: o.note ?? "" };
    case "time":
      return { ...emptyOption(), time: o.time, note: o.note ?? "" };
    case "place":
      return {
        ...emptyOption(),
        title: o.title,
        address: o.address ?? "",
        url: o.url ?? "",
        lat: o.lat ?? null,
        lng: o.lng ?? null,
      };
    default:
      return {
        ...emptyOption(),
        title: o.title,
        url: o.url ?? "",
        imageUrl: o.imageUrl ?? "",
        price: o.price ?? "",
      };
  }
}

/** Today in the browser's zone as YYYY-MM-DD, to compare with date options. */
function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Marks a control that only Pro accounts can use. */
function ProBadge() {
  return <Badge variant="outline">{useDict().create.pro}</Badge>;
}

/** What the form needs to edit an existing poll rather than create one. */
export type PollEdit = {
  pollId: string;
  /** Stored option ids, in the same order as the template's options. */
  optionIds: string[];
  /** Once anyone has voted, the voting style and kind of option are fixed. */
  hasVotes: boolean;
  expiresAt: string | null;
  /** The poll has a password now; the form never sees what it is. */
  hasPassword: boolean;
};

export function CreatePollForm({
  isPro,
  proOnly,
  signedIn,
  returnTo = "/create",
  template,
  source = "blank",
  edit,
}: {
  isPro: boolean;
  /** Which features are Pro-only right now (src/lib/plan-features.ts). */
  proOnly: ProOnly;
  /** Signed-in users can save the form as a template. */
  signedIn: boolean;
  /** Where signing in to save a template comes back to. */
  returnTo?: string;
  /** Pre-fills the form; its dates and reminders are always left blank. */
  template?: PollTemplateInput;
  /** What the form started from, for the analytics: "starter:<id>", "template" or "blank". */
  source?: string;
  /** Set to edit this poll, which `template` then holds. */
  edit?: PollEdit;
}) {
  const dict = useDict();
  const d = dict.create;
  const t = useFmt();
  const locale = useLocale();
  const translateError = useTranslateError();
  const expiryItems = [
    { value: "never", label: d.never },
    ...EXPIRY_PRESETS.map((p) => ({ value: String(p.value), label: formatDuration(p.value, locale) })),
    { value: "custom", label: d.custom },
  ];
  const durationUnits = DURATION_UNITS.map((u) => ({ value: u.value, label: dict.durations[u.value] }));
  const [title, setTitle] = useState(template?.title ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [pollType, setPollType] = useState<CreatePollInput["pollType"]>(template?.pollType ?? "ranked");
  // "never" | a preset's minutes as a string | "custom"
  const [expiryChoice, setExpiryChoice] = useState(String(DEFAULT_EXPIRY_MINUTES));
  const [customAmount, setCustomAmount] = useState("3");
  const [customUnit, setCustomUnit] = useState<DurationUnit>("weeks");
  // Captured in the change handlers (not during render) so the "closes
  // around …" preview has a stable reference point.
  const [expiryPickedAt, setExpiryPickedAt] = useState<number | null>(null);
  const [maxSelections, setMaxSelections] = useState(
    template?.maxSelections != null ? String(template.maxSelections) : "",
  );
  // "" = open right away; otherwise a datetime-local value in the user's zone
  const [startsAtLocal, setStartsAtLocal] = useState("");
  const [scheduleStart, setScheduleStart] = useState(false);
  const [remindMe, setRemindMe] = useState(false);
  const [reminderEmail, setReminderEmail] = useState("");
  const [allowVoterEmails, setAllowVoterEmails] = useState(template?.allowVoterEmails ?? false);
  // No default: every new poll chooses (a template may have chosen already).
  const [showVoters, setShowVoters] = useState<boolean | null>(template?.showVoters ?? null);
  const [voterNamesText, setVoterNamesText] = useState((template?.voterNames ?? []).join("\n"));
  // Set when Create was pressed before choosing: the step lights up.
  const [votersMissing, setVotersMissing] = useState(false);
  const votersStepRef = useRef<HTMLDivElement>(null);
  // On a phone the Create button waits at the bottom of a long form; once
  // there's a question, a copy stays in reach until the real one scrolls in.
  const actionsRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [actionsInView, setActionsInView] = useState(false);
  useEffect(() => {
    const element = actionsRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setActionsInView(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [allowSuggestions, setAllowSuggestions] = useState(template?.allowSuggestions ?? false);
  const [passwordOn, setPasswordOn] = useState(edit?.hasPassword ?? false);
  const [password, setPassword] = useState("");
  const canUsePasswords = canUse("passwords", isPro, proOnly);
  // A poll that already takes suggestions keeps them if the feature turns Pro.
  const canSuggest = canUse("suggestions", isPro, proOnly) || Boolean(edit && template?.allowSuggestions);
  const canSchedule = canUse("scheduling", isPro, proOnly);
  // One kind for the whole poll: every option is a text, a date, a time, or a place.
  const [optionKind, setOptionKind] = useState<OptionKind>(template?.options[0]?.kind ?? "text");
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    template
      ? template.options.map((o, i) => ({ ...toOptionDraft(o), id: edit?.optionIds[i] ?? null }))
      : [emptyOption(), emptyOption()],
  );
  // Editing sets the closing time directly, like reopening from "My polls".
  const [openUntilClosed, setOpenUntilClosed] = useState(edit ? edit.expiresAt === null : false);
  const [closesAtLocal, setClosesAtLocal] = useState(() =>
    edit?.expiresAt ? toLocalInput(new Date(edit.expiresAt)) : "",
  );
  const locked = Boolean(edit?.hasVotes);
  const [error, setError] = useState<string | null>(null);
  // An error can come from the pinned button far above the message.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);
  const [isPending, startTransition] = useTransition();
  // Which create button was pressed, so only that one shows the wait.
  const [creatingThen, setCreatingThen] = useState<"share" | "invite">("share");
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [isSavingTemplate, startSavingTemplate] = useTransition();

  const { location: myLocation, state: locationState, request: requestLocation } = useMyLocation();

  // Polls are usually local: once one place is picked, search near it. The
  // browser's own location wins when the user has shared it.
  const pickedPlace = useMemo<LatLng | null>(() => {
    const found = options.find((o) => o.lat != null && o.lng != null);
    return found ? { lat: found.lat!, lng: found.lng! } : null;
  }, [options]);
  const searchNear = myLocation ?? pickedPlace;
  // Empty rows the picker can fill, plus the rows it could still append.
  const placeCapacity =
    options.filter((o) => !isFilled(o, "place")).length +
    Math.max(0, MAX_OPTIONS - options.length);

  function updateOption(index: number, patch: Partial<OptionDraft>) {
    setOptions((prev) => prev.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  }

  // The row just added with the button: it grows open and takes focus.
  const [addedKey, setAddedKey] = useState<string | null>(null);
  // Rows folding away; they leave `options` once the animation is done.
  const [leavingKeys, setLeavingKeys] = useState<ReadonlySet<string>>(new Set());

  function addOption() {
    if (options.length >= MAX_OPTIONS) return;
    const row = emptyOption();
    setAddedKey(row.key);
    setOptions((prev) => [...prev, row]);
  }

  /** Drops a map-picked place into the first empty row, else a new one. */
  function addPlace(place: PlaceSuggestion) {
    setOptions((prev) => {
      const draft: OptionDraft = {
        ...emptyOption(),
        title: place.name,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
      };
      const empty = prev.findIndex((o) => !isFilled(o, "place"));
      if (empty >= 0) return prev.map((o, i) => (i === empty ? { ...draft, id: o.id, key: o.key } : o));
      return prev.length >= MAX_OPTIONS ? prev : [...prev, draft];
    });
  }

  function removeOption(key: string) {
    if (leavingKeys.has(key) || options.length - leavingKeys.size <= 2) return;
    setLeavingKeys((prev) => new Set(prev).add(key));
    setTimeout(() => {
      setOptions((prev) => prev.filter((o) => o.key !== key));
      setLeavingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }, 220);
  }

  const expiresInMinutes = resolveExpiry(expiryChoice, customAmount, customUnit);
  const expiryValid =
    expiresInMinutes !== null && Number.isFinite(expiresInMinutes) && expiresInMinutes > 0;
  const startsAtMs = scheduleStart && startsAtLocal ? new Date(startsAtLocal).getTime() : null;
  const closesFrom = startsAtMs ?? expiryPickedAt;
  const closesAt =
    expiryValid && closesFrom !== null && !Number.isNaN(closesFrom)
      ? new Date(closesFrom + expiresInMinutes * 60 * 1000).toLocaleString(locale === "en" ? undefined : INTL_LOCALES[locale], {
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        })
      : null;

  /** The question, voting style, options and settings: what a poll and a
   * template share. A string is an error to show. */
  function pollContent() {
    const limit = maxSelections.trim() === "" ? null : Number(maxSelections);
    if (pollType === "multi" && limit !== null && (!Number.isInteger(limit) || limit < 1)) {
      return d.choiceLimit;
    }
    return {
      title,
      description,
      pollType,
      maxSelections: pollType === "multi" ? limit : null,
      allowVoterEmails,
      allowSuggestions,
      showVoters,
      voterNames: showVoters ? parseVoterNames(voterNamesText) : [],
      options: options.filter((o) => isFilled(o, optionKind)).map((o) => toOptionInput(o, optionKind)),
    };
  }

  function openTemplateDialog() {
    setTemplateName(title.trim().slice(0, 100));
    setTemplateError(null);
    setTemplateDialogOpen(true);
  }

  function handleSaveTemplate(e: React.FormEvent) {
    // The dialog renders in a portal, but React still bubbles its submit
    // event up to the poll form.
    e.preventDefault();
    e.stopPropagation();
    setTemplateError(null);

    const content = pollContent();
    if (typeof content === "string") {
      setTemplateError(content);
      return;
    }
    const parsed = pollTemplateSchema.safeParse(content);
    if (!parsed.success) {
      setTemplateError(translateError(parsed.error.issues[0]?.message ?? d.checkForm));
      return;
    }

    startSavingTemplate(async () => {
      const result = await saveTemplate({ name: templateName, template: parsed.data });
      if (result.error) {
        setTemplateError(translateError(result.error));
        return;
      }
      setTemplateDialogOpen(false);
      toast.success(d.templateSaved);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (edit) {
      handleSaveEdit(edit);
      return;
    }

    // The one choice with no default: take the creator to it rather than
    // showing an error at the bottom of a long form.
    if (showVoters === null) {
      setVotersMissing(true);
      votersStepRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (expiresInMinutes !== null && !expiryValid) {
      setError(d.enterDuration);
      return;
    }
    if (remindMe && expiresInMinutes !== null && reminderEmail.trim() === "") {
      setError(d.enterReminderEmail);
      return;
    }
    if (scheduleStart && (startsAtMs === null || Number.isNaN(startsAtMs))) {
      setError(d.pickOpening);
      return;
    }
    if (passwordOn && password === "") {
      setError(d.enterPassword);
      return;
    }
    const content = pollContent();
    if (typeof content === "string") {
      setError(content);
      return;
    }

    const parsed = createPollSchema.safeParse({
      ...content,
      expiresInMinutes,
      startsAt: startsAtMs !== null ? new Date(startsAtMs).toISOString() : "",
      reminderEmail: remindMe && expiresInMinutes !== null ? reminderEmail : "",
      allowVoterEmails: expiresInMinutes !== null && allowVoterEmails,
      allowSuggestions: canSuggest && allowSuggestions,
      password: passwordOn && canUsePasswords ? password : "",
    });

    if (!parsed.success) {
      setError(translateError(parsed.error.issues[0]?.message ?? d.checkForm));
      return;
    }

    // Both create buttons submit the form, so the browser's own field checks
    // run either way; the one pressed decides where you land.
    const then = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "invite" ? "invite" : "share";
    setCreatingThen(then);
    startTransition(async () => {
      const result = await createPoll(parsed.data, then, source);
      if (result?.error) {
        setError(translateError(result.error));
        toast.error(translateError(result.error));
      }
    });
  }

  function handleSaveEdit({ pollId, expiresAt, hasPassword }: PollEdit) {
    if (passwordOn && password === "" && !hasPassword) {
      setError(d.enterPassword);
      return;
    }
    let closesAt: string | null = null;
    if (!openUntilClosed) {
      const ms = closesAtLocal ? new Date(closesAtLocal).getTime() : Number.NaN;
      if (Number.isNaN(ms)) {
        setError(d.pickClosing);
        return;
      }
      // An untouched closing time goes back exactly as stored, seconds and all.
      closesAt =
        expiresAt && closesAtLocal === toLocalInput(new Date(expiresAt))
          ? new Date(expiresAt).toISOString()
          : new Date(ms).toISOString();
    }
    const content = pollContent();
    if (typeof content === "string") {
      setError(content);
      return;
    }

    const parsed = editPollSchema.safeParse({
      ...content,
      pollId,
      optionIds: options.filter((o) => isFilled(o, optionKind)).map((o) => o.id),
      closesAt,
      allowVoterEmails: closesAt !== null && allowVoterEmails,
      allowSuggestions: canSuggest && allowSuggestions,
      passwordProtected: passwordOn,
      password: passwordOn ? password : "",
    });
    if (!parsed.success) {
      setError(translateError(parsed.error.issues[0]?.message ?? d.checkForm));
      return;
    }

    startTransition(async () => {
      const result = await updatePoll(parsed.data);
      if (result?.error) {
        setError(translateError(result.error));
        toast.error(translateError(result.error));
      }
    });
  }

  const filledOptions = options.filter((o) => isFilled(o, optionKind));
  const hasPastDates = optionKind === "date" && filledOptions.some((o) => o.date < localToday());
  const duplicateDates =
    optionKind === "date" ? duplicateDateIndexes(options.map((o) => ({ ...o, kind: "date" }))) : new Set<number>();
  const sharing = isPending && (edit || creatingThen === "share");
  const settingsOn = (canSuggest && allowSuggestions) || remindMe || allowVoterEmails || passwordOn;
  // A poll that already has a password can always drop it, even if the
  // feature has since gone Pro-only.
  const passwordLocked = !canUsePasswords && !edit?.hasPassword;
  const passwordRow = (
    <ToggleRow
      id="poll-password"
      title={<>{d.password} {!canUsePasswords && <ProBadge />}</>}
      body={d.passwordBody}
      checked={passwordOn && !passwordLocked}
      onCheckedChange={setPasswordOn}
      disabled={passwordLocked}
    >
      {passwordOn && !passwordLocked && (
        <>
          <Input
            type="text"
            aria-label={d.passwordLabel}
            placeholder={edit?.hasPassword ? d.passwordNew : d.passwordMin}
            autoComplete="off"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={4}
            maxLength={100}
            required={!edit?.hasPassword}
            className="mt-3 sm:max-w-80"
          />
          <p className="mt-2 text-xs text-muted-foreground">{d.passwordHint}</p>
        </>
      )}
    </ToggleRow>
  );

  const submitButton = (
    <Button type="submit" size="lg" disabled={isPending} className="w-full">
      {sharing ? <Loader2 className="animate-spin animate-in fade-in zoom-in-50 duration-200" aria-hidden /> : null}
      {edit
        ? sharing
          ? d.saving
          : d.saveChanges
        : sharing
          ? d.creating
          : d.createPoll}
    </Button>
  );

  // Invites need an account; signed out, the invite page asks you to sign in.
  const inviteButton = edit ? null : (
    <Button type="submit" value="invite" variant="outline" disabled={isPending} className="w-full">
      {isPending && creatingThen === "invite" ? (
        <Loader2 className="animate-spin" aria-hidden />
      ) : (
        <MailPlus className="size-4" aria-hidden />
      )}
      {d.createAndInvite}
    </Button>
  );

  const saveTemplateButton = edit ? null : signedIn ? (
    <Button type="button" variant="ghost" onClick={openTemplateDialog} className="w-full">
      <Save className="size-4" aria-hidden /> {d.saveAsTemplate}
    </Button>
  ) : (
    // Templates need an account: the sign-in page says so, then comes back.
    <Button render={<Link href={signInToSaveTemplateHref(returnTo)} />} variant="ghost" className="w-full">
      <Save className="size-4" aria-hidden /> {d.saveAsTemplate}
    </Button>
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <div className="flex min-w-0 flex-col">
        <Step title={d.question}>
          <div className="flex flex-col gap-3">
            <Label htmlFor="title" className="sr-only">
              {d.question}
            </Label>
            <Input
              id="title"
              placeholder={d.questionPlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              className="h-14 font-heading text-xl font-semibold md:text-xl"
            />
            <Label htmlFor="description" className="sr-only">
              {d.details}
            </Label>
            <Textarea
              id="description"
              placeholder={d.details}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={2}
            />
          </div>
        </Step>

        <Step
          title={d.howPeopleVote}
          hint={locked ? d.lockedHint : undefined}
        >
          <RadioGroup
            value={pollType}
            onValueChange={(v) => setPollType(v as CreatePollInput["pollType"])}
            disabled={locked}
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {POLL_TYPES.map((value) => {
              const type = { value, ...dict.pollTypes[value] };
              const Icon = TYPE_ICONS[type.value];
              const active = pollType === type.value;
              return (
                <Label
                  key={type.value}
                  htmlFor={`poll-type-${type.value}`}
                  className={cn(
                    "relative flex items-center gap-3 rounded-lg border p-2.5 font-semibold max-sm:last:col-span-2 transition-[background-color,border-color,box-shadow,translate] duration-200 ease-out-quint has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                    active
                      ? "border-primary bg-primary-wash shadow-[0_0_0_1px_var(--primary)]"
                      : cn(
                          "border-border bg-surface",
                          !locked && "hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-lift)]",
                        ),
                    locked && !active && "opacity-55",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-md transition-colors",
                      active ? "pop bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="leading-tight">{type.label}</span>
                    <span className="text-xs leading-tight font-normal text-muted-foreground">{type.description}</span>
                  </span>
                  {/* The highlighted tile shows the choice; the radio stays for keyboards and screen readers. */}
                  <RadioGroupItem value={type.value} id={`poll-type-${type.value}`} className="sr-only absolute!" />
                </Label>
              );
            })}
          </RadioGroup>

          {pollType === "multi" && (
            <div className="expand-in">
              <div className="flex flex-wrap items-center gap-3 pt-4">
                <Label htmlFor="max-selections">{d.maxSelectionsBefore}</Label>
                <Input
                  id="max-selections"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  step={1}
                  placeholder={d.maxSelectionsAny}
                  value={maxSelections}
                  onChange={(e) => setMaxSelections(e.target.value)}
                  className="w-24"
                />
                <span className="text-sm text-muted-foreground">{d.maxSelectionsAfter}</span>
              </div>
            </div>
          )}
        </Step>

        <Step title={d.options}>
          <div className="flex flex-col gap-4">
            {/* One row that scrolls sideways on a phone, so no chip ends up
                alone on a second line. */}
            <div
              role="radiogroup"
              aria-label={d.optionKind}
              className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] *:shrink-0 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
            >
              {OPTION_KINDS.map(({ value }) => {
                const label = dict.optionKinds[value];
                const Icon = KIND_ICONS[value];
                const active = optionKind === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={locked && !active}
                    title={
                      locked && !active
                        ? d.kindLocked
                        : undefined
                    }
                    onClick={() => setOptionKind(value)}
                    className={cn(
                      "flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow,translate] duration-200 ease-out-quint disabled:opacity-55",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border-strong bg-surface text-foreground enabled:hover:-translate-y-0.5 enabled:hover:border-foreground/30 enabled:hover:shadow-[var(--shadow-lift)]",
                    )}
                  >
                    <Icon className={cn("size-4 shrink-0", active && "pop")} aria-hidden />
                    {label}
                  </button>
                );
              })}
            </div>

            {optionKind === "place" && locationState !== "unsupported" && (
              <div className="flex flex-wrap items-center gap-2">
                <PlacePickerDialog near={searchNear} capacity={placeCapacity} onAdd={addPlace} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={locationState === "locating" || locationState === "ready"}
                  onClick={requestLocation}
                >
                  {locationState === "locating" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="size-3.5" />
                  )}
                  {locationState === "ready" ? d.searchingNearYou : d.searchNearMe}
                </Button>
                {locationState === "denied" && (
                  <span className="text-xs text-muted-foreground">{d.locationBlocked}</span>
                )}
              </div>
            )}

            {locked && (
              <p role="status" className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                {d.lockedOptions}
              </p>
            )}

            {hasPastDates && (
              <p role="status" className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                {d.pastDates}
              </p>
            )}

            <ol className="flex flex-col gap-2.5 [--list-gap:0.625rem]">
              {options.map((option, index) => (
                <OptionRow
                  key={option.key}
                  index={index}
                  added={option.key === addedKey}
                  leaving={leavingKeys.has(option.key)}
                  kind={optionKind}
                  option={option}
                  near={searchNear}
                  onChange={(patch) => updateOption(index, patch)}
                  onRemove={() => removeOption(option.key)}
                  canRemove={options.length - leavingKeys.size > 2}
                  duplicate={duplicateDates.has(index)}
                />
              ))}
            </ol>
            <button
              type="button"
              onClick={addOption}
              disabled={options.length >= MAX_OPTIONS}
              className="group flex h-10 items-center gap-2 self-start rounded-md px-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              <Plus className="size-4 transition-transform duration-300 ease-out-quint group-hover:rotate-90" aria-hidden />{" "}
              {d.addOption}
            </button>
          </div>
        </Step>

        <Step
          title={d.whoVotedWhat}
          hint={locked ? d.lockedHint : undefined}
        >
          <VotersStep
            ref={votersStepRef}
            invalid={votersMissing && showVoters === null}
            showVoters={showVoters}
            onShowVotersChange={(value) => {
              setShowVoters(value);
              setVotersMissing(false);
            }}
            namesText={voterNamesText}
            onNamesTextChange={setVoterNamesText}
            locked={locked}
          />
        </Step>

        {edit ? (
          <Step title={d.deadline} last>
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2 sm:max-w-sm">
                <Label id="edit-closes-label">{d.votingCloses}</Label>
                <div
                  role="radiogroup"
                  aria-labelledby="edit-closes-label"
                  className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
                >
                  {[
                    { value: false, label: d.atSetTime },
                    { value: true, label: d.whenIClose },
                  ].map(({ value, label }) => (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={openUntilClosed === value}
                      onClick={() => {
                        setOpenUntilClosed(value);
                        if (!value && !closesAtLocal) {
                          setClosesAtLocal(toLocalInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
                        }
                      }}
                      className={cn(
                        "flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                        openUntilClosed === value && "bg-surface text-foreground shadow-[var(--shadow-raised)]",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {!openUntilClosed && (
                  <Input
                    type="datetime-local"
                    aria-label={d.whenVotingCloses}
                    value={closesAtLocal}
                    onChange={(e) => setClosesAtLocal(e.target.value)}
                    required
                  />
                )}
                {edit.expiresAt && new Date(edit.expiresAt) <= new Date() && (
                  <p className="text-xs text-muted-foreground">{d.reopenHint}</p>
                )}
              </div>
              <MoreSettings forceOpen={settingsOn}>
                <ToggleRow
              id="allow-suggestions"
              title={<>{d.suggestions} {!canSuggest && <ProBadge />}</>}
              body={d.suggestionsBody}
              checked={canSuggest && allowSuggestions}
              onCheckedChange={setAllowSuggestions}
              disabled={!canSuggest}
            />
                {!openUntilClosed && (
                  <ToggleRow
                    id="allow-voter-emails"
                    title={d.voterEmails}
                    body={d.voterEmailsBody}
                    checked={allowVoterEmails}
                    onCheckedChange={setAllowVoterEmails}
                  />
                )}
                {passwordRow}
              </MoreSettings>
            </div>
          </Step>
        ) : (
        <Step title={d.deadline} last>
          <div className="flex flex-col gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label id="opens-label">{d.votingOpens}</Label>
                <div role="radiogroup" aria-labelledby="opens-label" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                  {[
                    { value: false, label: d.rightAway },
                    { value: true, label: d.later },
                  ].map(({ value, label }) => {
                    const locked = value && !canSchedule;
                    return (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={scheduleStart === value}
                        disabled={locked}
                        title={locked ? d.schedulingPro : undefined}
                        onClick={() => setScheduleStart(value)}
                        className={cn(
                          "flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-55",
                          scheduleStart === value && "bg-surface text-foreground shadow-[var(--shadow-raised)]",
                        )}
                      >
                        {label}
                        {locked && <ProBadge />}
                      </button>
                    );
                  })}
                </div>
                {scheduleStart && (
                  <>
                    <Input
                      type="datetime-local"
                      aria-label={d.whenVotingOpens}
                      value={startsAtLocal}
                      onChange={(e) => setStartsAtLocal(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">{d.scheduleHint}</p>
                  </>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label id="closes-label">{d.votingCloses}</Label>
                <Select
                  items={expiryItems}
                  value={expiryChoice}
                  onValueChange={(v) => {
                    setExpiryChoice(v ?? "never");
                    setExpiryPickedAt(Date.now());
                  }}
                >
                  <SelectTrigger className="w-full" aria-labelledby="closes-label">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {expiryItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {expiryChoice === "custom" && (
                  <div className="flex items-center gap-2">
                    <Input
                      id="custom-expiry-amount"
                      aria-label={d.closeAfter}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_EXPIRY_MINUTES}
                      step={1}
                      value={customAmount}
                      onChange={(e) => {
                        setCustomAmount(e.target.value);
                        setExpiryPickedAt(Date.now());
                      }}
                      className="w-24"
                    />
                    <Select
                      items={durationUnits}
                      value={customUnit}
                      onValueChange={(v) => {
                        setCustomUnit(v as DurationUnit);
                        setExpiryPickedAt(Date.now());
                      }}
                    >
                      <SelectTrigger className="flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {durationUnits.map((unit) => (
                          <SelectItem key={unit.value} value={unit.value}>
                            {unit.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {expiresInMinutes !== null && expiresInMinutes > MAX_EXPIRY_MINUTES ? (
                  <p className="text-xs text-destructive">
                    {t(d.maxOpen, { duration: formatDuration(MAX_EXPIRY_MINUTES, locale) })}
                  </p>
                ) : expiryValid ? (
                  <p className="text-xs text-muted-foreground">
                    {t(scheduleStart ? d.closesAfterOpening : d.closesAfterNow, {
                      duration: formatDuration(expiresInMinutes, locale),
                    })}
                    {closesAt && t(d.closesAround, { time: closesAt })}.
                  </p>
                ) : expiryChoice !== "never" ? (
                  <p className="text-xs text-destructive">{d.enterDuration}</p>
                ) : null}
              </div>
            </div>

            <MoreSettings forceOpen={settingsOn}>
              <ToggleRow
              id="allow-suggestions"
              title={<>{d.suggestions} {!canSuggest && <ProBadge />}</>}
              body={d.suggestionsBody}
              checked={canSuggest && allowSuggestions}
              onCheckedChange={setAllowSuggestions}
              disabled={!canSuggest}
            />
              {expiryChoice !== "never" && (
                <>
                  <ToggleRow
                    id="remind-me"
                    title={d.remindMe}
                    body={d.remindMeBody}
                    checked={remindMe}
                    onCheckedChange={setRemindMe}
                  >
                    {remindMe && (
                      <Input
                        type="email"
                        aria-label={d.reminderEmail}
                        placeholder={d.emailPlaceholder}
                        autoComplete="email"
                        value={reminderEmail}
                        onChange={(e) => setReminderEmail(e.target.value)}
                        maxLength={254}
                        required
                        className="mt-3 sm:max-w-80"
                      />
                    )}
                  </ToggleRow>
                  <ToggleRow
                    id="allow-voter-emails"
                    title={d.voterEmails}
                    body={d.voterEmailsBody}
                    checked={allowVoterEmails}
                    onCheckedChange={setAllowVoterEmails}
                  />
                </>
              )}
              {passwordRow}
            </MoreSettings>
          </div>
        </Step>
        )}

        {title.trim() !== "" && !actionsInView && (
          <div className="swap-in sticky bottom-0 z-20 -mx-4 border-t border-border bg-background/90 px-4 py-3 backdrop-blur sm:hidden">
            {submitButton}
          </div>
        )}
        <div ref={actionsRef} className="flex flex-col gap-3 pt-10">
          {error && (
            <p ref={errorRef} role="alert" className="scroll-mt-24 rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive">
              {error}
            </p>
          )}
          {submitButton}
          <div className="grid gap-2 sm:grid-cols-2">
            {inviteButton}
            {saveTemplateButton}
          </div>
        </div>
      </div>

      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent>
          <form onSubmit={handleSaveTemplate} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{d.saveAsTemplate}</DialogTitle>
              <DialogDescription>{d.templateDialogBody}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="template-name">{d.templateName}</Label>
              <Input
                id="template-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder={d.templateNamePlaceholder}
                maxLength={100}
                required
                autoFocus
              />
            </div>
            {templateError && (
              <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {templateError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setTemplateDialogOpen(false)}>
                {d.cancel}
              </Button>
              <Button type="submit" disabled={isSavingTemplate}>
                {isSavingTemplate ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {d.saveTemplate}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </form>
  );
}

function Step({
  title,
  hint,
  last,
  children,
}: {
  title: string;
  hint?: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={cn(!last && "pb-10")}>
      <h2 className="text-lg leading-tight font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Settings most polls never touch, folded away until asked for. Stays open
 * while any of them is on, so a switched-on setting is never hidden. */
function MoreSettings({ forceOpen, children }: { forceOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const label = useDict().create.moreSettings;
  const shown = open || forceOpen;
  return (
    <div>
      {!forceOpen && (
        <button
          type="button"
          aria-expanded={shown}
          aria-controls="more-settings"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {label}
          <ChevronDown
            className={cn("size-4 transition-transform duration-300 ease-out-quint", shown && "rotate-180")}
            aria-hidden
          />
        </button>
      )}
      <Collapse open={shown} id="more-settings" className="pt-3">
        <div className="divide-y divide-border rounded-lg border border-border bg-surface">{children}</div>
      </Collapse>
    </div>
  );
}

function ToggleRow({
  id,
  title,
  body,
  checked,
  onCheckedChange,
  disabled,
  children,
}: {
  id: string;
  title: React.ReactNode;
  body: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="p-4">
      <Label
        htmlFor={id}
        className={cn("flex items-start justify-between gap-4", disabled && "cursor-default")}
      >
        <span className="flex flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2 font-medium">{title}</span>
          <span className="text-sm leading-snug font-normal text-muted-foreground">{body}</span>
        </span>
        <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
      </Label>
      {children && (
        <div className="expand-in">
          <div>{children}</div>
        </div>
      )}
    </div>
  );
}

function OptionRow({
  index,
  added,
  leaving,
  kind,
  option,
  near,
  onChange,
  onRemove,
  canRemove,
  duplicate,
}: {
  index: number;
  /** Just added with the button: grows open and takes focus. */
  added: boolean;
  /** Being removed: folds away. */
  leaving: boolean;
  kind: OptionKind;
  option: OptionDraft;
  /** Biases place search toward a place already picked in this form. */
  near: LatLng | null;
  onChange: (patch: Partial<OptionDraft>) => void;
  onRemove: () => void;
  canRemove: boolean;
  /** Another date option has the same day and time, so voters can't tell them apart. */
  duplicate: boolean;
}) {
  const d = useDict().create;
  const t = useFmt();
  const n = index + 1;
  const duplicateHintId = `option-${n}-duplicate`;
  const hasDetails = kind !== "image";
  const [detailsOpen, setDetailsOpen] = useState(
    () => Boolean(option.url || option.price || option.note || option.address || (kind === "text" && option.imageUrl)),
  );
  // A place picked from search brings its address, which belongs on show.
  const showDetails = hasDetails && (detailsOpen || (kind === "place" && Boolean(option.address)));
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (added) ref.current?.querySelector("input")?.focus();
  }, [added]);

  return (
    <li ref={ref} className={cn(leaving ? "collapse-out" : added && "expand-in")}>
      <div>
        <div className="flex items-center gap-2.5">
          <div className={cn("flex min-w-0 flex-1 gap-2", kind === "image" && "items-start")}>
            {kind === "date" ? (
              <>
                <Input
                  type="date"
                  aria-label={t(d.optionDate, { n })}
                  aria-invalid={duplicate || undefined}
                  aria-describedby={duplicate ? duplicateHintId : undefined}
                  value={option.date}
                  onChange={(e) => onChange({ date: e.target.value })}
                  className="min-w-0 flex-1"
                />
                <Input
                  type="time"
                  aria-label={t(d.optionTimeOptional, { n })}
                  aria-invalid={duplicate || undefined}
                  aria-describedby={duplicate ? duplicateHintId : undefined}
                  value={option.time}
                  onChange={(e) => onChange({ time: e.target.value })}
                  className="w-28 shrink-0"
                />
              </>
            ) : kind === "time" ? (
              <Input
                type="time"
                aria-label={t(d.optionTime, { n })}
                value={option.time}
                onChange={(e) => onChange({ time: e.target.value })}
                className="w-36"
              />
            ) : kind === "image" ? (
              <>
                <ImagePicker
                  size="lg"
                  value={option.imageUrl}
                  onChange={(imageUrl) => onChange({ imageUrl })}
                  label={option.title || t(d.imageN, { n })}
                />
                <Input
                  placeholder={t(d.imageCaption, { n })}
                  aria-label={t(d.imageCaptionLabel, { n })}
                  value={option.title}
                  onChange={(e) => onChange({ title: e.target.value })}
                  maxLength={200}
                  className="min-w-0 flex-1 self-center"
                />
              </>
            ) : kind === "place" ? (
              <PlaceSearch
                near={near}
                placeholder={t(d.placePlaceholder, { n })}
                aria-label={t(d.placeName, { n })}
                value={option.title}
                onChange={(title) => onChange({ title })}
                onPick={(place) =>
                  onChange({ title: place.name, address: place.address, lat: place.lat, lng: place.lng })
                }
              />
            ) : (
              <Input
                placeholder={t(d.optionN, { n })}
                aria-label={t(d.optionName, { n })}
                value={option.title}
                onChange={(e) => onChange({ title: e.target.value })}
                maxLength={200}
              />
            )}
          </div>

          {hasDetails && !showDetails && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setDetailsOpen(true)}
              aria-label={t(d.addDetails, { n })}
              title={kind === "text" ? d.addDetailsText : kind === "place" ? d.addDetailsPlace : d.addDetailsNote}
            >
              <SlidersHorizontal className="size-4" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label={t(d.removeOption, { n })}
            className="hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>

        {duplicate && (
          <p id={duplicateHintId} className="mt-2 text-xs text-destructive">
            {option.time
              ? d.duplicateDateTime
              : d.duplicateDate}
          </p>
        )}

        <Collapse open={showDetails} className="pt-2">
          <div className="ml-1 grid gap-2 border-l border-border pl-3 sm:grid-cols-3">
            {kind === "text" && (
              <>
                <Input
                  placeholder={d.link}
                  value={option.url}
                  onChange={(e) => onChange({ url: e.target.value })}
                  className="text-xs"
                />
                <Input
                  placeholder={d.price}
                  value={option.price}
                  onChange={(e) => onChange({ price: e.target.value })}
                  className="text-xs"
                />
                <ImagePicker
                  value={option.imageUrl}
                  onChange={(imageUrl) => onChange({ imageUrl })}
                  label={option.title || t(d.optionLower, { n })}
                />
              </>
            )}
            {(kind === "date" || kind === "time") && (
              <Input
                placeholder={d.note}
                value={option.note}
                onChange={(e) => onChange({ note: e.target.value })}
                maxLength={120}
                className="text-xs sm:col-span-3"
              />
            )}
            {kind === "place" && (
              <>
                <Input
                  placeholder={d.address}
                  aria-label={t(d.placeAddress, { n })}
                  value={option.address}
                  // A hand-edited address no longer matches the picked pin.
                  onChange={(e) => onChange({ address: e.target.value, lat: null, lng: null })}
                  maxLength={300}
                  className="text-xs sm:col-span-2"
                />
                <Input
                  placeholder={d.link}
                  value={option.url}
                  onChange={(e) => onChange({ url: e.target.value })}
                  className="text-xs"
                />
              </>
            )}
          </div>
        </Collapse>
      </div>
    </li>
  );
}
