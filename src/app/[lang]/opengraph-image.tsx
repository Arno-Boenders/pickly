import { ImageResponse } from "next/og";
import { OG_COLORS, OG_SIZE, OgWordmark, ogFonts } from "@/lib/og";
import { isLocale } from "@/lib/i18n/config";

export const alt = "Pickly: settle it with one link";
export const size = OG_SIZE;
export const contentType = "image/png";

const TEXT = {
  en: { heading: "Settle it with one link.", sub: "Rank, rate or swipe as a group. No accounts needed.", options: ["Taverna Kreta", "Sushi at Mika's", "Pizza, again"] },
  nl: { heading: "Beslis het met één link.", sub: "Rangschik, scoor of swipe als groep. Geen accounts nodig.", options: ["Taverna Kreta", "Sushi bij Mika", "Weer pizza"] },
  fr: { heading: "Tranchez avec un seul lien.", sub: "Classez, notez ou swipez en groupe. Sans compte.", options: ["Taverna Kreta", "Sushi chez Mika", "Encore une pizza"] },
};

export default async function Image({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const t = TEXT[isLocale(lang) ? lang : "en"];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: OG_COLORS.background,
          fontFamily: "Funnel Sans",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 560 }}>
          <OgWordmark />
          <div
            style={{
              marginTop: 48,
              fontFamily: "Funnel Display",
              fontSize: 84,
              lineHeight: 1,
              letterSpacing: "-0.035em",
              color: OG_COLORS.foreground,
            }}
          >
            {t.heading}
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 30,
              lineHeight: 1.35,
              color: OG_COLORS.mutedForeground,
            }}
          >
            {t.sub}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            width: 420,
            padding: 28,
            borderRadius: 28,
            background: OG_COLORS.surface,
            border: `2px solid ${OG_COLORS.border}`,
          }}
        >
          {t.options.map((option, index) => (
            <div
              key={option}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "18px 20px",
                borderRadius: 18,
                background: index === 0 ? OG_COLORS.highlightWash : OG_COLORS.background,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  fontSize: 24,
                  fontWeight: 600,
                  background: index === 0 ? OG_COLORS.highlight : OG_COLORS.primary,
                  color: index === 0 ? OG_COLORS.foreground : OG_COLORS.primaryForeground,
                }}
              >
                {index + 1}
              </div>
              <span style={{ fontSize: 28, fontWeight: 600, color: OG_COLORS.foreground }}>
                {option}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
