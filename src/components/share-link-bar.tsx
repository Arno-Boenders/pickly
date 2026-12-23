"use client";

import Link from "next/link";
import { ChartColumn, Link as LinkIcon, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { pollUrl } from "@/lib/site-url";
import { copyText } from "@/lib/clipboard";
import { useCopied } from "@/lib/use-copied";
import { whatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { CopiedLabel } from "@/components/copied-label";
import { cn } from "@/lib/utils";
import { useDict } from "@/lib/i18n/client";

export function ShareLinkBar({
  pollId,
  pollTitle,
  showResults = true,
  className,
}: {
  pollId: string;
  pollTitle: string;
  /** Off where the page already has its own way to the results. */
  showResults?: boolean;
  className?: string;
}) {
  const [copied, flashCopied] = useCopied();
  const d = useDict().vote;

  async function copyLink() {
    if (await copyText(pollUrl(pollId))) flashCopied();
    else toast.error(d.copyFailed);
  }

  return (
    <div className={cn("stagger mb-6 flex flex-wrap items-center gap-2", className)}>
      <Button size="sm" variant="outline" onClick={copyLink} data-track="Copy poll link" aria-live="polite">
        <CopiedLabel copied={copied !== null} icon={<LinkIcon />}>
          {d.copyLink}
        </CopiedLabel>
      </Button>
      <Button
        size="sm"
        variant="outline"
        render={
          <a
            href="https://wa.me/"
            target="_blank"
            rel="noopener noreferrer"
            // On the tap: a preview's host is only known in the browser.
            onClick={(e) => (e.currentTarget.href = whatsAppUrl(`${pollTitle}\n${pollUrl(pollId)}`))}
          />
        }
      >
        <MessageCircle /> WhatsApp
      </Button>
      {showResults && (
        <Button size="sm" variant="ghost" render={<Link href={`/p/${pollId}/results`} />}>
          <ChartColumn /> {d.results}
        </Button>
      )}
    </div>
  );
}
