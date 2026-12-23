"use client";

import { Reorder } from "framer-motion";
import { RankedRowContent, ROW } from "@/components/landing/ranked-row";
import { useDict } from "@/lib/i18n/client";

/**
 * The draggable ranked ballot. Kept in its own module so framer-motion only
 * loads when the voting styles come into view (see voting-styles.tsx).
 */
export function RankedReorder({ order, onReorder }: { order: string[]; onReorder: (order: string[]) => void }) {
  const d = useDict().votingStyles;
  return (
    <Reorder.Group as="ol" axis="y" values={order} onReorder={onReorder} className="flex flex-col gap-2" aria-label={d.rankedExample}>
      {order.map((name, i) => (
        <Reorder.Item
          key={name}
          value={name}
          className={`${ROW} draggable cursor-grab touch-none active:cursor-grabbing`}
          whileDrag={{ scale: 1.03, boxShadow: "0 12px 32px -12px oklch(0.24 0.035 210 / 0.3)" }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <RankedRowContent name={name} place={i + 1} />
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}
