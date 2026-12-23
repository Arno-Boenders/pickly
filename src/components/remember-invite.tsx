"use client";

import { useEffect } from "react";
import { unlockWithInvite } from "@/app/actions/poll-password";

/** Unlocks a password-protected poll in this browser for someone who came in
 * through their email invite (cookies can only be set from an action). */
export function RememberInvite({ pollId, inviteToken }: { pollId: string; inviteToken: string }) {
  useEffect(() => {
    void unlockWithInvite(pollId, inviteToken);
  }, [pollId, inviteToken]);
  return null;
}
