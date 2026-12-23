"use client";

import { useState, useTransition } from "react";
import { openManageLink } from "@/app/actions/manage";
import { Button } from "@/components/ui/button";
import { useDict, useTranslateError } from "@/lib/i18n/client";

export function ManageLinkConfirm({ pollId }: { pollId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const d = useDict().owner;
  const translateError = useTranslateError();

  function confirm() {
    startTransition(async () => {
      const result = await openManageLink({ pollId, key: location.hash.slice(1) });
      if (result?.error) setError(translateError(result.error));
    });
  }

  return (
    <>
      <Button onClick={confirm} disabled={isPending}>
        {d.manageTitle}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
