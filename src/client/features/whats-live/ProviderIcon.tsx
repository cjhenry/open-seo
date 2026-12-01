import { cn } from "cn";

const FACEBOOK =
  "M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H8.08v-2.91h2.36V9.84c0-2.34 1.39-3.63 3.52-3.63.72 0 1.48.13 2.2.13v2.42h-1.24c-1.22 0-1.6.76-1.6 1.54v1.85h2.72l-.43 2.91h-2.29V22c4.78-.76 8.44-4.92 8.44-9.94z";

const LINKEDIN =
  "M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zM8.34 18.34V10.1H5.67v8.24h2.67zM7 8.9a1.55 1.55 0 1 0 0-3.1 1.55 1.55 0 0 0 0 3.1zM18.34 18.34v-4.2c0-2.25-1.2-3.3-2.8-3.3-1.29 0-1.87.71-2.19 1.21v-1.04H10.7c.04.75 0 8.33 0 8.33h2.66v-4.09c0-.22.02-.44.08-.6.18-.44.58-.9 1.26-.9.89 0 1.25.68 1.25 1.67v3.92h2.39z";

const X_MARK =
  "M14.23 10.16 22.06 1.5h-1.85l-6.8 7.53L8.1 1.5H1.5l8.22 11.4L1.5 22.5h1.86l7.19-7.96 5.74 7.96h6.6l-8.66-12.34zm-2.55 2.82-.83-1.14-6.63-9.04h2.85l5.35 7.3.83 1.14 6.95 9.47h-2.85l-5.67-7.73z";

const PROVIDER_GLYPHS: Record<string, { path: string; className: string }> = {
  facebook: { className: "text-[#1877F2]", path: FACEBOOK },
  linkedin: { className: "text-[#0A66C2]", path: LINKEDIN },
  "linkedin-page": { className: "text-[#0A66C2]", path: LINKEDIN },
  twitter: { className: "text-foreground", path: X_MARK },
  x: { className: "text-foreground", path: X_MARK },
};

export function ProviderIcon({ provider }: { provider: string }) {
  const key = provider.trim().toLowerCase();
  const glyph = PROVIDER_GLYPHS[key];
  if (!glyph) {
    const letter = (key.replace(/[^a-z0-9]/g, "")[0] ?? "?").toUpperCase();
    return (
      <span
        aria-hidden
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-sm bg-muted text-[0.5625rem] font-semibold text-muted-foreground"
      >
        {letter}
      </span>
    );
  }
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cn("size-4 shrink-0", glyph.className)}
    >
      <path fill="currentColor" d={glyph.path} />
    </svg>
  );
}
