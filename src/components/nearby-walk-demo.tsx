"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { WakeGlyph } from "@/components/ui/background-ascii-wake";
import { DEFAULT_PLACES, NearbyWalk, type NearbyWalkTheme } from "@/components/ui/nearby-walk-menu";

// The scene's Night theme is the dark version; Classic, Sunset and Ink are light.
const isDark = (t: NearbyWalkTheme) => t === "night";

// The visitor's system light/dark setting (light during server render).
const DARK_QUERY = "(prefers-color-scheme: dark)";
const subscribeDark = (cb: () => void) => {
  const mq = matchMedia(DARK_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useSystemDark = () =>
  useSyncExternalStore(subscribeDark, () => matchMedia(DARK_QUERY).matches, () => false);

export default function NearbyWalkDemo() {
  // Until someone picks a dot, follow the system: dark systems get Night, light ones Classic.
  const systemDark = useSystemDark();
  const [picked, setTheme] = useState<NearbyWalkTheme | null>(null);
  const theme: NearbyWalkTheme = picked ?? (systemDark ? "night" : "classic");

  // Keep the page's shadcn light/dark tokens in step with the scene theme.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark(theme));
    return () => document.documentElement.classList.remove("dark");
  }, [theme]);

  return (
    <NearbyWalk
      className="min-h-dvh"
      origin="Veracious Vani Vilas"
      hint="Hover a place to see how far it is"
      places={DEFAULT_PLACES}
      theme={theme}
      onThemeChange={setTheme}
      // ASCII wake behind the scene, laptop/desktop widths only. Its glyphs take the
      // scene's ink colour, so each theme gets a matching light or dark version.
      background={
        <WakeGlyph
          className={
            isDark(theme)
              ? "hidden text-[var(--nw-ink)] opacity-60 md:block"
              : "hidden text-[var(--nw-ink)] opacity-45 md:block"
          }
        />
      }
    >
      <p className="m-0 text-center text-[13px] text-[var(--nw-muted)]">
        Scene by{" "}
        <a
          href="https://aakashmehra.com/ref/nearbywalk"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[var(--nw-ink)] underline-offset-4 hover:underline"
        >
          aakashmehra.com
        </a>
        , adapted for Yelahanka
      </p>
    </NearbyWalk>
  );
}
