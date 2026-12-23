import { funnelDisplayBold, funnelSansRegular, funnelSansSemiBold } from "@/assets/fonts/og-fonts";

/** Link-preview images: the size every network expects, plus the brand
 * fonts and colours (hex, since ImageResponse can't read the CSS tokens). */
export const OG_SIZE = { width: 1200, height: 630 };

export const OG_COLORS = {
  background: "#f2f8f8",
  surface: "#ffffff",
  foreground: "#072428",
  mutedForeground: "#476064",
  border: "#d6e3e3",
  primary: "#007b74",
  primaryForeground: "#f8fdfc",
  highlight: "#f67c62",
  highlightWash: "#ffeae1",
};

/** Embedded rather than read from disk, since Cloudflare Workers have no
 * filesystem. Regenerate with `node scripts/embed-og-fonts.mjs`. */
function decodeFont(base64: string): ArrayBuffer {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return bytes.buffer;
}

export async function ogFonts() {
  return [
    { name: "Funnel Display", data: decodeFont(funnelDisplayBold), weight: 700 as const, style: "normal" as const },
    { name: "Funnel Sans", data: decodeFont(funnelSansRegular), weight: 400 as const, style: "normal" as const },
    { name: "Funnel Sans", data: decodeFont(funnelSansSemiBold), weight: 600 as const, style: "normal" as const },
  ];
}

/** The logo mark from `components/logo.tsx`, in fixed colours. */
export function OgLogoMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28">
      <rect width="28" height="28" rx="8" fill={OG_COLORS.primary} />
      <rect x="7" y="7.5" width="14" height="3.5" rx="1.75" fill={OG_COLORS.highlight} />
      <rect x="7" y="12.5" width="10.5" height="3.5" rx="1.75" fill={OG_COLORS.primaryForeground} />
      <rect
        x="7"
        y="17.5"
        width="7"
        height="3.5"
        rx="1.75"
        fill={OG_COLORS.primaryForeground}
        opacity="0.6"
      />
    </svg>
  );
}

export function OgWordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <OgLogoMark size={56} />
      <span
        style={{
          fontFamily: "Funnel Display",
          fontSize: 44,
          letterSpacing: "-0.03em",
          color: OG_COLORS.foreground,
        }}
      >
        Pickly
      </span>
    </div>
  );
}
