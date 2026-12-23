"use client";

import { useEffect } from "react";
import { createRealtimeClient, type RealtimeClient } from "@neon/realtime/client";
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react";
import { renewLiveBallots } from "@/app/actions/realtime";
import type { LiveBallots } from "@/lib/realtime";
import type { Ballot } from "@/lib/types";

/** How long the subscription may go without being live before the page
 * gives up on it and polls instead. */
const GIVE_UP_MS = 10_000;

// One WebSocket for the tab, opened on the first subscription. Hooks
// unsubscribe on unmount; the socket itself is left for the next results page.
const clients = new Map<string, RealtimeClient>();
function clientFor(url: string): RealtimeClient {
  let client = clients.get(url);
  if (!client) {
    client = createRealtimeClient({ url });
    clients.set(url, client);
  }
  return client;
}

type Props = {
  pollId: string;
  live: LiveBallots;
  initialVotes: Ballot[];
  onBallots: (ballots: Ballot[], live: boolean) => void;
  onGiveUp: () => void;
};

/**
 * The poll's ballots pushed by Neon Realtime as votes come in, instead of
 * polled. Renders nothing; it reports to the results view, which goes back
 * to polling on `onGiveUp`.
 */
export default function RealtimeBallots(props: Props) {
  return (
    <RealtimeProvider client={clientFor(props.live.url)}>
      <Subscription {...props} />
    </RealtimeProvider>
  );
}

function Subscription({ pollId, live, initialVotes, onBallots, onGiveUp }: Props) {
  const { data, status } = useLiveQuery(live.query, {
    initialData: initialVotes,
    refreshQuery: () => renewLiveBallots(pollId),
  });

  useEffect(() => {
    if (data) onBallots([...data], status === "live");
  }, [data, status, onBallots]);

  useEffect(() => {
    if (status === "live") return;
    if (status === "error") {
      onGiveUp();
      return;
    }
    const timer = setTimeout(onGiveUp, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [status, onGiveUp]);

  return null;
}
