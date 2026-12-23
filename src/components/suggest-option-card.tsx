"use client";

import { useState, useTransition } from "react";
import { Check, Clock3, Lightbulb, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlaceSearch } from "@/components/place-search";
import { PlacePickerDialog } from "@/components/place-picker-dialog";
import { useVoterLocation } from "@/components/vote/voter-location";
import { suggestOption } from "@/app/actions/suggestions";
import { suggestedOptionSchema } from "@/lib/schemas";
import type { LatLng } from "@/lib/places-shared";
// Type-only: poll-suggestions is server-only, so this import is erased.
import type { MySuggestion } from "@/lib/poll-suggestions";
import { useDict, useTranslateError } from "@/lib/i18n/client";

const STATUS_NOTE = {
  pending: { icon: Clock3, text: "waiting for the poll's creator" },
  approved: { icon: Check, text: "added to the poll" },
  rejected: { icon: X, text: "not added" },
} as const;

/**
 * Lets a voter propose one more option on a poll they don't own, when the
 * creator turned that on. Place polls get the same search and map picker the
 * create form uses; every other poll just needs a name.
 */
export function SuggestOptionCard({
  pollId,
  kind,
  pollNear,
  mine,
  full,
}: {
  pollId: string;
  /** Matches what the poll is already made of, so suggestions fit in. */
  kind: "place" | "text";
  /** A place already in the poll, to bias search when the voter hasn't
   * shared their own location. */
  pollNear: LatLng | null;
  mine: MySuggestion[];
  /** The poll has no room left, counting everything still awaiting review. */
  full: boolean;
}) {
  const [title, setTitle] = useState("");
  const [address, setAddress] = useState("");
  const [at, setAt] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);
  const d = useDict().poll;
  const translateError = useTranslateError();
  const [isPending, startTransition] = useTransition();
  const voter = useVoterLocation();
  const near = voter?.location ?? pollNear;

  function reset() {
    setTitle("");
    setAddress("");
    setAt(null);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = suggestedOptionSchema.safeParse(
      kind === "place"
        ? { kind: "place", title, address, lat: at?.lat ?? null, lng: at?.lng ?? null }
        : { kind: "text", title },
    );
    if (!parsed.success) {
      setError(translateError(parsed.error.issues[0]?.message ?? d.checkSuggestion));
      return;
    }

    startTransition(async () => {
      const result = await suggestOption({ pollId, option: parsed.data });
      if (result.ok) {
        reset();
        toast.success(d.suggestionSent);
        return;
      }
      setError(translateError(result.error));
      toast.error(translateError(result.error));
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-raised)]">
      <div className="flex items-start gap-2">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-medium">
            {kind === "place" ? d.suggestPlace : d.suggestOption}
          </h2>
          <p className="text-xs text-muted-foreground">
            {d.suggestHint}
          </p>
        </div>
      </div>

      {full ? (
        <p className="text-xs text-muted-foreground">
          {d.suggestFull}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-start gap-2">
            {kind === "place" ? (
              <>
                <PlaceSearch
                  near={near}
                  placeholder={d.suggestPlaceSearch}
                  aria-label={d.placeToSuggest}
                  value={title}
                  onChange={(value) => setTitle(value)}
                  onPick={(place) => {
                    setTitle(place.name);
                    setAddress(place.address);
                    setAt({ lat: place.lat, lng: place.lng });
                  }}
                />
                <PlacePickerDialog
                  near={near}
                  capacity={1}
                  onAdd={(place) => {
                    setTitle(place.name);
                    setAddress(place.address);
                    setAt({ lat: place.lat, lng: place.lng });
                  }}
                />
              </>
            ) : (
              <Input
                aria-label={d.optionToSuggest}
                placeholder={d.yourSuggestion}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                className="min-w-0 flex-1"
              />
            )}
          </div>

          {kind === "place" && (
            <>
              <Label htmlFor="suggestion-address" className="sr-only">
                {d.suggestAddress}
              </Label>
              <Input
                id="suggestion-address"
                placeholder={d.addressOptional}
                value={address}
                // A hand-edited address no longer matches the picked pin.
                onChange={(e) => {
                  setAddress(e.target.value);
                  setAt(null);
                }}
                maxLength={300}
                className="text-xs"
              />
            </>
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={isPending || title.trim() === ""}
            className="self-start"
          >
            {isPending ? d.sending : d.sendSuggestion}
          </Button>
        </form>
      )}

      {mine.length > 0 && (
        <ul className="flex flex-col gap-1 border-t pt-2 text-xs text-muted-foreground">
          {mine.map((suggestion) => {
            const { icon: Icon } = STATUS_NOTE[suggestion.status];
            const text = d.status[suggestion.status];
            return (
              <li key={suggestion.id} className="flex items-center gap-1.5">
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 truncate font-medium text-foreground">
                  {suggestion.title}
                </span>
                <span className="shrink-0">· {text}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
