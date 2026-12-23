"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Pencil, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteTemplate, renameTemplate } from "@/app/actions/templates";
import { useDict, useLocalePath, useTranslateError } from "@/lib/i18n/client";

/** The name and actions on a row in the "Templates" tab of My polls. */
export function TemplateRowActions({
  templateId,
  name,
  children,
}: {
  templateId: string;
  name: string;
  /** What's in the template, shown under the name. */
  children: React.ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const d = useDict().myPolls;
  const translateError = useTranslateError();
  const href = useLocalePath();

  function rename(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const { error } = await renameTemplate(templateId, draftName);
      if (error) {
        toast.error(translateError(error));
        return;
      }
      setRenaming(false);
      toast.success(d.templateRenamed);
    });
  }

  function remove() {
    startTransition(async () => {
      const { error } = await deleteTemplate(templateId);
      if (error) toast.error(translateError(error));
      else toast.success(d.templateDeleted);
    });
  }

  return (
    <>
      {renaming ? (
        <form onSubmit={rename} className="flex items-center gap-2">
          <Input
            aria-label={d.templateName}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            maxLength={100}
            required
            autoFocus
          />
          <Button type="submit" size="sm" disabled={isPending}>
            <Check className="size-3.5" /> {d.save}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() => {
              setDraftName(name);
              setRenaming(false);
            }}
          >
            {d.cancel}
          </Button>
        </form>
      ) : (
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href={href(`/create?template=${templateId}`)}
            className="truncate font-heading text-lg font-semibold hover:underline"
          >
            {name}
          </Link>
          {children}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button render={<Link href={href(`/create?template=${templateId}`)} />} size="sm">
          <Play className="size-3.5" /> {d.useTemplate}
        </Button>
        {!renaming && (
          <Button variant="outline" size="sm" onClick={() => setRenaming(true)}>
            <Pencil className="size-3.5" /> {d.rename}
          </Button>
        )}
        {confirming ? (
          <>
            <Button variant="destructive" size="sm" onClick={remove} disabled={isPending}>
              {d.confirmDelete}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={isPending}>
              {d.cancel}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
            <Trash2 className="size-3.5" /> {d.delete}
          </Button>
        )}
      </div>
    </>
  );
}
