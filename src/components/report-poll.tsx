"use client";

import { useState, useTransition } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { reportPoll } from "@/app/actions/reports";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDict, useTranslateError } from "@/lib/i18n/client";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type { ReportReason } from "@/lib/schemas";

const REASONS: ReportReason[] = ["images", "hateful", "spam", "other"];

/** The quiet "Report this poll" link under a poll, with its dialog. */
export function ReportPoll({ pollId }: { pollId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const d = useDict().vote;
  const translateError = useTranslateError();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason) {
      setError(d.reportPick);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await reportPoll({ pollId, reason, details: details.trim() || undefined });
      if (!result.ok) {
        setError(translateError(result.error));
        return;
      }
      setOpen(false);
      setReason(null);
      setDetails("");
      toast.success(d.reportThanks);
    });
  }

  return (
    <div className="mt-3 flex justify-center">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <Flag className="size-3.5" aria-hidden />
        {d.report}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={handleSubmit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{d.report}</DialogTitle>
              <DialogDescription>{d.reportBody}</DialogDescription>
            </DialogHeader>
            <RadioGroup
              value={reason}
              onValueChange={(v) => setReason(v as ReportReason)}
              aria-label={d.reportWhat}
              className="gap-1"
            >
              {REASONS.map((value) => (
                <Label
                  key={value}
                  htmlFor={`report-${value}`}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border px-3 py-2.5 font-normal transition-colors",
                    reason === value ? "border-primary bg-primary-wash" : "border-border hover:border-border-strong",
                  )}
                >
                  <RadioGroupItem value={value} id={`report-${value}`} />
                  {d.reportReasons[value]}
                </Label>
              ))}
            </RadioGroup>
            <div className="flex flex-col gap-2">
              <Label htmlFor="report-details">{d.reportDetails}</Label>
              <Textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={d.reportPlaceholder}
                maxLength={1000}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {d.cancel}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
                {d.sendReport}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
