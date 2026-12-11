import { config } from "@/lib/config";
import { t } from "@/lib/strings.bg";
import { SplashReplay } from "./SplashReplay";

// Shown on every full page load (first open and reload). Pure CSS: it fades itself out and never blocks the app.
// Client-side returns from the staff area replay it via SplashReplay.
export function Splash() {
  return (
    <>
      <div id="splash" aria-hidden>
        <div className="splash-inner">
          {/* eslint-disable-next-line @next/next/no-img-element -- must paint before JS/hydration */}
          <img className="splash-logo" src="/logo-full.png" alt="PinIt" width={260} height={111} fetchPriority="high" />
          <div className="splash-sub">
            {config.name} · {t.promise}
          </div>
        </div>
      </div>
      <SplashReplay />
    </>
  );
}
