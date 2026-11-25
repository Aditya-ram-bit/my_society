import { WakeGlyph } from "@/components/ui/background-ascii-wake";

// The stand-alone demo as supplied: the glyphs use the shadcn foreground colour,
// so they follow the page's light/dark (.dark) theme.
export default function Demo() {
  return (
    <div className="relative h-screen w-full bg-background">
      <WakeGlyph className="absolute inset-0" />
    </div>
  );
}
