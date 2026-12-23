"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setFeaturePlan } from "@/app/actions/admin";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { GATED_FEATURE_KEYS, GATED_FEATURES, type GatedFeature, type ProOnly } from "@/lib/pro-features";

/** The admin's free/Pro switches. They apply to the site and the MCP server. */
export function PlanFeatureSwitches({ proOnly }: { proOnly: ProOnly }) {
  const [isPending, startTransition] = useTransition();

  function change(feature: GatedFeature, next: boolean) {
    startTransition(async () => {
      const result = await setFeaturePlan({ feature, proOnly: next });
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {GATED_FEATURE_KEYS.map((feature) => (
        <li key={feature} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <Label htmlFor={`plan-${feature}`} className="font-normal">
            {GATED_FEATURES[feature].label}
          </Label>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            {proOnly[feature] ? "Pro" : "Free"}
            <Switch
              id={`plan-${feature}`}
              checked={proOnly[feature]}
              disabled={isPending}
              onCheckedChange={(next) => change(feature, next)}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
