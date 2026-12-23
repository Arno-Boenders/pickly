/**
 * Settles a tie at the top by lot, the same way for everyone: the pick
 * follows from the poll and the tied options alone, so each person in the
 * group who taps "Pick one for us" gets the same answer without anything
 * being stored. A different tie (more votes after reopening) draws again.
 */
export function tieBreak(pollId: string, tiedOptionIds: string[]): string | null {
  if (tiedOptionIds.length === 0) return null;
  const ids = [...tiedOptionIds].sort();
  // FNV-1a: not for secrets, just an even spread over the tied options.
  let hash = 0x811c9dc5;
  for (const ch of `${pollId}:${ids.join(",")}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return ids[hash % ids.length];
}
