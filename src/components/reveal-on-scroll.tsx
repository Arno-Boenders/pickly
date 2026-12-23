"use client";

import { useEffect } from "react";

/** Gap between elements that come into view together. */
const STEP = 70;

/**
 * Plays each .reveal element in once, the first time it comes into view,
 * including the ones already on screen when the page loads. Elements that
 * come in together rise one after another, top to bottom. Watches for new
 * ones too, so client-side navigation and opened tabs get the same.
 */
export function RevealOnScroll() {
  useEffect(() => {
    const intersection = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
          .forEach((entry, i) => {
            const element = entry.target as HTMLElement;
            element.style.setProperty("--reveal-delay", `${Math.min(i, 10) * STEP}ms`);
            element.dataset.shown = "";
            intersection.unobserve(element);
          });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );

    const watch = (root: ParentNode) =>
      root.querySelectorAll<HTMLElement>(".reveal:not([data-shown])").forEach((element) => intersection.observe(element));
    watch(document);

    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches(".reveal:not([data-shown])")) intersection.observe(node);
          watch(node);
        });
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      intersection.disconnect();
      mutations.disconnect();
    };
  }, []);

  return null;
}
