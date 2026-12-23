"use client";

import { createContext, useContext, useMemo } from "react";
import { Loader2, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { optionKind } from "@/lib/options";
import { distanceKm, formatDistance, type LatLng } from "@/lib/places-shared";
import { useMyLocation, type LocationState } from "@/lib/use-my-location";
import type { OptionMetadata, PollOption } from "@/lib/types";
import { useDict, useLocale } from "@/lib/i18n/client";
import { INTL_LOCALES } from "@/lib/i18n/config";

type VoterLocation = {
  location: LatLng | null;
  state: LocationState;
  request: () => void;
};

/** Null when no provider is above: distances simply don't appear, which is
 * what results and any other list of options should do. */
const VoterLocationContext = createContext<VoterLocation | null>(null);

/**
 * The voter's own position, shared by everything on the voting page that can
 * use it: the distance under each place, and the bias for a suggestion's
 * place search. Nothing is asked for until someone presses the button — see
 * `useMyLocation` for why a prompt on load would be rude.
 */
export function VoterLocationProvider({ children }: { children: React.ReactNode }) {
  const { location, state, request } = useMyLocation();
  const value = useMemo(() => ({ location, state, request }), [location, state, request]);
  return <VoterLocationContext.Provider value={value}>{children}</VoterLocationContext.Provider>;
}

export function useVoterLocation(): VoterLocation | null {
  return useContext(VoterLocationContext);
}

/** Whether any option is a place precise enough to measure a distance to. */
export function hasMappedPlaces(options: Pick<PollOption, "metadata">[]): boolean {
  return options.some(
    (o) =>
      optionKind(o.metadata) === "place" && o.metadata.lat != null && o.metadata.lng != null,
  );
}

/** "2.1 km away" for a place option, once the voter has shared where they
 * are. Null for everything else, including places typed in by hand. */
export function useOptionDistance(metadata: OptionMetadata): string | null {
  const voter = useVoterLocation();
  const d = useDict().vote;
  const locale = useLocale();
  const { lat, lng } = metadata;
  if (!voter?.location || optionKind(metadata) !== "place" || lat == null || lng == null) {
    return null;
  }
  return formatDistance(distanceKm(voter.location, { lat, lng }), d, INTL_LOCALES[locale]);
}

/**
 * Asks for the voter's location so each place can show how far away it is.
 * Disappears once it has one — the distances themselves are the confirmation.
 */
export function DistanceFromMeButton() {
  const voter = useVoterLocation();
  const d = useDict().vote;
  if (!voter || voter.state === "unsupported" || voter.state === "ready") return null;

  if (voter.state === "denied") {
    return (
      <p className="text-xs text-muted-foreground">
        {d.locationBlocked}
      </p>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="self-start"
      disabled={voter.state === "locating"}
      onClick={voter.request}
      data-track="Show distances"
    >
      {voter.state === "locating" ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <LocateFixed className="size-3.5" />
      )}
      {voter.state === "locating" ? d.findingYou : d.showDistances}
    </Button>
  );
}
