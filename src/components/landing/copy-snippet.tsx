"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { copyText } from "@/lib/clipboard";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n/client";

/** A line to paste somewhere else (a URL, a command), with a copy button. */
export function CopySnippet({ text, label }: { text: string; label: string }) {
  const d = useDict().vote;
  async function copy() {
    if (await copyText(text)) toast.success(d.copied);
    else toast.error(d.copyFailed);
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/50 py-1.5 pr-1.5 pl-3">
      <code className="min-w-0 flex-1 font-mono text-sm break-all text-foreground">
        {text}
      </code>
      <Button size="sm" variant="outline" onClick={copy} data-track={`Copy ${label}`}>
        <Copy /> {d.copy}
      </Button>
    </div>
  );
}
